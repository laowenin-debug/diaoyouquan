"""客户 schemas：Customer / Membership 各配 Create / Update / Out。"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CustomerCreate(BaseModel):
    merchant_id: str | None = None  # 服务端从当前商户填充，客户端不用传
    name: str
    phone: str | None = None
    level: str = "普通"
    total_spent: float = 0
    visits: int = 0
    last_visit: str | None = None
    tags: list[str] = Field(default_factory=list)


class CustomerUpdate(BaseModel):
    merchant_id: str | None = None
    name: str | None = None
    phone: str | None = None
    level: str | None = None
    total_spent: float | None = None
    visits: int | None = None
    last_visit: str | None = None
    tags: list[str] | None = None


class CustomerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    merchant_id: str
    name: str
    phone: str | None = None
    level: str
    total_spent: float
    visits: int
    last_visit: str | None = None
    tags: list[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class MembershipCreate(BaseModel):
    customer_id: str
    level: str
    started: str | None = None
    note: str | None = None


class MembershipUpdate(BaseModel):
    customer_id: str | None = None
    level: str | None = None
    started: str | None = None
    note: str | None = None


class MembershipOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    customer_id: str
    level: str
    started: str | None = None
    note: str | None = None
    created_at: datetime
    updated_at: datetime
