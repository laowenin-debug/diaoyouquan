"""野钓 schemas：WildSpot / FishReport 各配 Create / Update / Out。

WildSpotOut.exact_location 允许为 None——接口层按可见性置空后再返回。
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

Visibility = Literal["public", "friends", "private"]


class WildSpotCreate(BaseModel):
    user_id: str | None = None  # 服务端从当前登录用户填充，客户端不用传
    name: str
    water_type: str
    city: str
    area: str
    exact_location: str | None = None
    latitude: float | None = None  # 大致区域中心（gcj02），地图用
    longitude: float | None = None
    visibility: Visibility = "public"
    exact_visible: bool = False
    is_banned: bool = False
    is_private: bool = False
    likes: int = 0
    visits: int = 0
    # 钓位实拍图 URL 列表（v2.3）：相对路径如 /uploads/<uuid>.jpg
    images: list[str] | None = None


class WildSpotUpdate(BaseModel):
    user_id: str | None = None
    name: str | None = None
    water_type: str | None = None
    city: str | None = None
    area: str | None = None
    exact_location: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    visibility: Visibility | None = None
    exact_visible: bool | None = None
    is_banned: bool | None = None
    is_private: bool | None = None
    likes: int | None = None
    visits: int | None = None
    images: list[str] | None = None


class WildSpotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    name: str
    water_type: str
    city: str
    area: str
    exact_location: str | None = None
    visibility: str
    exact_visible: bool
    is_banned: bool
    is_private: bool
    likes: int
    visits: int
    # 经纬度（gcj02）：v2.2 新增，可空
    latitude: float | None = None
    longitude: float | None = None
    # 钓位实拍图 URL 列表（v2.3 新增，可空）
    images: list[str] | None = None
    created_at: datetime
    updated_at: datetime


class FishReportCreate(BaseModel):
    spot_id: str | None = None  # 服务端从路径填充，客户端不用传
    user_id: str | None = None
    user_name: str | None = None  # 服务端从当前登录用户填充
    date: str
    fish: str
    weight: str
    bait: str | None = None
    depth: str | None = None
    method: str | None = None


class FishReportUpdate(BaseModel):
    spot_id: str | None = None
    user_id: str | None = None
    user_name: str | None = None
    date: str | None = None
    fish: str | None = None
    weight: str | None = None
    bait: str | None = None
    depth: str | None = None
    method: str | None = None


class FishReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    spot_id: str
    user_id: str | None = None
    user_name: str
    date: str
    fish: str
    weight: str
    bait: str | None = None
    depth: str | None = None
    method: str | None = None
    created_at: datetime
    updated_at: datetime
