"""钓友圈 API v1 —— products：商品与商品订单（到店自提）。

收款只有线下登记（services.register_payment），不接微信支付、不代收货款。
注意路由顺序：/orders/* 必须先于 /{product_id} 定义，避免 "orders"
被当成 product_id 匹配。
"""

import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import (
    get_current_merchant,
    get_current_user,
    get_optional_merchant,
    require_merchant,
)
from app.models import Merchant, PaymentRecord, Product, ProductOrder, User, Venue
from app.schemas import (
    PaymentRecordOut,
    ProductCreate,
    ProductOrderOut,
    ProductOut,
    ProductUpdate,
)
from app.services.bookings import register_payment

router = APIRouter(prefix="/products", tags=["products"])


class OrderIn(BaseModel):
    qty: int = 1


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


def _get_product_or_404(db: Session, product_id: str) -> Product:
    product = db.query(Product).filter(Product.id == product_id).first()
    if product is None:
        raise HTTPException(status_code=404, detail="商品不存在")
    return product


def _check_own_product(product: Product, merchant: Merchant) -> None:
    if product.merchant_id != merchant.id:
        raise HTTPException(status_code=403, detail="只能操作本商户的商品")


@router.get("/", response_model=list[ProductOut])
def list_products(
    category: str | None = None,
    venue_id: str | None = None,
    keyword: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = db.query(Product)
    if category:
        q = q.filter(Product.category == category)
    if venue_id:
        q = q.filter(Product.venue_id == venue_id)
    if keyword:
        q = q.filter(Product.name.ilike(f"%{keyword}%"))
    return q.offset(skip).limit(limit).all()


@router.post("/", response_model=ProductOut, status_code=201)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user: User = Depends(get_current_user),
):
    """商户上架商品（merchant_id 取当前商户）。"""
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data["merchant_id"] = merchant.id
    if data.get("venue_id"):
        venue = db.query(Venue).filter(Venue.id == data["venue_id"]).first()
        if venue is None:
            raise HTTPException(status_code=404, detail="钓场不存在")
        if venue.merchant_id != merchant.id:
            raise HTTPException(status_code=403, detail="只能关联自己的钓场")
    product = Product(**data)
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.get("/orders/me", response_model=list[ProductOrderOut])
def list_my_orders(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """我的商品订单。"""
    return (
        db.query(ProductOrder)
        .filter(ProductOrder.buyer_id == current_user.id)
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.get("/orders", response_model=list[ProductOrderOut])
def list_merchant_orders(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
):
    """本商户商品订单。"""
    return (
        db.query(ProductOrder)
        .filter(ProductOrder.merchant_id == merchant.id)
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.patch("/orders/{order_id}/status", response_model=ProductOrderOut)
def update_order_status(
    order_id: str,
    payload: StatusIn,
    db: Session = Depends(get_db),
    merchant: Merchant | None = Depends(get_optional_merchant),
    current_user: User = Depends(get_current_user),
):
    """商户改商品订单状态；平台管理员可改任意商户的订单。

    注：原实现在 handler 内已写 admin 放行，但 get_current_merchant
    依赖会先要求管理员传 merchant_id，导致不带参数的管理员调用在依赖
    层就 403；改为 optional 商户依赖后放行才真正生效。
    """
    _check_writable(current_user)
    order = db.query(ProductOrder).filter(ProductOrder.id == order_id).first()
    if order is None:
        raise HTTPException(status_code=404, detail="订单不存在")
    if current_user.role != "admin":
        merchant = require_merchant(merchant)
        if order.merchant_id != merchant.id:
            raise HTTPException(status_code=403, detail="只能操作本商户的订单")
    order.status = payload.status
    db.commit()
    db.refresh(order)
    return order


@router.post("/orders/{order_id}/payments", response_model=PaymentRecordOut, status_code=201)
def add_order_payment(
    order_id: str,
    payload: PaymentIn,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user: User = Depends(get_current_user),
):
    """商品订单线下收款登记（order_type='product'）。请求显式传
    mark_paid=true 且累计收款覆盖全款时，把订单状态置为'线下已付款'。"""
    _check_writable(current_user)
    order = db.query(ProductOrder).filter(ProductOrder.id == order_id).first()
    if order is None:
        raise HTTPException(status_code=404, detail="订单不存在")
    if order.merchant_id != merchant.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="只能操作本商户的订单")
    paid_before = (
        db.query(func.coalesce(func.sum(PaymentRecord.amount), 0))
        .filter(
            PaymentRecord.order_type == "product",
            PaymentRecord.order_id == order.id,
        )
        .scalar()
        or 0
    )
    record = register_payment(
        db, "product", order.id, payload.amount, payload.method, current_user.id
    )
    if payload.mark_paid:
        db.refresh(order)
        total_paid = float(paid_before) + float(payload.amount)
        if total_paid >= float(order.amount or 0):
            order.status = "线下已付款"
            db.commit()
    return record


@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: str, db: Session = Depends(get_db)):
    return _get_product_or_404(db, product_id)


@router.patch("/{product_id}", response_model=ProductOut)
def update_product(
    product_id: str,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    merchant: Merchant | None = Depends(get_optional_merchant),
    current_user: User = Depends(get_current_user),
):
    """商户改商品；平台管理员可改任意商品。"""
    _check_writable(current_user)
    product = _get_product_or_404(db, product_id)
    if current_user.role != "admin":
        _check_own_product(product, require_merchant(merchant))
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(product, field, value)
    db.commit()
    db.refresh(product)
    return product


@router.delete("/{product_id}")
def delete_product(
    product_id: str,
    db: Session = Depends(get_db),
    merchant: Merchant | None = Depends(get_optional_merchant),
    current_user: User = Depends(get_current_user),
):
    """商户删商品；平台管理员可删任意商品。

    外键说明：ProductOrder.product_id 无 ondelete 级联，商品已有订单时
    不删，返回 409 明示；未预见的关联引用由 IntegrityError 兜底转 409。
    """
    _check_writable(current_user)
    product = _get_product_or_404(db, product_id)
    if current_user.role != "admin":
        _check_own_product(product, require_merchant(merchant))
    if db.query(ProductOrder).filter(ProductOrder.product_id == product.id).count():
        raise HTTPException(status_code=409, detail="该商品已有订单，无法删除")
    db.delete(product)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="该商品仍有关联记录，无法删除")
    return {"deleted": True, "product_id": product_id}


@router.post("/{product_id}/orders", response_model=ProductOrderOut, status_code=201)
def create_order(
    product_id: str,
    payload: OrderIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """下单：扣 stock，不足 409；生成 ProductOrder，状态'待付款'；到店自提。

    跨组约定（方案 a）：新建订单时 merchant_id 从商品的 merchant_id 复制
    过来（供 dashboard 按 merchant_id 过滤待付款订单）；商品本身
    merchant_id 为空时，订单的 merchant_id 留空（字段可空）。
    """
    _check_writable(current_user)
    if payload.qty < 1:
        raise HTTPException(status_code=400, detail="qty 至少为 1")
    product = _get_product_or_404(db, product_id)
    if (product.stock or 0) < payload.qty:
        raise HTTPException(status_code=409, detail="库存不足")
    product.stock = (product.stock or 0) - payload.qty
    order = ProductOrder(
        product_id=product.id,
        product_name=product.name,
        buyer=current_user.nickname,
        buyer_id=current_user.id,
        merchant_id=product.merchant_id,
        qty=payload.qty,
        amount=float(product.price or 0) * payload.qty,
        status="待付款",
        date=datetime.date.today().isoformat(),
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return order
