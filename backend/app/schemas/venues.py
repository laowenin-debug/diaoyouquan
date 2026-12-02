"""钓场 schemas：Venue / Pond / VenueSpot 各配 Create / Update / Out。"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

SpotStatus = Literal["空闲", "已预约", "使用中", "维修中"]


class VenueCreate(BaseModel):
    merchant_id: str | None = None
    owner_id: str | None = None
    name: str
    city: str
    type: str
    address: str
    distance: str | None = None
    price: float
    rating: float = 0
    spot_count: int = 0
    phone: str | None = None
    emoji: str | None = None
    color: str | None = None
    intro: str | None = None
    # 环境图 URL 列表（v2.3）：相对路径如 /uploads/<uuid>.jpg
    images: list[str] | None = None


class VenueUpdate(BaseModel):
    merchant_id: str | None = None
    owner_id: str | None = None
    name: str | None = None
    city: str | None = None
    type: str | None = None
    address: str | None = None
    distance: str | None = None
    price: float | None = None
    rating: float | None = None
    spot_count: int | None = None
    phone: str | None = None
    emoji: str | None = None
    color: str | None = None
    intro: str | None = None
    images: list[str] | None = None


class VenueOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    merchant_id: str | None = None
    owner_id: str | None = None
    name: str
    city: str
    type: str
    address: str
    distance: str | None = None
    price: float
    rating: float
    spot_count: int
    phone: str | None = None
    emoji: str | None = None
    color: str | None = None
    intro: str | None = None
    # 经纬度（gcj02）：v2.2 新增，可空
    latitude: float | None = None
    longitude: float | None = None
    # 环境图 URL 列表（v2.3 新增，可空）
    images: list[str] | None = None
    created_at: datetime
    updated_at: datetime


class PondCreate(BaseModel):
    venue_id: str | None = None  # 服务端从路径填充，客户端不用传
    name: str
    type: str
    price: float


class PondUpdate(BaseModel):
    venue_id: str | None = None
    name: str | None = None
    type: str | None = None
    price: float | None = None


class PondOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    venue_id: str
    name: str
    type: str
    price: float
    created_at: datetime
    updated_at: datetime


class VenueSpotCreate(BaseModel):
    pond_id: str
    no: str
    status: SpotStatus = "空闲"
    price: float


class VenueSpotUpdate(BaseModel):
    pond_id: str | None = None
    no: str | None = None
    status: SpotStatus | None = None
    price: float | None = None


class VenueSpotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    pond_id: str
    no: str
    status: str
    price: float
    created_at: datetime
    updated_at: datetime
