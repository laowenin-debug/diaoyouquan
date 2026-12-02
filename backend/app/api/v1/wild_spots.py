"""钓友圈 API v1 —— wild_spots：野钓钓位分享与鱼情报告。

可见性：按 viewer 用 services.visibility.can_view 过滤；返回时用
serialize_wild_spot 置空无权查看的 exact_location。
注：列表与详情目前要求登录（小程序端恒有登录用户）；如需匿名浏览，
core 需提供可选登录依赖后再放开。
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.models import FishReport, User, WildSpot
from app.schemas import FishReportCreate, FishReportOut, WildSpotCreate, WildSpotOut, WildSpotUpdate
from app.services.visibility import can_view, get_friend_ids, serialize_wild_spot

router = APIRouter(prefix="/wild-spots", tags=["wild-spots"])


def _check_writable(user: User) -> None:
    if user.banned:
        raise HTTPException(status_code=403, detail="账号已被拉黑，无法进行写操作")


def _get_spot_or_404(db: Session, spot_id: str) -> WildSpot:
    spot = db.query(WildSpot).filter(WildSpot.id == spot_id).first()
    if spot is None:
        raise HTTPException(status_code=404, detail="野钓钓位不存在")
    return spot


def _check_can_view(spot: WildSpot, viewer: User, friend_ids: set) -> None:
    if viewer.role == "admin":
        return
    if not can_view(spot.visibility, spot.user_id, viewer.id, friend_ids):
        raise HTTPException(status_code=403, detail="无权查看该钓位")


def _serialize_for_viewer(spot: WildSpot, viewer: User, friend_ids: set) -> dict:
    """管理员看全部数据：精确位置也不置空（与 posts 的管理员可见规则一致）。"""
    data = serialize_wild_spot(spot, viewer.id, friend_ids)
    if viewer.role == "admin":
        data["exact_location"] = spot.exact_location
        data["exact_visible"] = True
    return data


@router.get("/")
def list_wild_spots(
    water_type: str | None = None,
    city: str | None = None,
    keyword: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """野钓钓位列表：water_type / city / keyword 过滤，按 viewer 的 can_view 过滤。"""
    friend_ids = get_friend_ids(db, current_user.id)
    q = db.query(WildSpot)
    if water_type:
        q = q.filter(WildSpot.water_type == water_type)
    if city:
        q = q.filter(WildSpot.city == city)
    if keyword:
        q = q.filter(
            (WildSpot.name.ilike(f"%{keyword}%")) | (WildSpot.area.ilike(f"%{keyword}%"))
        )
    visible = [
        spot
        for spot in q.all()
        if current_user.role == "admin"
        or can_view(spot.visibility, spot.user_id, current_user.id, friend_ids)
    ]
    page = visible[skip : skip + limit]
    return [_serialize_for_viewer(spot, current_user, friend_ids) for spot in page]


@router.get("/{spot_id}")
def get_wild_spot(
    spot_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    spot = _get_spot_or_404(db, spot_id)
    friend_ids = get_friend_ids(db, current_user.id)
    _check_can_view(spot, current_user, friend_ids)
    return _serialize_for_viewer(spot, current_user, friend_ids)


@router.post("/", response_model=WildSpotOut, status_code=201)
def create_wild_spot(
    payload: WildSpotCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """登录用户发布野钓钓位（user_id=当前用户，visibility 默认 public）。"""
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data.setdefault("user_id", current_user.id)
    data.setdefault("visibility", "public")
    spot = WildSpot(**data)
    db.add(spot)
    db.commit()
    db.refresh(spot)
    return spot


@router.patch("/{spot_id}", response_model=WildSpotOut)
def update_wild_spot(
    spot_id: str,
    payload: WildSpotUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """仅钓位主人可改；平台管理员可改任意钓位。"""
    _check_writable(current_user)
    spot = _get_spot_or_404(db, spot_id)
    if spot.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="只能修改自己发布的钓位")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(spot, field, value)
    db.commit()
    db.refresh(spot)
    return spot


@router.delete("/{spot_id}")
def delete_wild_spot(
    spot_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """仅钓位主人可删（连同其鱼情报告一并删除）；平台管理员可删任意钓位。"""
    _check_writable(current_user)
    spot = _get_spot_or_404(db, spot_id)
    if spot.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="只能删除自己发布的钓位")
    db.query(FishReport).filter(FishReport.spot_id == spot.id).delete(
        synchronize_session=False
    )
    db.delete(spot)
    db.commit()
    return {"deleted": True, "spot_id": spot_id}


@router.post("/{spot_id}/reports", response_model=FishReportOut, status_code=201)
def create_report(
    spot_id: str,
    payload: FishReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """发鱼情报告（须能查看该钓位）。"""
    _check_writable(current_user)
    spot = _get_spot_or_404(db, spot_id)
    friend_ids = get_friend_ids(db, current_user.id)
    _check_can_view(spot, current_user, friend_ids)
    data = payload.model_dump(exclude_unset=True)
    data.setdefault("spot_id", spot.id)
    data.setdefault("user_id", current_user.id)
    data.setdefault("user_name", current_user.nickname)
    report = FishReport(**data)
    db.add(report)
    db.commit()
    db.refresh(report)
    return report


@router.get("/{spot_id}/reports", response_model=list[FishReportOut])
def list_reports(
    spot_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    spot = _get_spot_or_404(db, spot_id)
    friend_ids = get_friend_ids(db, current_user.id)
    _check_can_view(spot, current_user, friend_ids)
    return (
        db.query(FishReport)
        .filter(FishReport.spot_id == spot.id)
        .offset(skip)
        .limit(limit)
        .all()
    )
