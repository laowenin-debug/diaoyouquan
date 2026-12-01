"""用户 schemas：User / Friendship 各配 Create / Update / Out。"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

UserRole = Literal["admin", "venueOwner", "user"]


class UserCreate(BaseModel):
    openid: str | None = None
    nickname: str
    avatar_color: str = "#0F5F5C"
    emoji: str = "🎣"
    phone: str | None = None
    city: str = "厦门"
    level: str = "Lv.1"
    role: UserRole = "user"
    is_venue_owner: bool = False
    motto: str | None = None
    join_date: str | None = None
    muted: bool = False
    banned: bool = False
    post_count: int = 0
    password_hash: str | None = None


class UserUpdate(BaseModel):
    openid: str | None = None
    nickname: str | None = None
    avatar_color: str | None = None
    emoji: str | None = None
    phone: str | None = None
    city: str | None = None
    level: str | None = None
    role: UserRole | None = None
    is_venue_owner: bool | None = None
    motto: str | None = None
    join_date: str | None = None
    muted: bool | None = None
    banned: bool | None = None
    post_count: int | None = None
    password_hash: str | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    openid: str | None = None
    nickname: str
    avatar_color: str
    emoji: str
    phone: str | None = None
    city: str
    level: str
    role: str
    is_venue_owner: bool
    motto: str | None = None
    join_date: str | None = None
    muted: bool
    banned: bool
    post_count: int
    created_at: datetime
    updated_at: datetime


class FriendshipCreate(BaseModel):
    user_id: str
    friend_id: str
    status: str = "accepted"


class FriendshipUpdate(BaseModel):
    user_id: str | None = None
    friend_id: str | None = None
    status: str | None = None


class FriendshipOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    friend_id: str
    status: str
    created_at: datetime
    updated_at: datetime
