"""钓友圈后端 v1 种子数据导入。

来源：backend/seed_data.json（由 node 从前端 miniprogram/utils/mock.js 完整导出，
部署时不需要 node）。
用法（从 backend/ 目录）：python seed.py
DATABASE_URL 走 app.core.database / settings（默认 SQLite，部署时 .env 覆盖为 Postgres）。

幂等：按主键查，已存在则跳过，可反复执行。
注意：本文件按任务书约定的模型名与字段名写；若 models 同事的字段名有出入，
_clean() 会跳过模型里不存在的列并打印警告，而不是直接报错中断。
"""

from __future__ import annotations

import json
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from sqlalchemy import JSON as SA_JSON  # noqa: E402

from app.core.database import Base, SessionLocal, engine  # noqa: E402
from app.models import (  # noqa: E402
    Appeal,
    Booking,
    Club,
    ClubMember,
    Comment,
    Competition,
    CompetitionEntry,
    CompetitionGroup,
    Customer,
    FishReport,
    Friendship,
    LedgerEntry,
    Merchant,
    MerchantApplication,
    Pond,
    Post,
    Product,
    ProductOrder,
    Score,
    Staff,
    StockingRecord,
    User,
    Venue,
    VenueSpot,
    WildSpot,
)

HERE = Path(__file__).resolve().parent
SEED_FILE = HERE / "seed_data.json"

counts: dict[str, list[int]] = {}  # 表名 -> [新增, 跳过]
warnings: list[str] = []


def _columns(model) -> dict:
    return {c.key: c for c in model.__table__.columns}


def _clean(model, data: dict) -> dict:
    """只保留模型真实存在的列；list/dict 按列类型存（JSON 列原样，文本列转 JSON 串）。"""
    cols = _columns(model)
    out = {}
    for key, value in data.items():
        if value is None:
            continue
        if key not in cols:
            warnings.append(f"{model.__name__}.{key} 列不存在，已跳过该字段")
            continue
        if isinstance(value, (list, dict)) and not isinstance(
            cols[key].type, SA_JSON
        ):
            value = json.dumps(value, ensure_ascii=False)
        out[key] = value
    return out


def _insert(db, model, data: dict, table: str) -> bool:
    """按主键幂等插入；返回 True=新增，False=已存在跳过。"""
    inserted, skipped = counts.setdefault(table, [0, 0])
    data = _clean(model, data)
    pk = data.get("id")
    if pk is not None and db.get(model, pk) is not None:
        counts[table][1] += 1
        return False
    db.add(model(**data))
    # 逐条 flush：SessionLocal 用 autoflush=False，且模型之间只有 ForeignKey
    # 没有 relationship()，同一 flush 里的父子行不保证按依赖顺序写入，
    # 在 Postgres（外键强制）下会报 ForeignKeyViolation；SQLite 默认不
    # 强制外键，所以本地冒烟测试没发现。父行在代码顺序上总在子行之前，
    # 逐条 flush 后父行一定已落库，子行不再依赖 flush 内部排序。
    db.flush()
    counts[table][0] += 1
    return True


def _new_id() -> str:
    return uuid.uuid4().hex


def main() -> None:
    data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        name_to_id = {u["name"]: u["id"] for u in data.get("users", [])}
        user_id_by_name = lambda name: name_to_id.get(name)

        # ---------- 用户 ----------
        for u in data.get("users", []):
            _insert(db, User, {
                "id": u["id"],
                "nickname": u.get("name"),
                "avatar_color": u.get("avatarColor"),
                "emoji": u.get("emoji"),
                "level": u.get("level"),
                "role": u.get("role"),
                "is_venue_owner": bool(u.get("isVenueOwner")),
                "post_count": u.get("postCount", 0),
                "join_date": u.get("joinDate"),
                "city": "厦门",
                "password_hash": "",  # dev 登录不校验密码，仅 ENV=dev 可用
            }, "users")
        db.flush()

        # ---------- 好友（mock.friends 是当前用户 u1 的好友，建双向两条） ----------
        for f in data.get("friends", []):
            fid = f["id"]
            for a, b in (("u1", fid), (fid, "u1")):
                _insert(db, Friendship, {
                    "id": f"fs-{a}-{b}",  # 确定性 id：二次执行按主键跳过，不违反唯一约束
                    "user_id": a,
                    "friend_id": b,
                    "status": "accepted",
                }, "friendships")
        db.flush()

        # ---------- 商户（m1：湖畔老李；m2：爆护小能手，v2.2 新增）与入驻申请 ----------
        _insert(db, Merchant, {
            "id": "m1",
            "owner_id": "u5",
            "name": "湖畔老李钓场",
            "city": "厦门",
            "address": "厦门市集美区青龙湖路88号",
            "phone": "13812345678",
            "status": "active",
        }, "merchants")
        _insert(db, Merchant, {
            "id": "m2",
            "owner_id": "u6",
            "name": "爆护小能手钓场",
            "city": "厦门",
            "address": "厦门市同安区汀溪路88号",
            "phone": "13912345678",
            "status": "active",
        }, "merchants")
        # 与前端平台页（merchant/platform）默认数据一致的两条待审核申请
        _insert(db, MerchantApplication, {
            "id": "ma1",
            "name": "星河湾夜钓场",
            "applicant": "王老板",
            "phone": "13112345678",
            "type": "休闲",
            "city": "厦门",
            "address": "厦门市翔安区星河湾路33号",
            "date": "2026-11-28",
            "status": "待审核",
        }, "merchant_applications")
        _insert(db, MerchantApplication, {
            "id": "ma2",
            "name": "望月湖垂钓基地",
            "applicant": "陈老板",
            "phone": "13212345678",
            "type": "水库",
            "city": "武汉",
            "address": "武汉市黄陂区望月湖路18号",
            "date": "2026-11-27",
            "status": "待审核",
        }, "merchant_applications")
        db.flush()

        # ---------- 钓场 / 鱼塘 / 钓位 ----------
        for v in data.get("venues", []):
            # 商户归属按钓场 ownerId 定：u5→m1（湖畔老李），u6→m2（爆护小能手），其他默认 m1
            merchant_id = {"u5": "m1", "u6": "m2"}.get(v.get("ownerId"), "m1")
            _insert(db, Venue, {
                "id": v["id"],
                "merchant_id": merchant_id,
                "owner_id": v.get("ownerId"),
                "name": v.get("name"),
                "city": v.get("city"),
                "type": v.get("type"),
                "address": v.get("address"),
                "distance": v.get("distance"),
                "price": v.get("price"),
                "rating": v.get("rating"),
                "spot_count": v.get("spotCount"),
                "phone": v.get("phone"),
                "emoji": v.get("emoji"),
                "color": v.get("color"),
                "intro": v.get("intro"),
                "latitude": v.get("latitude"),
                "longitude": v.get("longitude"),
            }, "venues")
            for p in v.get("ponds", []):
                _insert(db, Pond, {
                    "id": p["id"],
                    "venue_id": v["id"],
                    "name": p.get("name"),
                    "type": p.get("type"),
                    "price": p.get("price"),
                }, "ponds")
                for s in p.get("spots", []):
                    _insert(db, VenueSpot, {
                        "id": s["id"],
                        "pond_id": p["id"],
                        "no": s.get("no"),
                        "status": s.get("status"),
                        "price": s.get("price"),
                    }, "venue_spots")
        db.flush()

        # 钓位速查：(pond_id, spot_no) -> spot_id，供预约导入用
        spot_by_pond_no = {
            (sp.pond_id, sp.no): sp.id
            for sp in db.query(VenueSpot).all()
        }

        # ---------- 野钓钓位与鱼获报告 ----------
        for w in data.get("wildSpots", []):
            reports = w.get("reports", [])
            owner_id = "u1"
            if reports:
                owner_id = user_id_by_name(reports[0].get("user")) or "u1"
            _insert(db, WildSpot, {
                "id": w["id"],
                "user_id": owner_id,
                "name": w.get("name"),
                "water_type": w.get("waterType"),
                "city": w.get("city"),
                "area": w.get("area"),
                "exact_location": "",
                "visibility": "public",
                "exact_visible": bool(w.get("exactVisible")),
                "is_banned": bool(w.get("isBanned")),
                "is_private": bool(w.get("isPrivate")),
                "likes": w.get("likes", 0),
                "visits": w.get("visits", 0),
                "latitude": w.get("latitude"),
                "longitude": w.get("longitude"),
            }, "wild_spots")
            for r in reports:
                _insert(db, FishReport, {
                    "id": r["id"],
                    "spot_id": w["id"],
                    "user_id": user_id_by_name(r.get("user")),
                    "user_name": r.get("user"),
                    "date": r.get("date"),
                    "fish": r.get("fish"),
                    "weight": r.get("weight"),
                    "bait": r.get("bait"),
                    "depth": r.get("depth"),
                    "method": r.get("method"),
                }, "fish_reports")
        db.flush()

        # ---------- 动态与评论（PostLike 不 seed） ----------
        for p in data.get("posts", []):
            _insert(db, Post, {
                "id": p["id"],
                "user_id": p.get("userId"),
                "name": p.get("name"),
                "avatar_color": p.get("avatarColor"),
                "emoji": p.get("emoji"),
                "time": p.get("time"),
                "status": p.get("status"),
                "text": p.get("text"),
                "venue": p.get("venue"),
                "fish": p.get("fish"),
                "weight": p.get("weight"),
                "likes": p.get("likes", 0),
                "visibility": "public",
            }, "posts")
            for ci, c in enumerate(p.get("comments", [])):
                _insert(db, Comment, {
                    "id": f"cm-{p['id']}-{ci}",  # 确定性 id：二次执行按主键跳过
                    "post_id": p["id"],
                    "user_id": user_id_by_name(c.get("name")),
                    "name": c.get("name"),
                    "text": c.get("text"),
                }, "comments")
        db.flush()

        # ---------- 比赛：分组 / 报名 / 成绩 / 申诉 ----------
        for c in data.get("competitions", []):
            _insert(db, Competition, {
                "id": c["id"],
                "name": c.get("name"),
                "type": c.get("type"),
                "venue_id": c.get("venueId"),
                "venue_name": c.get("venueName"),
                "pond_id": c.get("pondId"),
                "pond_name": c.get("pondName"),
                "date": c.get("date"),
                "weekday": c.get("weekday"),
                "time": c.get("time"),
                "fee": c.get("fee"),
                "rule": c.get("rule"),
                "status": c.get("status"),
                "prize": c.get("prize"),
                "capacity": c.get("capacity"),
                "registered": c.get("registered"),
                "desc": c.get("desc"),
                "rules_json": c.get("rules"),
                "schedule_json": c.get("schedule"),
                "prizes_json": c.get("prizes"),
                "scores_locked": False,
            }, "competitions")
            group_id_by_name = {}
            for i, gname in enumerate(c.get("groups", [])):
                gid = f"cg-{c['id']}-{gname}"  # 确定性 id：二次执行按主键跳过
                group_id_by_name[gname] = gid
                _insert(db, CompetitionGroup, {
                    "id": gid,
                    "competition_id": c["id"],
                    "name": gname,
                }, "competition_groups")
            for e in c.get("entries", []):
                _insert(db, CompetitionEntry, {
                    "id": e["id"],
                    "competition_id": c["id"],
                    "name": e.get("name"),
                    "phone": e.get("phone"),
                    "no": e.get("no"),
                    "group_name": e.get("group"),
                    "group_id": group_id_by_name.get(e.get("group")),
                    "checked_in": bool(e.get("checkedIn")),
                }, "competition_entries")
            for si, s in enumerate(c.get("scores", [])):
                _insert(db, Score, {
                    "id": f"sc-{c['id']}-{s.get('entryId')}-{si}",  # 确定性 id
                    "competition_id": c["id"],
                    "entry_id": s.get("entryId"),
                    "weight": s.get("weight"),
                    "count": s.get("count"),
                    "max_single": s.get("maxSingle"),
                    "photo": s.get("photo"),
                    "recorded_by": s.get("by"),
                    "note": s.get("time"),
                }, "scores")
            for a in c.get("appeals", []):
                _insert(db, Appeal, {
                    "id": a["id"],
                    "competition_id": c["id"],
                    "entry_id": a.get("entryId"),
                    "reason": a.get("reason"),
                    "status": a.get("status"),
                }, "appeals")
        db.flush()

        # ---------- 俱乐部（club_applications 不 seed，平台审核时再产生） ----------
        for cl in data.get("clubs", []):
            _insert(db, Club, {
                "id": cl["id"],
                "name": cl.get("name"),
                "city": cl.get("city"),
                "leader": cl.get("leader"),
                "leader_id": cl.get("leaderId"),
                "member_count": cl.get("memberCount"),
                "status": cl.get("status"),
                "intro": cl.get("intro"),
            }, "clubs")
            for m in cl.get("members", []):
                _insert(db, ClubMember, {
                    "id": f"cmem-{cl['id']}-{m.get('id')}",  # 确定性 id
                    "club_id": cl["id"],
                    "user_id": m.get("id"),
                    "role": m.get("role"),
                    "status": "active",
                }, "club_members")
        db.flush()

        # ---------- 商品与商品订单（第一版仅到店自提） ----------
        for g in data.get("products", []):
            _insert(db, Product, {
                "id": g["id"],
                "merchant_id": "m1",
                "venue_id": g.get("venueId"),
                "name": g.get("name"),
                "category": g.get("category"),
                "price": g.get("price"),
                "origin": g.get("origin"),
                "sales": g.get("sales", 0),
                "rating": g.get("rating"),
                "color": g.get("color"),
                "emoji": g.get("emoji"),
                "stock": g.get("stock"),
                "desc": g.get("desc"),
                "specs": g.get("specs"),
            }, "products")
        for o in data.get("orders", []):
            _insert(db, ProductOrder, {
                "id": o["id"],
                "merchant_id": "m1",
                "product_id": o.get("productId"),
                "product_name": o.get("productName"),
                "buyer": o.get("buyer"),
                "buyer_id": user_id_by_name(o.get("buyer")),
                "qty": o.get("qty"),
                "amount": o.get("amount"),
                "status": o.get("status"),
                "date": o.get("date"),
            }, "product_orders")
        db.flush()

        # ---------- 客户 / 放鱼 / 账本 / 员工 ----------
        for cu in data.get("customers", []):
            _insert(db, Customer, {
                "id": cu["id"],
                "merchant_id": "m1",
                "name": cu.get("name"),
                "phone": cu.get("phone"),
                "level": cu.get("level"),
                "total_spent": cu.get("totalSpent"),
                "visits": cu.get("visits"),
                "last_visit": cu.get("lastVisit"),
                "tags": cu.get("tags"),
            }, "customers")
        for st in data.get("stocking", []):
            _insert(db, StockingRecord, {
                "id": st["id"],
                "merchant_id": "m1",
                "venue_id": st.get("venueId"),
                "venue_name": st.get("venueName"),
                "pond_id": st.get("pondId"),
                "pond_name": st.get("pondName"),
                "date": st.get("date"),
                "fish": st.get("fish"),
                "qty": st.get("qty"),
                "weight": st.get("weight"),
                "unit_price": st.get("unitPrice"),
                "cost": st.get("cost"),
                "supplier": st.get("supplier"),
            }, "stocking_records")
        for le in data.get("ledger", []):
            _insert(db, LedgerEntry, {
                "id": le["id"],
                "merchant_id": "m1",
                "date": le.get("date"),
                "kind": le.get("kind"),
                "category": le.get("category"),
                "amount": le.get("amount"),
                "note": le.get("note"),
            }, "ledger_entries")
        for sf in data.get("staff", []):
            _insert(db, Staff, {
                "id": sf["id"],
                "merchant_id": "m1",
                "venue_id": sf.get("venueId"),
                "venue_name": sf.get("venueName"),
                "name": sf.get("name"),
                "role": sf.get("role"),
                "phone": sf.get("phone"),
            }, "staff")
        db.flush()

        # ---------- 预约订单 ----------
        for b in data.get("bookings", []):
            spot_id = spot_by_pond_no.get((b.get("pondId"), b.get("spotNo")))
            _insert(db, Booking, {
                "id": b["id"],
                "venue_id": b.get("venueId"),
                "venue_name": b.get("venueName"),
                "pond_id": b.get("pondId"),
                "pond_name": b.get("pondName"),
                "spot_id": spot_id,
                "spot_no": b.get("spotNo"),
                "date": b.get("date"),
                "session": b.get("session"),
                "status": b.get("status"),
                "price": b.get("price"),
                "customer": b.get("customer"),
                "customer_id": user_id_by_name(b.get("customer")),
                "pay_method": b.get("payMethod"),
                "code": b.get("code"),
            }, "bookings")

        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    print("种子数据导入完成（seed_data.json -> 数据库）：")
    for table in sorted(counts):
        added, skipped = counts[table]
        print(f"  {table}: 新增 {added}，已存在跳过 {skipped}")
    print("  memberships: 未 seed（mock 无会员等级数据）")
    print("  post_likes: 未 seed（按约定不灌入点赞）")
    print("  club_applications: 未 seed（空表，平台审核时再产生）")
    if warnings:
        print(f"字段警告（{len(warnings)} 条，模型无此列已跳过）：")
        for w in sorted(set(warnings)):
            print(f"  - {w}")


if __name__ == "__main__":
    main()
