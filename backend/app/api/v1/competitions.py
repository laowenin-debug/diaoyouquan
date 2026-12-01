"""钓友圈 API v1 —— competitions：比赛 / 报名 / 分组 / 成绩 / 申诉。

成绩与排名走 services.competitions（record_score / compute_ranking /
draw_groups / handle_appeal 的平台处理在 platform.py）。
详情接口（GET /{comp_id}）用 CompetitionOut + groups/entries/最新成绩/
申诉拼装成 dict 返回，等 schemas 同事补 CompetitionDetailOut 后再改
response_model。
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user, require_role
from app.models import (
    Appeal,
    Competition,
    CompetitionEntry,
    CompetitionGroup,
    Merchant,
    Score,
    User,
    Venue,
)
from app.schemas import (
    AppealOut,
    CompetitionCreate,
    CompetitionEntryOut,
    CompetitionGroupOut,
    CompetitionOut,
    CompetitionUpdate,
    ScoreOut,
)
from app.services.competitions import compute_ranking, draw_groups, record_score

router = APIRouter(prefix="/competitions", tags=["competitions"])


class EntryIn(BaseModel):
    name: str
    phone: str


class CheckInIn(BaseModel):
    entry_id: str


class ScoreIn(BaseModel):
    entry_id: str
    weight: float | None = None
    count: int | None = None
    max_single: float | None = None
    photo: str | None = None


class AppealIn(BaseModel):
    entry_id: str
    reason: str


def _check_writable(user: User) -> None:
    if user.banned:
        raise HTTPException(status_code=403, detail="账号已被拉黑，无法进行写操作")


def _get_competition_or_404(db: Session, comp_id: str) -> Competition:
    comp = db.query(Competition).filter(Competition.id == comp_id).first()
    if comp is None:
        raise HTTPException(status_code=404, detail="比赛不存在")
    return comp


def _check_competition_merchant(db: Session, comp: Competition, user: User) -> None:
    """商户或平台可管理：venueOwner 须是该比赛钓场的商户，admin 不限。"""
    if user.role == "admin":
        return
    merchant = db.query(Merchant).filter(Merchant.owner_id == user.id).first()
    if merchant is None:
        raise HTTPException(status_code=403, detail="仅商户或平台可操作")
    venue = db.query(Venue).filter(Venue.id == comp.venue_id).first()
    if venue is None or venue.merchant_id != merchant.id:
        raise HTTPException(status_code=403, detail="只能操作本商户钓场的比赛")


@router.get("/", response_model=list[CompetitionOut])
def list_competitions(
    status: str | None = None,
    venue_id: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = db.query(Competition)
    if status:
        q = q.filter(Competition.status == status)
    if venue_id:
        q = q.filter(Competition.venue_id == venue_id)
    return q.offset(skip).limit(limit).all()


@router.get("/{comp_id}")
def get_competition(comp_id: str, db: Session = Depends(get_db)):
    """比赛详情：带 groups / entries / 每人最新成绩 / 申诉一并返回。"""
    comp = _get_competition_or_404(db, comp_id)
    result = CompetitionOut.model_validate(comp, from_attributes=True).model_dump()
    groups = (
        db.query(CompetitionGroup)
        .filter(CompetitionGroup.competition_id == comp.id)
        .all()
    )
    result["groups"] = [
        CompetitionGroupOut.model_validate(g, from_attributes=True).model_dump()
        for g in groups
    ]
    entries = (
        db.query(CompetitionEntry)
        .filter(CompetitionEntry.competition_id == comp.id)
        .all()
    )
    result["entries"] = [
        CompetitionEntryOut.model_validate(e, from_attributes=True).model_dump()
        for e in entries
    ]
    latest_scores = []
    for entry in entries:
        score = (
            db.query(Score)
            .filter(Score.entry_id == entry.id)
            .order_by(Score.created_at.desc())
            .first()
        )
        if score is not None:
            latest_scores.append(
                ScoreOut.model_validate(score, from_attributes=True).model_dump()
            )
    result["scores"] = latest_scores
    appeals = db.query(Appeal).filter(Appeal.competition_id == comp.id).all()
    result["appeals"] = [
        AppealOut.model_validate(a, from_attributes=True).model_dump() for a in appeals
    ]
    return result


@router.post("/", response_model=CompetitionOut, status_code=201)
def create_competition(
    payload: CompetitionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _organizer=Depends(require_role("venueOwner", "admin")),
):
    """商户或平台发布比赛：organizer 默认 'venue'，organizer_id 为 venue_id；
    venue 必须属于当前商户（admin 不限）。"""
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    venue_id = data.get("venue_id")
    if not venue_id:
        raise HTTPException(status_code=400, detail="缺少 venue_id")
    venue = db.query(Venue).filter(Venue.id == venue_id).first()
    if venue is None:
        raise HTTPException(status_code=404, detail="钓场不存在")
    if current_user.role != "admin":
        merchant = db.query(Merchant).filter(Merchant.owner_id == current_user.id).first()
        if merchant is None or venue.merchant_id != merchant.id:
            raise HTTPException(status_code=403, detail="只能在自己的钓场发布比赛")
    data.setdefault("organizer", "venue")
    data.setdefault("organizer_id", venue_id)
    data.setdefault("venue_name", venue.name)
    comp = Competition(**data)
    db.add(comp)
    db.commit()
    db.refresh(comp)
    return comp


@router.patch("/{comp_id}", response_model=CompetitionOut)
def update_competition(
    comp_id: str,
    payload: CompetitionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _organizer=Depends(require_role("venueOwner", "admin")),
):
    _check_writable(current_user)
    comp = _get_competition_or_404(db, comp_id)
    _check_competition_merchant(db, comp, current_user)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(comp, field, value)
    db.commit()
    db.refresh(comp)
    return comp


@router.post("/{comp_id}/entries", response_model=CompetitionEntryOut, status_code=201)
def signup_entry(
    comp_id: str,
    payload: EntryIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """报名：registered +1；名额满了 409。"""
    _check_writable(current_user)
    comp = _get_competition_or_404(db, comp_id)
    if comp.capacity is not None and (comp.registered or 0) >= comp.capacity:
        raise HTTPException(status_code=409, detail="报名名额已满")
    entry = CompetitionEntry(
        competition_id=comp.id,
        name=payload.name,
        phone=payload.phone,
        user_id=current_user.id,
        no=f"{(comp.registered or 0) + 1:02d}",
        checked_in=False,
    )
    db.add(entry)
    comp.registered = (comp.registered or 0) + 1
    db.commit()
    db.refresh(entry)
    return entry


@router.post("/{comp_id}/draw", response_model=list[CompetitionGroupOut])
def draw_competition_groups(
    comp_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _organizer=Depends(require_role("venueOwner", "admin")),
):
    """分组抽签：调 services.draw_groups。"""
    _check_writable(current_user)
    comp = _get_competition_or_404(db, comp_id)
    _check_competition_merchant(db, comp, current_user)
    draw_groups(db, comp)
    return (
        db.query(CompetitionGroup)
        .filter(CompetitionGroup.competition_id == comp.id)
        .all()
    )


@router.post("/{comp_id}/check-in", response_model=CompetitionEntryOut)
def check_in_entry(
    comp_id: str,
    payload: CheckInIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _organizer=Depends(require_role("venueOwner", "admin")),
):
    """签到。"""
    _check_writable(current_user)
    comp = _get_competition_or_404(db, comp_id)
    _check_competition_merchant(db, comp, current_user)
    entry = (
        db.query(CompetitionEntry)
        .filter(
            CompetitionEntry.id == payload.entry_id,
            CompetitionEntry.competition_id == comp.id,
        )
        .first()
    )
    if entry is None:
        raise HTTPException(status_code=404, detail="报名不存在")
    entry.checked_in = True
    db.commit()
    db.refresh(entry)
    return entry


@router.post("/{comp_id}/scores", response_model=ScoreOut, status_code=201)
def add_score(
    comp_id: str,
    payload: ScoreIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _organizer=Depends(require_role("venueOwner", "admin")),
):
    """录成绩：调 services.record_score（scores_locked 时由服务层抛 403 走申诉复核）。"""
    _check_writable(current_user)
    comp = _get_competition_or_404(db, comp_id)
    _check_competition_merchant(db, comp, current_user)
    score_data = payload.model_dump(exclude={"entry_id"}, exclude_none=True)
    score = record_score(db, comp, payload.entry_id, score_data, current_user.id)
    return score


@router.get("/{comp_id}/ranking")
def get_ranking(
    comp_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """排名：调 services.compute_ranking。"""
    comp = _get_competition_or_404(db, comp_id)
    return compute_ranking(db, comp)


@router.post("/{comp_id}/appeals", response_model=AppealOut, status_code=201)
def create_appeal(
    comp_id: str,
    payload: AppealIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """申诉。"""
    _check_writable(current_user)
    comp = _get_competition_or_404(db, comp_id)
    entry = (
        db.query(CompetitionEntry)
        .filter(
            CompetitionEntry.id == payload.entry_id,
            CompetitionEntry.competition_id == comp.id,
        )
        .first()
    )
    if entry is None:
        raise HTTPException(status_code=404, detail="报名不存在")
    appeal = Appeal(
        competition_id=comp.id,
        entry_id=payload.entry_id,
        reason=payload.reason,
        status="待处理",
    )
    db.add(appeal)
    db.commit()
    db.refresh(appeal)
    return appeal


@router.get("/{comp_id}/appeals", response_model=list[AppealOut])
def list_appeals(
    comp_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    comp = _get_competition_or_404(db, comp_id)
    q = db.query(Appeal).filter(Appeal.competition_id == comp.id)
    if current_user.role != "admin":
        merchant = db.query(Merchant).filter(Merchant.owner_id == current_user.id).first()
        venue = db.query(Venue).filter(Venue.id == comp.venue_id).first()
        is_owner = (
            merchant is not None and venue is not None and venue.merchant_id == merchant.id
        )
        if not is_owner:
            q = q.filter(Appeal.user_id == current_user.id)
    return q.offset(skip).limit(limit).all()


@router.post("/{comp_id}/lock", response_model=CompetitionOut)
def lock_scores(
    comp_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _organizer=Depends(require_role("venueOwner", "admin")),
):
    """锁定成绩：scores_locked=True，商户或平台。"""
    _check_writable(current_user)
    comp = _get_competition_or_404(db, comp_id)
    _check_competition_merchant(db, comp, current_user)
    comp.scores_locked = True
    db.commit()
    db.refresh(comp)
    return comp
