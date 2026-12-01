"""商户 schemas：Merchant / MerchantApplication 各配 Create / Update / Out。"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

VenueType = Literal["黑坑", "休闲塘", "水库", "竞技塘"]
ReviewStatus = Literal["待审核", "已通过", "已拒绝"]


class MerchantCreate(BaseModel):
    owner_id: str | None = None  # 服务端从当前登录用户填充，客户端不用传
    name: str
    city: str
    address: str
    phone: str
    intro: str | None = None
    status: str = "active"


class MerchantUpdate(BaseModel):
    owner_id: str | None = None
    name: str | None = None
    city: str | None = None
    address: str | None = None
    phone: str | None = None
    intro: str | None = None
    status: str | None = None


class MerchantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    owner_id: str
    name: str
    city: str
    address: str
    phone: str
    intro: str | None = None
    status: str
    created_at: datetime
    updated_at: datetime


class MerchantApplicationCreate(BaseModel):
    name: str
    type: VenueType
    city: str
    address: str
    applicant: str
    phone: str
    spot_count: int | None = None
    intro: str | None = None
    proof_uploaded: bool = False
    date: str | None = None  # 服务端默认当天，客户端不用传
    status: ReviewStatus = "待审核"
    applicant_user_id: str | None = None


class MerchantApplicationUpdate(BaseModel):
    name: str | None = None
    type: VenueType | None = None
    city: str | None = None
    address: str | None = None
    applicant: str | None = None
    phone: str | None = None
    spot_count: int | None = None
    intro: str | None = None
    proof_uploaded: bool | None = None
    date: str | None = None
    status: ReviewStatus | None = None
    applicant_user_id: str | None = None


class MerchantApplicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    type: str
    city: str
    address: str
    applicant: str
    phone: str
    spot_count: int | None = None
    intro: str | None = None
    proof_uploaded: bool
    date: str
    status: str
    applicant_user_id: str | None = None
    created_at: datetime
    updated_at: datetime
