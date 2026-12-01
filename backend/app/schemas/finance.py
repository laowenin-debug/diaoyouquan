"""财务 schemas：StockingRecord / LedgerEntry / Staff 各配 Create / Update / Out。"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

LedgerKind = Literal["收入", "支出"]
StaffRole = Literal["收银员", "管理员", "普通员工"]


class StockingRecordCreate(BaseModel):
    merchant_id: str | None = None
    venue_id: str
    venue_name: str
    pond_id: str | None = None
    pond_name: str | None = None
    date: str
    fish: str
    qty: int
    weight: float
    unit_price: float
    cost: float
    supplier: str | None = None


class StockingRecordUpdate(BaseModel):
    merchant_id: str | None = None
    venue_id: str | None = None
    venue_name: str | None = None
    pond_id: str | None = None
    pond_name: str | None = None
    date: str | None = None
    fish: str | None = None
    qty: int | None = None
    weight: float | None = None
    unit_price: float | None = None
    cost: float | None = None
    supplier: str | None = None


class StockingRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    merchant_id: str | None = None
    venue_id: str
    venue_name: str
    pond_id: str | None = None
    pond_name: str | None = None
    date: str
    fish: str
    qty: int
    weight: float
    unit_price: float
    cost: float
    supplier: str | None = None
    created_at: datetime
    updated_at: datetime


class LedgerEntryCreate(BaseModel):
    merchant_id: str | None = None  # 服务端从当前商户填充，客户端不用传
    date: str
    kind: LedgerKind
    category: str
    amount: float
    note: str | None = None


class LedgerEntryUpdate(BaseModel):
    merchant_id: str | None = None
    date: str | None = None
    kind: LedgerKind | None = None
    category: str | None = None
    amount: float | None = None
    note: str | None = None


class LedgerEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    merchant_id: str
    date: str
    kind: str
    category: str
    amount: float
    note: str | None = None
    created_at: datetime
    updated_at: datetime


class StaffCreate(BaseModel):
    merchant_id: str | None = None  # 服务端从当前商户填充，客户端不用传
    name: str
    role: StaffRole
    phone: str | None = None
    venue_id: str | None = None
    venue_name: str | None = None


class StaffUpdate(BaseModel):
    merchant_id: str | None = None
    name: str | None = None
    role: StaffRole | None = None
    phone: str | None = None
    venue_id: str | None = None
    venue_name: str | None = None


class StaffOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    merchant_id: str
    name: str
    role: str
    phone: str | None = None
    venue_id: str | None = None
    venue_name: str | None = None
    created_at: datetime
    updated_at: datetime
