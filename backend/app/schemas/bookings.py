"""预约 / 收款 schemas：Booking / PaymentRecord 各配 Create / Update / Out。

订单状态集（预约订单与商品订单共用）：
'待付款' / '线下已付款' / '待核销' / '已完成' / '已取消'。
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

OrderStatus = Literal["待付款", "线下已付款", "待核销", "已完成", "已取消"]
OrderType = Literal["booking", "product"]


class BookingCreate(BaseModel):
    venue_id: str
    venue_name: str | None = None  # 服务端从钓场填充
    pond_id: str | None = None
    pond_name: str | None = None
    spot_id: str | None = None
    spot_no: str | None = None
    date: str
    session: str
    status: OrderStatus = "待付款"
    price: float | None = None  # 为空时服务端取钓位价，仍无价则 422
    customer: str | None = None  # 默认取当前用户昵称
    customer_id: str | None = None
    pay_method: str | None = None
    code: str | None = None


class BookingUpdate(BaseModel):
    venue_id: str | None = None
    venue_name: str | None = None
    pond_id: str | None = None
    pond_name: str | None = None
    spot_id: str | None = None
    spot_no: str | None = None
    date: str | None = None
    session: str | None = None
    status: OrderStatus | None = None
    price: float | None = None
    customer: str | None = None
    customer_id: str | None = None
    pay_method: str | None = None
    code: str | None = None


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    venue_id: str
    venue_name: str
    pond_id: str | None = None
    pond_name: str | None = None
    spot_id: str | None = None
    spot_no: str | None = None
    date: str
    session: str
    status: str
    price: float
    customer: str
    customer_id: str | None = None
    pay_method: str | None = None
    code: str | None = None
    created_at: datetime
    updated_at: datetime


class PaymentRecordCreate(BaseModel):
    order_type: OrderType
    order_id: str
    amount: float
    method: str
    recorded_by: str | None = None
    note: str | None = None


class PaymentRecordUpdate(BaseModel):
    order_type: OrderType | None = None
    order_id: str | None = None
    amount: float | None = None
    method: str | None = None
    recorded_by: str | None = None
    note: str | None = None


class PaymentRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    order_type: str
    order_id: str
    amount: float
    method: str
    recorded_by: str | None = None
    note: str | None = None
    created_at: datetime
    updated_at: datetime
