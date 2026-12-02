"""新钓场申请 schemas：VenueApplication 的 Create / Out。"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

VenueApplicationType = Literal["黑坑", "休闲塘", "水库", "竞技塘", "海钓"]
VenueApplicationStatus = Literal["待审核", "已通过", "已拒绝"]


class VenueApplicationCreate(BaseModel):
    name: str
    type: VenueApplicationType
    city: str
    address: str
    applicant: str | None = None  # 服务端默认取当前用户昵称，客户端不用传
    phone: str
    price: float | None = None
    intro: str | None = None
    date: str | None = None  # 服务端默认当天，客户端不用传
    status: VenueApplicationStatus = "待审核"
    user_id: str | None = None  # 服务端从当前登录用户填充，客户端不用传


class VenueApplicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    type: str
    city: str
    address: str
    applicant: str | None = None
    phone: str
    price: float | None = None
    intro: str | None = None
    date: str
    status: str
    user_id: str | None = None
    reviewed_at: datetime | None = None
    reviewed_by: str | None = None
    created_at: datetime
    updated_at: datetime
