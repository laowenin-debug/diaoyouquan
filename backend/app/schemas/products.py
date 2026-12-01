"""商品 schemas：Product / ProductOrder 各配 Create / Update / Out。

订单状态集与预约订单共用（见 app.schemas.bookings.OrderStatus）。
"""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.schemas.bookings import OrderStatus


class ProductCreate(BaseModel):
    name: str
    category: str
    price: float
    origin: float | None = None
    sales: int = 0
    rating: float = 0
    color: str | None = None
    emoji: str | None = None
    stock: int = 0
    venue_id: str | None = None
    merchant_id: str | None = None
    desc: str | None = None
    specs: list[dict[str, Any]] | None = None


class ProductUpdate(BaseModel):
    name: str | None = None
    category: str | None = None
    price: float | None = None
    origin: float | None = None
    sales: int | None = None
    rating: float | None = None
    color: str | None = None
    emoji: str | None = None
    stock: int | None = None
    venue_id: str | None = None
    merchant_id: str | None = None
    desc: str | None = None
    specs: list[dict[str, Any]] | None = None


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    category: str
    price: float
    origin: float | None = None
    sales: int
    rating: float
    color: str | None = None
    emoji: str | None = None
    stock: int
    venue_id: str | None = None
    merchant_id: str | None = None
    desc: str | None = None
    specs: list[dict[str, Any]] | None = None
    created_at: datetime
    updated_at: datetime


class ProductOrderCreate(BaseModel):
    product_id: str
    product_name: str
    buyer: str
    buyer_id: str | None = None
    merchant_id: str | None = None
    qty: int
    amount: float
    status: OrderStatus = "待付款"
    date: str


class ProductOrderUpdate(BaseModel):
    product_id: str | None = None
    product_name: str | None = None
    buyer: str | None = None
    buyer_id: str | None = None
    merchant_id: str | None = None
    qty: int | None = None
    amount: float | None = None
    status: OrderStatus | None = None
    date: str | None = None


class ProductOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    product_id: str
    product_name: str
    buyer: str
    buyer_id: str | None = None
    merchant_id: str | None = None
    qty: int
    amount: float
    status: str
    date: str
    created_at: datetime
    updated_at: datetime
