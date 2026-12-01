"""预约与线下收款登记。

红线：只做线下收款登记（method 如“线下微信”/“线下现金”），绝不做任何
在线支付、微信支付、代收货款的调用。
"""

from __future__ import annotations

import random

from fastapi import HTTPException

from app.models import Booking, PaymentRecord, Pond, Venue, VenueSpot


def _get_nickname(user) -> str | None:
    if user is None:
        return None
    return getattr(user, "nickname", None) or getattr(user, "name", None)


def _get_user_id(user):
    if user is None:
        return None
    return getattr(user, "id", None)


def create_booking(db, data: dict, current_user) -> Booking:
    """新建预约。指定钓位时校验并在同一事务内把钓位状态写回“已预约”。

    data: venue_id、pond_id（可空）、spot_id（可空）、date、session、price、customer。
    纯人数订单（spot_id 为空）不占钓位。
    """
    spot_id = data.get("spot_id")
    spot = None
    if spot_id:
        spot = db.query(VenueSpot).filter(VenueSpot.id == spot_id).first()
        if spot is None:
            raise HTTPException(status_code=404, detail="钓位不存在")
        if spot.status != "空闲":
            raise HTTPException(status_code=409, detail="该钓位已被预约")

    venue = db.query(Venue).filter(Venue.id == data.get("venue_id")).first()
    if venue is None:
        raise HTTPException(status_code=404, detail="钓场不存在")
    pond = None
    pond_id = data.get("pond_id")
    if pond_id:
        pond = db.query(Pond).filter(Pond.id == pond_id).first()
        if pond is None:
            raise HTTPException(status_code=404, detail="鱼塘不存在")
    if not data.get("date") or not data.get("session"):
        raise HTTPException(status_code=422, detail="缺少预约日期或场次")
    price = data.get("price")
    if price is None and spot is not None:
        price = spot.price
    if price is None:
        raise HTTPException(status_code=422, detail="缺少价格")

    booking = Booking(
        venue_id=data.get("venue_id"),
        venue_name=venue.name,
        pond_id=pond_id,
        pond_name=pond.name if pond else data.get("pond_name"),
        spot_id=spot_id,
        spot_no=spot.no if spot else data.get("spot_no"),
        date=data.get("date"),
        session=data.get("session"),
        price=price,
        customer=data.get("customer") or _get_nickname(current_user) or "钓友",
        customer_id=_get_user_id(current_user),
        code=data.get("code") or ("DYQ-%04d" % random.randint(0, 9999)),
        status=data.get("status") or "待付款",
    )
    db.add(booking)
    if spot is not None:
        spot.status = "已预约"
        db.add(spot)
    db.flush()
    db.commit()
    db.refresh(booking)
    return booking


def cancel_booking(db, booking, current_user) -> Booking:
    """取消预约；若占用的钓位当前仍是“已预约”，恢复为“空闲”。"""
    booking.status = "已取消"
    db.add(booking)
    if getattr(booking, "spot_id", None):
        spot = db.query(VenueSpot).filter(VenueSpot.id == booking.spot_id).first()
        if spot is not None and spot.status == "已预约":
            spot.status = "空闲"
            db.add(spot)
    db.flush()
    db.commit()
    db.refresh(booking)
    return booking


def register_payment(
    db, order_type: str, order_id: str, amount: float, method: str, recorded_by
) -> PaymentRecord:
    """线下收款登记：只写一条 PaymentRecord，不做任何在线支付调用。

    order_type: 'booking'（预约）或 'product'（商品）等；
    method: '线下微信' / '线下现金' 等线下方式；
    recorded_by: 登记人（User 对象，存其 id；或直接给 user_id 字符串）。
    """
    if isinstance(recorded_by, str):
        recorded_by_id = recorded_by or None
    else:
        recorded_by_id = _get_user_id(recorded_by)
    record = PaymentRecord(
        order_type=order_type,
        order_id=order_id,
        amount=amount,
        method=method,
        recorded_by=recorded_by_id,
    )
    db.add(record)
    db.flush()
    db.commit()
    db.refresh(record)
    return record
