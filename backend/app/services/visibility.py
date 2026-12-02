"""野钓钓位 / 动态可见性规则。

visibility 取值：public（公开）/ friends（仅好友可见）/ private（仅自己可见），
缺省视为 public。公开只显示大致区域（area），精确位置（exact_location）
只在 friends/private 且查看者通过 can_view 校验时才返回。
"""

from __future__ import annotations

from sqlalchemy import or_

from app.models import Friendship


def can_view(
    visibility: str | None,
    owner_id: str | None,
    viewer_id: str | None,
    friend_ids: set | None = None,
) -> bool:
    """判断 viewer 是否有权查看一条 visibility 受控的内容。"""
    visibility = (visibility or "public").strip().lower()
    if visibility == "public":
        return True
    if owner_id is not None and viewer_id is not None and owner_id == viewer_id:
        return True
    if visibility == "friends":
        return bool(viewer_id) and bool(friend_ids) and viewer_id in friend_ids
    if visibility == "private":
        return False
    return False


def get_friend_ids(db, user_id: str) -> set:
    """返回 user_id 的全部好友 id（Friendship status='accepted'，双向都算）。"""
    if not user_id:
        return set()
    rows = (
        db.query(Friendship)
        .filter(
            or_(Friendship.user_id == user_id, Friendship.friend_id == user_id),
            Friendship.status == "accepted",
        )
        .all()
    )
    result = set()
    for row in rows:
        if row.user_id == user_id:
            result.add(row.friend_id)
        else:
            result.add(row.user_id)
    return result


def serialize_wild_spot(spot, viewer_id: str | None, friend_ids: set | None = None) -> dict:
    """把 WildSpot 对象转成对 viewer 可见的 dict。

    精确位置规则：visibility=='public' 时公开只显示 area，exact_location 置 None；
    visibility 为 friends/private 且 can_view 通过时保留 exact_location；否则置 None。
    """
    visibility = getattr(spot, "visibility", None) or "public"
    owner_id = getattr(spot, "user_id", None)
    visible = can_view(visibility, owner_id, viewer_id, friend_ids)
    exact_location = getattr(spot, "exact_location", None)
    if visibility == "public" or not visible:
        exact_location = None
    stored_exact_visible = getattr(spot, "exact_visible", None)
    if stored_exact_visible is None:
        stored_exact_visible = bool(visible and visibility != "public")
    return {
        "id": spot.id,
        "user_id": owner_id,
        "name": getattr(spot, "name", None),
        "water_type": getattr(spot, "water_type", None),
        "city": getattr(spot, "city", None),
        "area": getattr(spot, "area", None),
        # 地图坐标是“大致区域”中心（公开可见），精确位置仍由 exact_location 按可见性控制
        "latitude": getattr(spot, "latitude", None),
        "longitude": getattr(spot, "longitude", None),
        "exact_location": exact_location,
        "visibility": visibility,
        "exact_visible": bool(stored_exact_visible),
        "is_banned": bool(getattr(spot, "is_banned", False)),
        "is_private": bool(getattr(spot, "is_private", False)),
        "likes": getattr(spot, "likes", 0) or 0,
        "visits": getattr(spot, "visits", 0) or 0,
        # 钓位实拍图 URL 列表（v2.3）：与钓位本身同可见性，能看到钓位就能看到图
        "images": list(getattr(spot, "images", None) or []),
    }
