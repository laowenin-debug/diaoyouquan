"""俱乐部 schemas：Club / ClubApplication / ClubMember 各配 Create / Update / Out。"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

ReviewStatus = Literal["待审核", "已通过", "已拒绝"]
ClubMemberStatus = Literal["pending", "active"]


class ClubCreate(BaseModel):
    name: str
    city: str
    leader: str
    leader_id: str | None = None
    member_count: int = 0
    status: ReviewStatus = "待审核"
    intro: str | None = None


class ClubUpdate(BaseModel):
    name: str | None = None
    city: str | None = None
    leader: str | None = None
    leader_id: str | None = None
    member_count: int | None = None
    status: ReviewStatus | None = None
    intro: str | None = None


class ClubOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    city: str
    leader: str
    leader_id: str | None = None
    member_count: int
    status: str
    intro: str | None = None
    created_at: datetime
    updated_at: datetime


class ClubApplicationCreate(BaseModel):
    club_id: str | None = None
    name: str
    city: str
    leader: str
    leader_id: str | None = None
    intro: str | None = None
    status: ReviewStatus = "待审核"


class ClubApplicationUpdate(BaseModel):
    club_id: str | None = None
    name: str | None = None
    city: str | None = None
    leader: str | None = None
    leader_id: str | None = None
    intro: str | None = None
    status: ReviewStatus | None = None


class ClubApplicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    club_id: str | None = None
    name: str
    city: str
    leader: str
    leader_id: str | None = None
    intro: str | None = None
    status: str
    created_at: datetime
    updated_at: datetime


class ClubMemberCreate(BaseModel):
    club_id: str
    user_id: str
    role: str = "会员"
    status: ClubMemberStatus = "active"


class ClubMemberUpdate(BaseModel):
    club_id: str | None = None
    user_id: str | None = None
    role: str | None = None
    status: ClubMemberStatus | None = None


class ClubMemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    club_id: str
    user_id: str
    role: str
    status: str
    created_at: datetime
    updated_at: datetime
