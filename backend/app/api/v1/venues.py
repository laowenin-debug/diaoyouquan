"""钓友圈 API v1 —— venues：钓场 / 鱼塘 / 钓位。

详情接口（GET /{venue_id}）用 VenueOut + ponds/spots 拼装成 dict 返回，
等 schemas 同事补 VenueDetailOut 后再改 response_model。
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_merchant, get_current_user
from app.models import Booking, Merchant, Pond, Venue, VenueSpot
from app.schemas import (
    PondCreate,
    PondOut,
    VenueCreate,
    VenueOut,
    VenueSpotOut,
    VenueSpotUpdate,
    VenueUpdate,
)
from pydantic import BaseModel

router = APIRouter(prefix="/venues", tags=["venues"])


class SpotItemIn(BaseModel):
    no: str
    price: float


class SpotBatchIn(BaseModel):
    spots: list[SpotItemIn]


def _check_writable(user) -> None:
    if user.banned:
        raise HTTPException(status_code=403, detail="账号已被拉黑，无法进行写操作")


def _get_venue_or_404(db: Session, venue_id: str) -> Venue:
    venue = db.query(Venue).filter(Venue.id == venue_id).first()
    if venue is None:
        raise HTTPException(status_code=404, detail="钓场不存在")
    return venue


def _check_own_venue(venue: Venue, merchant: Merchant) -> None:
    if venue.merchant_id != merchant.id:
        raise HTTPException(status_code=403, detail="只能操作自己的钓场")


def _venue_detail(db: Session, venue: Venue) -> dict:
    result = VenueOut.model_validate(venue, from_attributes=True).model_dump()
    ponds = db.query(Pond).filter(Pond.venue_id == venue.id).all()
    pond_list = []
    for pond in ponds:
        pond_data = PondOut.model_validate(pond, from_attributes=True).model_dump()
        spots = db.query(VenueSpot).filter(VenueSpot.pond_id == pond.id).all()
        pond_data["spots"] = [
            VenueSpotOut.model_validate(s, from_attributes=True).model_dump()
            for s in spots
        ]
        pond_list.append(pond_data)
    result["ponds"] = pond_list
    return result


@router.get("/", response_model=list[VenueOut])
def list_venues(
    city: str | None = None,
    type: str | None = None,
    keyword: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """公开列表：city / type / keyword（名称或地址）过滤。"""
    q = db.query(Venue)
    if city:
        q = q.filter(Venue.city == city)
    if type:
        q = q.filter(Venue.type == type)
    if keyword:
        q = q.filter(
            (Venue.name.ilike(f"%{keyword}%")) | (Venue.address.ilike(f"%{keyword}%"))
        )
    return q.offset(skip).limit(limit).all()


@router.get("/{venue_id}")
def get_venue(venue_id: str, db: Session = Depends(get_db)):
    """钓场详情：带 ponds 及其 spots 一并返回。"""
    venue = _get_venue_or_404(db, venue_id)
    return _venue_detail(db, venue)


@router.post("/", response_model=VenueOut, status_code=201)
def create_venue(
    payload: VenueCreate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user=Depends(get_current_user),
):
    """商户新建钓场（merchant_id 取当前商户）。"""
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data["merchant_id"] = merchant.id
    venue = Venue(**data)
    db.add(venue)
    db.commit()
    db.refresh(venue)
    return venue


@router.patch("/{venue_id}", response_model=VenueOut)
def update_venue(
    venue_id: str,
    payload: VenueUpdate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user=Depends(get_current_user),
):
    """商户改钓场：只能改自己的。"""
    _check_writable(current_user)
    venue = _get_venue_or_404(db, venue_id)
    _check_own_venue(venue, merchant)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(venue, field, value)
    db.commit()
    db.refresh(venue)
    return venue


@router.delete("/{venue_id}")
def delete_venue(
    venue_id: str,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user=Depends(get_current_user),
):
    """商户删钓场：有未完成预约时 409。"""
    _check_writable(current_user)
    venue = _get_venue_or_404(db, venue_id)
    _check_own_venue(venue, merchant)
    unfinished = (
        db.query(Booking)
        .filter(
            Booking.venue_id == venue.id,
            Booking.status.notin_(["已完成", "已取消"]),
        )
        .count()
    )
    if unfinished:
        raise HTTPException(status_code=409, detail="该钓场有未完成预约，无法删除")
    pond_ids = [p.id for p in db.query(Pond).filter(Pond.venue_id == venue.id).all()]
    if pond_ids:
        db.query(VenueSpot).filter(VenueSpot.pond_id.in_(pond_ids)).delete(
            synchronize_session=False
        )
        db.query(Pond).filter(Pond.venue_id == venue.id).delete(
            synchronize_session=False
        )
    db.delete(venue)
    db.commit()
    return {"deleted": True, "venue_id": venue_id}


@router.post("/{venue_id}/ponds", response_model=PondOut, status_code=201)
def create_pond(
    venue_id: str,
    payload: PondCreate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user=Depends(get_current_user),
):
    _check_writable(current_user)
    venue = _get_venue_or_404(db, venue_id)
    _check_own_venue(venue, merchant)
    data = payload.model_dump(exclude_unset=True)
    data["venue_id"] = venue.id
    pond = Pond(**data)
    db.add(pond)
    db.commit()
    db.refresh(pond)
    return pond


@router.get("/{venue_id}/ponds", response_model=list[PondOut])
def list_ponds(venue_id: str, db: Session = Depends(get_db)):
    venue = _get_venue_or_404(db, venue_id)
    return db.query(Pond).filter(Pond.venue_id == venue.id).all()


@router.post("/ponds/{pond_id}/spots", response_model=list[VenueSpotOut], status_code=201)
def batch_create_spots(
    pond_id: str,
    payload: SpotBatchIn,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user=Depends(get_current_user),
):
    """批量加钓位：{spots: [{no, price}]}，新钓位状态默认为'空闲'。"""
    _check_writable(current_user)
    pond = db.query(Pond).filter(Pond.id == pond_id).first()
    if pond is None:
        raise HTTPException(status_code=404, detail="鱼塘不存在")
    venue = _get_venue_or_404(db, pond.venue_id)
    _check_own_venue(venue, merchant)
    created: list[VenueSpot] = []
    for item in payload.spots:
        spot = VenueSpot(
            pond_id=pond.id, no=item.no, price=item.price, status="空闲"
        )
        db.add(spot)
        created.append(spot)
    db.commit()
    for spot in created:
        db.refresh(spot)
    return created


@router.patch("/spots/{spot_id}", response_model=VenueSpotOut)
def update_spot(
    spot_id: str,
    payload: VenueSpotUpdate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user=Depends(get_current_user),
):
    """商户改钓位状态 / 价格（只能改自己钓场的钓位）。"""
    _check_writable(current_user)
    spot = db.query(VenueSpot).filter(VenueSpot.id == spot_id).first()
    if spot is None:
        raise HTTPException(status_code=404, detail="钓位不存在")
    pond = db.query(Pond).filter(Pond.id == spot.pond_id).first()
    venue = _get_venue_or_404(db, pond.venue_id) if pond else None
    if venue is None:
        raise HTTPException(status_code=404, detail="钓场不存在")
    _check_own_venue(venue, merchant)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(spot, field, value)
    db.commit()
    db.refresh(spot)
    return spot
