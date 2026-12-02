"""钓友圈 API v1 —— merchant：商户工作台（全部要 get_current_merchant）。

日报口径（与同事约定，见汇报）：到场人数 = 当日预约中状态为'待核销'或
'已完成'的单数；放鱼成本 = 当日放鱼记录 cost 之和；收入/支出 = 当日账本
kind='收入'/'支出' 之和。
"""

import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_merchant, get_current_user
from app.models import (
    Booking,
    Competition,
    Customer,
    LedgerEntry,
    Merchant,
    Pond,
    Product,
    Staff,
    StockingRecord,
    User,
    Venue,
    VenueSpot,
)
from app.schemas import (
    CustomerCreate,
    CustomerOut,
    CustomerUpdate,
    CompetitionOut,
    LedgerEntryCreate,
    LedgerEntryOut,
    PondOut,
    ProductOut,
    StaffCreate,
    StaffOut,
    StaffUpdate,
    StockingRecordCreate,
    StockingRecordOut,
    VenueOut,
    VenueSpotOut,
)
from app.services.dashboard import get_dashboard

router = APIRouter(prefix="/merchant", tags=["merchant"])


def _check_writable(user: User) -> None:
    if user.banned:
        raise HTTPException(status_code=403, detail="账号已被拉黑，无法进行写操作")


def _venue_ids(db: Session, merchant: Merchant) -> list[str]:
    return [
        v.id for v in db.query(Venue).filter(Venue.merchant_id == merchant.id).all()
    ]


def _venue_detail(db: Session, venue: Venue) -> dict:
    """钓场详情拼装：VenueOut + ponds/spots，与 /venues/{id} 同款（该接口
    暂无 VenueDetailOut schema，见 venues.py）。工作台统计空闲钓位需要 ponds，
    所以本商户钓场列表也带详情返回。"""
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


@router.get("/dashboard")
def dashboard(
    date: str | None = None,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    """经营仪表盘：调 services.get_dashboard；today 默认当天，可传 ?date=。"""
    today = date or datetime.date.today().isoformat()
    return get_dashboard(db, merchant.id, today)


@router.get("/venues")
def list_my_venues(
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    """本商户名下钓场（商户隔离）：只返回 merchant_id == 当前商户的钓场，
    每项为 VenueOut 字段 + ponds/spots（与 /venues/{id} 详情同款拼装，
    供工作台按自家钓场统计空闲钓位）。venueOwner 按登录账号取商户；
    admin 需传 ?merchant_id= 指定商户，其余角色 403（见 get_current_merchant）。"""
    venues = (
        db.query(Venue)
        .filter(Venue.merchant_id == merchant.id)
        .order_by(Venue.created_at)
        .all()
    )
    return [_venue_detail(db, v) for v in venues]


@router.get("/bookings")
def list_merchant_bookings(
    status: str | None = None,
    date: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    """本商户预约列表：status / date 过滤。"""
    q = db.query(Booking).filter(Booking.venue_id.in_(_venue_ids(db, merchant)))
    if status:
        q = q.filter(Booking.status == status)
    if date:
        q = q.filter(Booking.date == date)
    return q.offset(skip).limit(limit).all()


@router.get("/customers", response_model=list[CustomerOut])
def list_customers(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    return (
        db.query(Customer)
        .filter(Customer.merchant_id == merchant.id)
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.post("/customers", response_model=CustomerOut, status_code=201)
def create_customer(
    payload: CustomerCreate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user: User = Depends(get_current_user),
):
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data["merchant_id"] = merchant.id
    customer = Customer(**data)
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


@router.patch("/customers/{customer_id}", response_model=CustomerOut)
def update_customer(
    customer_id: str,
    payload: CustomerUpdate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user: User = Depends(get_current_user),
):
    _check_writable(current_user)
    customer = (
        db.query(Customer)
        .filter(Customer.id == customer_id, Customer.merchant_id == merchant.id)
        .first()
    )
    if customer is None:
        raise HTTPException(status_code=404, detail="客户不存在")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(customer, field, value)
    db.commit()
    db.refresh(customer)
    return customer


@router.get("/stocking", response_model=list[StockingRecordOut])
def list_stocking(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    return (
        db.query(StockingRecord)
        .filter(StockingRecord.merchant_id == merchant.id)
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.post("/stocking", response_model=StockingRecordOut, status_code=201)
def create_stocking(
    payload: StockingRecordCreate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user: User = Depends(get_current_user),
):
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data["merchant_id"] = merchant.id
    record = StockingRecord(**data)
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/ledger", response_model=list[LedgerEntryOut])
def list_ledger(
    kind: str | None = None,
    date: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    """本商户账本：kind / date 过滤。"""
    q = db.query(LedgerEntry).filter(LedgerEntry.merchant_id == merchant.id)
    if kind:
        q = q.filter(LedgerEntry.kind == kind)
    if date:
        q = q.filter(LedgerEntry.date == date)
    return q.offset(skip).limit(limit).all()


@router.post("/ledger", response_model=LedgerEntryOut, status_code=201)
def create_ledger(
    payload: LedgerEntryCreate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user: User = Depends(get_current_user),
):
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data["merchant_id"] = merchant.id
    entry = LedgerEntry(**data)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.get("/staff", response_model=list[StaffOut])
def list_staff(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    return (
        db.query(Staff)
        .filter(Staff.merchant_id == merchant.id)
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.post("/staff", response_model=StaffOut, status_code=201)
def create_staff(
    payload: StaffCreate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user: User = Depends(get_current_user),
):
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data["merchant_id"] = merchant.id
    staff = Staff(**data)
    db.add(staff)
    db.commit()
    db.refresh(staff)
    return staff


@router.patch("/staff/{staff_id}", response_model=StaffOut)
def update_staff(
    staff_id: str,
    payload: StaffUpdate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user: User = Depends(get_current_user),
):
    _check_writable(current_user)
    staff = (
        db.query(Staff)
        .filter(Staff.id == staff_id, Staff.merchant_id == merchant.id)
        .first()
    )
    if staff is None:
        raise HTTPException(status_code=404, detail="员工不存在")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(staff, field, value)
    db.commit()
    db.refresh(staff)
    return staff


@router.get("/report/daily")
def daily_report(
    date: str | None = None,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    """日报汇总：当日收入 / 支出 / 到场人数 / 预约单数 / 放鱼成本。"""
    day = date or datetime.date.today().isoformat()
    venue_ids = _venue_ids(db, merchant)
    income = (
        db.query(func.coalesce(func.sum(LedgerEntry.amount), 0))
        .filter(
            LedgerEntry.merchant_id == merchant.id,
            LedgerEntry.date == day,
            LedgerEntry.kind == "收入",
        )
        .scalar()
        or 0
    )
    expense = (
        db.query(func.coalesce(func.sum(LedgerEntry.amount), 0))
        .filter(
            LedgerEntry.merchant_id == merchant.id,
            LedgerEntry.date == day,
            LedgerEntry.kind == "支出",
        )
        .scalar()
        or 0
    )
    stocking_cost = (
        db.query(func.coalesce(func.sum(StockingRecord.cost), 0))
        .filter(StockingRecord.merchant_id == merchant.id, StockingRecord.date == day)
        .scalar()
        or 0
    )
    bookings = (
        db.query(Booking)
        .filter(Booking.venue_id.in_(venue_ids), Booking.date == day)
        .all()
    )
    arrived = sum(1 for b in bookings if b.status in ("待核销", "已完成"))
    return {
        "date": day,
        "income": float(income),
        "expense": float(expense),
        "balance": float(income) - float(expense),
        "stocking_cost": float(stocking_cost),
        "bookings_count": len(bookings),
        "arrived_count": arrived,
    }


@router.get("/products", response_model=list[ProductOut])
def list_merchant_products(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    return (
        db.query(Product)
        .filter(Product.merchant_id == merchant.id)
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.get("/activities", response_model=list[CompetitionOut])
def list_merchant_activities(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    """本商户钓场的比赛列表。"""
    return (
        db.query(Competition)
        .filter(Competition.venue_id.in_(_venue_ids(db, merchant)))
        .offset(skip)
        .limit(limit)
        .all()
    )
