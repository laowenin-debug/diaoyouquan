"""比赛：分组抽签、成绩录入（追加式留痕）、排名、申诉复核。

成绩一律追加新记录、不覆盖旧记录；成绩锁定后只能走申诉复核改分。
"""

from __future__ import annotations

from fastapi import HTTPException

from app.models import Appeal, CompetitionEntry, CompetitionGroup, Score

DEFAULT_GROUP_NAMES = ["A组", "B组"]


def _get_nickname(user) -> str | None:
    if user is None:
        return None
    if isinstance(user, str):
        return user
    return getattr(user, "nickname", None) or getattr(user, "name", None) or str(user)


def _get_user_id(user) -> str | None:
    """取用户的 id（reviewed_by 是 users.id 外键，必须存 id 不能存昵称）。"""
    if user is None:
        return None
    if isinstance(user, str):
        return user
    return getattr(user, "id", None)


def _group_names_from_competition(competition) -> list[str]:
    """从比赛的 JSON 字段取分组名列表；取不到则默认 A组/B组。

    注意：不要读 rules_json——那是比赛规则文本列表，不是分组名。
    """
    for attr in ("groups_json", "groups"):
        value = getattr(competition, attr, None)
        if isinstance(value, list) and value and all(isinstance(x, str) for x in value):
            return list(value)
        if isinstance(value, dict):
            groups = value.get("groups")
            if isinstance(groups, list) and groups and all(
                isinstance(x, str) for x in groups
            ):
                return list(groups)
    count = getattr(competition, "group_count", None)
    if isinstance(count, int) and count > 0:
        letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
        return ["%s组" % letters[i] for i in range(min(count, len(letters)))]
    return list(DEFAULT_GROUP_NAMES)


def _competition_id(competition) -> str:
    return getattr(competition, "id", None) or getattr(competition, "competition_id", None)


def draw_groups(db, competition) -> list[CompetitionEntry]:
    """分组抽签：按报名创建时间顺序，把全部报名轮流分进已有分组。

    若尚无分组，按比赛的 groups 数量新建（JSON 字段有 groups 列表就用它，
    否则默认 2 组 A组/B组）。写回每条 entry 的 group_id/group_name。
    """
    competition_id = _competition_id(competition)
    groups = (
        db.query(CompetitionGroup)
        .filter(CompetitionGroup.competition_id == competition_id)
        .order_by(CompetitionGroup.created_at, CompetitionGroup.name)
        .all()
    )
    if not groups:
        for name in _group_names_from_competition(competition):
            group = CompetitionGroup(competition_id=competition_id, name=name)
            db.add(group)
        db.flush()
        groups = (
            db.query(CompetitionGroup)
            .filter(CompetitionGroup.competition_id == competition_id)
            .order_by(CompetitionGroup.created_at, CompetitionGroup.name)
            .all()
        )
    entries = (
        db.query(CompetitionEntry)
        .filter(CompetitionEntry.competition_id == competition_id)
        .order_by(CompetitionEntry.created_at, CompetitionEntry.id)
        .all()
    )
    for index, entry in enumerate(entries):
        group = groups[index % len(groups)]
        entry.group_id = group.id
        entry.group_name = group.name
        db.add(entry)
    db.flush()
    db.commit()
    for entry in entries:
        db.refresh(entry)
    return entries


def record_score(db, competition, entry_id: str, score_data: dict, recorded_by: str | None) -> Score:
    """录入一条成绩（追加式历史，不覆盖旧记录）。

    成绩已锁定（competition.scores_locked 为 True）时抛 403，走申诉复核。
    """
    if getattr(competition, "scores_locked", False):
        raise HTTPException(status_code=403, detail="成绩已锁定，请走申诉复核")
    # Score 三列非空：缺失时按 0 计（不要把 None 写库）
    score = Score(
        competition_id=_competition_id(competition),
        entry_id=entry_id,
        weight=score_data.get("weight") or 0,
        count=score_data.get("count") or 0,
        max_single=score_data.get("max_single") or 0,
        photo=score_data.get("photo"),
        recorded_by=recorded_by,
        note=score_data.get("note"),
    )
    db.add(score)
    db.flush()
    db.commit()
    db.refresh(score)
    return score


def compute_ranking(db, competition) -> list[dict]:
    """按比赛规则算排名：取每个 entry 的最新一条 Score，按规则排序。

    规则：'总重量'按 weight 降序，'最大单尾'按 max_single 降序，
    '有效尾数'按 count 降序，其他默认 weight 降序。rank 从 1 开始。
    """
    competition_id = _competition_id(competition)
    entries = (
        db.query(CompetitionEntry)
        .filter(CompetitionEntry.competition_id == competition_id)
        .order_by(CompetitionEntry.created_at)
        .all()
    )
    rule = getattr(competition, "rule", None) or "总重量"
    if rule == "最大单尾":
        key = lambda s: (s.max_single or 0)
    elif rule == "有效尾数":
        key = lambda s: (s.count or 0)
    else:  # '总重量' 及其他默认
        key = lambda s: (s.weight or 0)

    rows = []
    for entry in entries:
        latest = (
            db.query(Score)
            .filter(Score.entry_id == entry.id)
            .order_by(Score.created_at.desc())
            .first()
        )
        if latest is None:
            continue
        rows.append(
            {
                "entry_id": entry.id,
                "name": getattr(entry, "name", None),
                "group_name": getattr(entry, "group_name", None),
                "weight": latest.weight,
                "count": latest.count,
                "max_single": latest.max_single,
                "_score": latest,
            }
        )
    rows.sort(key=lambda r: key(r["_score"]), reverse=True)
    ranking = []
    for index, row in enumerate(rows, start=1):
        ranking.append(
            {
                "rank": index,
                "entry_id": row["entry_id"],
                "name": row["name"],
                "group_name": row["group_name"],
                "weight": row["weight"],
                "count": row["count"],
                "max_single": row["max_single"],
            }
        )
    return ranking


def handle_appeal(db, appeal, resolution: str, reviewer, score_adjustment: dict | None = None) -> Appeal:
    """处理申诉：置“已处理”，写 resolution、reviewed_by。

    若给出 score_adjustment（含 weight/count/max_single），追加一条 Score
   （note='申诉复核'），不改动旧成绩记录。
    """
    appeal.status = "已处理"
    appeal.resolution = resolution
    appeal.reviewed_by = _get_user_id(reviewer)
    db.add(appeal)
    if score_adjustment:
        score = Score(
            competition_id=getattr(appeal, "competition_id", None),
            entry_id=getattr(appeal, "entry_id", None),
            weight=score_adjustment.get("weight") or 0,
            count=score_adjustment.get("count") or 0,
            max_single=score_adjustment.get("max_single") or 0,
            photo=score_adjustment.get("photo"),
            recorded_by=_get_nickname(reviewer),
            note="申诉复核",
        )
        db.add(score)
    db.flush()
    db.commit()
    db.refresh(appeal)
    return appeal
