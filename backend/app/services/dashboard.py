"""商户经营看板（dashboard）聚合查询。

一律按 merchant_id 隔离：LedgerEntry / StockingRecord / ProductOrder
直接按 merchant_id 过滤；Booking / VenueSpot 通过 Venue 归属到商户
（VenueSpot 经 Pond 归属到 Venue）。
"""

from __future__ import annotations

from sqlalchemy import func

from app.models import (
    Booking,
    LedgerEntry,
    Pond,
    ProductOrder,
    StockingRecord,
    Venue,
    VenueSpot,
)


def _venue_ids_for_merchant(db, merchant_id: str) -> list[str]:
    rows = db.query(Venue.id).filter(Venue.merchant_id == merchant_id).all()
    return [r[0] for r in rows]


def _sum_amount(query) -> float:
    total = query.scalar()
    return float(total) if total is not None else 0.0


def get_dashboard(db, merchant_id: str, today: str) -> dict:
    """返回商户当日 / 当月经营看板。

    today: 'YYYY-MM-DD'。month 前缀取 today[:7]。
    键：today_bookings、free_spots、today_income、pending_orders、
    today_stocking、month_income、month_expense、unarrived。
    """
    month_prefix = today[:7]
    venue_ids = _venue_ids_for_merchant(db, merchant_id)

    # 当日预约数：该商户钓场、date=today、status 不在已取消内
    today_bookings = 0
    pending_bookings = 0
    unarrived = 0
    if venue_ids:
        today_bookings = (
            db.query(func.count(Booking.id))
            .filter(
                Booking.venue_id.in_(venue_ids),
                Booking.date == today,
                Booking.status != "已取消",
            )
            .scalar()
            or 0
        )
        # 待付款预约数（与商品待付款订单相加）
        pending_bookings = (
            db.query(func.count(Booking.id))
            .filter(
                Booking.venue_id.in_(venue_ids),
                Booking.status == "待付款",
            )
            .scalar()
            or 0
        )
        # 未到场：当日预约中 status='待核销' 的数量（近似）
        unarrived = (
            db.query(func.count(Booking.id))
            .filter(
                Booking.venue_id.in_(venue_ids),
                Booking.date == today,
                Booking.status == "待核销",
            )
            .scalar()
            or 0
        )

    # 空闲钓位数：该商户全部 VenueSpot 中 status='空闲'
    free_spots = (
        db.query(func.count(VenueSpot.id))
        .join(Pond, VenueSpot.pond_id == Pond.id)
        .join(Venue, Pond.venue_id == Venue.id)
        .filter(Venue.merchant_id == merchant_id, VenueSpot.status == "空闲")
        .scalar()
        or 0
    )

    # 当日收入：LedgerEntry 当日 kind='收入' 合计
    today_income = _sum_amount(
        db.query(func.coalesce(func.sum(LedgerEntry.amount), 0)).filter(
            LedgerEntry.merchant_id == merchant_id,
            LedgerEntry.date == today,
            LedgerEntry.kind == "收入",
        )
    )

    # 待付款订单数：Booking 待付款 + ProductOrder 待付款
    pending_orders = pending_bookings + (
        db.query(func.count(ProductOrder.id))
        .filter(
            ProductOrder.merchant_id == merchant_id,
            ProductOrder.status == "待付款",
        )
        .scalar()
        or 0
    )

    # 当日放鱼总重：StockingRecord 当日 weight 合计
    today_stocking = _sum_amount(
        db.query(func.coalesce(func.sum(StockingRecord.weight), 0)).filter(
            StockingRecord.merchant_id == merchant_id,
            StockingRecord.date == today,
        )
    )

    # 当月收入 / 支出：LedgerEntry 按 date 前缀 today[:7] 匹配
    month_income = _sum_amount(
        db.query(func.coalesce(func.sum(LedgerEntry.amount), 0)).filter(
            LedgerEntry.merchant_id == merchant_id,
            LedgerEntry.date.like(month_prefix + "%"),
            LedgerEntry.kind == "收入",
        )
    )
    month_expense = _sum_amount(
        db.query(func.coalesce(func.sum(LedgerEntry.amount), 0)).filter(
            LedgerEntry.merchant_id == merchant_id,
            LedgerEntry.date.like(month_prefix + "%"),
            LedgerEntry.kind == "支出",
        )
    )

    return {
        "today_bookings": int(today_bookings),
        "free_spots": int(free_spots),
        "today_income": today_income,
        "pending_orders": int(pending_orders),
        "today_stocking": today_stocking,
        "month_income": month_income,
        "month_expense": month_expense,
        "unarrived": int(unarrived),
    }
