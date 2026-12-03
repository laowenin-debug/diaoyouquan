"""钓友圈 API v1 —— bookings：预约订单与线下收款登记。

收款只有线下登记（services.register_payment），不接微信支付、不代收货款。
注：GET / 的 scope=merchant 按 owner_id 查当前商户（admin 可再传 merchant_id
指定商户），未直接调用 get_current_merchant——该依赖无法在同一端点内按
scope 条件调用。
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.models import Booking, Merchant, PaymentRecord, User, Venue
from app.schemas import BookingCreate, BookingOut, PaymentRecordOut
from app.services.bookings import cancel_booking, create_booking, register_payment

router = APIRouter(prefix="/bookings", tags=["bookings"])


class StatusIn(BaseModel):
    status: str


class PaymentIn(BaseModel):
    amount: float
    method: str
    note: str | None = None
    mark_paid: bool = False


def _check_writable(user: User) -> None:
    if user.banned:
        raise HTTPException(status_code=403, detail="账号已被拉黑，无法进行写操作")


def _merchant_of(db: Session, user: User) -> Merchant | None:
    return db.query(Merchant).filter(Merchant.owner_id == user.id).first()


def _get_booking_or_404(db: Session, booking_id: str) -> Booking:
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if booking is None:
        raise HTTPException(status_code=404, detail="预约不存在")
    return booking


def _check_booking_visible(db: Session, booking: Booking, user: User) -> None:
    if user.role == "admin" or booking.customer_id == user.id:
        return
    merchant = _merchant_of(db, user)
    if merchant is not None:
        venue = db.query(Venue).filter(Venue.id == booking.venue_id).first()
        if venue is not None and venue.merchant_id == merchant.id:
            return
    raise HTTPException(status_code=403, detail="无权查看该预约")


def _check_booking_merchant(db: Session, booking: Booking, user: User) -> None:
    """商户侧操作：须是该预约所属钓场的商户（或平台管理员）。"""
    if user.role == "admin":
        return
    merchant = _merchant_of(db, user)
    if merchant is None:
        raise HTTPException(status_code=403, detail="仅商户可操作")
    venue = db.query(Venue).filter(Venue.id == booking.venue_id).first()
    if venue is None or venue.merchant_id != merchant.id:
        raise HTTPException(status_code=403, detail="只能操作本商户钓场的预约")


@router.post("/", response_model=BookingOut, status_code=201)
def create_new_booking(
    payload: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """下单预约：调 services.create_booking（校验钓位空闲并写回钓位状态）。"""
    _check_writable(current_user)
    booking = create_booking(
        db, payload.model_dump(exclude_unset=True), current_user
    )
    return booking


@router.get("/", response_model=list[BookingOut])
def list_bookings(
    scope: str | None = None,
    merchant_id: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """我的预约；商户角色时加 ?scope=merchant 返回本商户钓场的预约
   （admin 可再传 merchant_id 指定商户）。"""
    if scope == "merchant":
        if current_user.role == "admin" and merchant_id:
            merchant = (
                db.query(Merchant).filter(Merchant.id == merchant_id).first()
            )
            if merchant is None:
                raise HTTPException(status_code=404, detail="商户不存在")
        else:
            merchant = _merchant_of(db, current_user)
            if merchant is None:
                raise HTTPException(status_code=403, detail="当前用户不是商户")
        venue_ids = [
            v.id
            for v in db.query(Venue).filter(Venue.merchant_id == merchant.id).all()
        ]
        return (
            db.query(Booking)
            .filter(Booking.venue_id.in_(venue_ids))
            .offset(skip)
            .limit(limit)
            .all()
        )
    return (
        db.query(Booking)
        .filter(Booking.customer_id == current_user.id)
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.get("/{booking_id}", response_model=BookingOut)
def get_booking(
    booking_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """本人或相关商户可见。"""
    booking = _get_booking_or_404(db, booking_id)
    _check_booking_visible(db, booking, current_user)
    return booking


@router.patch("/{booking_id}/status", response_model=BookingOut)
def update_booking_status(
    booking_id: str,
    payload: StatusIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """商户改预约状态；顾客只能取消自己待付款的预约；取消时调 services.cancel_booking（恢复钓位空闲）。"""
    _check_writable(current_user)
    booking = _get_booking_or_404(db, booking_id)
    # 顾客自助取消：只放行“本人 + 待付款 + 改成已取消”，钓位随 cancel_booking 恢复空闲。
    # 已付款/待核销/已完成的取消请联系塘主（涉及线下收款，不由顾客单方改）；
    # 顾客改其他状态仍走下面的商户校验，会按今天一样报 403。
    if payload.status == "已取消" and booking.customer_id == current_user.id:
        if booking.status != "待付款":
            raise HTTPException(
                status_code=403, detail="只有待付款的预约可以自己取消，已付款请联系塘主"
            )
        cancel_booking(db, booking, current_user)
        db.refresh(booking)
        return booking
    _check_booking_merchant(db, booking, current_user)
    if payload.status == "已取消":
        cancel_booking(db, booking, current_user)
        db.refresh(booking)
        return booking
    booking.status = payload.status
    db.commit()
    db.refresh(booking)
    return booking


@router.post("/{booking_id}/payments", response_model=PaymentRecordOut, status_code=201)
def add_booking_payment(
    booking_id: str,
    payload: PaymentIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """线下收款登记（order_type='booking'）。请求显式传 mark_paid=true 且
    累计收款覆盖全款时，把订单状态置为'线下已付款'。"""
    _check_writable(current_user)
    booking = _get_booking_or_404(db, booking_id)
    _check_booking_merchant(db, booking, current_user)
    paid_before = (
        db.query(func.coalesce(func.sum(PaymentRecord.amount), 0))
        .filter(
            PaymentRecord.order_type == "booking",
            PaymentRecord.order_id == booking.id,
        )
        .scalar()
        or 0
    )
    record = register_payment(
        db, "booking", booking.id, payload.amount, payload.method, current_user.id
    )
    if payload.mark_paid:
        db.refresh(booking)
        total_paid = float(paid_before) + float(payload.amount)
        if total_paid >= float(booking.price or 0):
            booking.status = "线下已付款"
            db.commit()
    return record


@router.get("/{booking_id}/payments", response_model=list[PaymentRecordOut])
def list_booking_payments(
    booking_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = _get_booking_or_404(db, booking_id)
    _check_booking_visible(db, booking, current_user)
    return (
        db.query(PaymentRecord)
        .filter(
            PaymentRecord.order_type == "booking",
            PaymentRecord.order_id == booking.id,
        )
        .offset(skip)
        .limit(limit)
        .all()
    )
