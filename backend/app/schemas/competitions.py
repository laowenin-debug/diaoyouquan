"""赛事 schemas：Competition / CompetitionGroup / CompetitionEntry / Score /
Appeal 各配 Create / Update / Out。

CompetitionOut 保持扁平，只含自身字段；groups / entries / scores / ranking
由接口层组装（返回 dict 或在 router 里拼），不在 schema 里嵌套。
"""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict

CompetitionStatus = Literal["报名中", "进行中", "已结束"]
Organizer = Literal["venue", "club", "platform"]
AppealStatus = Literal["待处理", "已处理"]


class CompetitionCreate(BaseModel):
    name: str
    type: str
    venue_id: str | None = None
    venue_name: str | None = None  # 服务端从钓场填充
    pond_id: str | None = None
    pond_name: str | None = None
    date: str
    weekday: str | None = None
    time: str | None = None
    fee: float = 0
    rule: str | None = None
    status: CompetitionStatus = "报名中"
    prize: str | None = None
    capacity: int = 0
    registered: int = 0
    desc: str | None = None
    organizer: Organizer = "venue"
    organizer_id: str | None = None
    season: str | None = None
    level: str | None = None
    scores_locked: bool = False
    rules_json: dict[str, Any] | list[Any] | None = None
    schedule_json: dict[str, Any] | list[Any] | None = None
    prizes_json: dict[str, Any] | list[Any] | None = None


class CompetitionUpdate(BaseModel):
    name: str | None = None
    type: str | None = None
    venue_id: str | None = None
    venue_name: str | None = None
    pond_id: str | None = None
    pond_name: str | None = None
    date: str | None = None
    weekday: str | None = None
    time: str | None = None
    fee: float | None = None
    rule: str | None = None
    status: CompetitionStatus | None = None
    prize: str | None = None
    capacity: int | None = None
    registered: int | None = None
    desc: str | None = None
    organizer: Organizer | None = None
    organizer_id: str | None = None
    season: str | None = None
    level: str | None = None
    scores_locked: bool | None = None
    rules_json: dict[str, Any] | list[Any] | None = None
    schedule_json: dict[str, Any] | list[Any] | None = None
    prizes_json: dict[str, Any] | list[Any] | None = None


class CompetitionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    type: str
    venue_id: str | None = None
    venue_name: str
    pond_id: str | None = None
    pond_name: str | None = None
    date: str
    weekday: str | None = None
    time: str | None = None
    fee: float
    rule: str | None = None
    status: str
    prize: str | None = None
    capacity: int
    registered: int
    desc: str | None = None
    organizer: str
    organizer_id: str | None = None
    season: str | None = None
    level: str | None = None
    scores_locked: bool
    rules_json: dict[str, Any] | list[Any] | None = None
    schedule_json: dict[str, Any] | list[Any] | None = None
    prizes_json: dict[str, Any] | list[Any] | None = None
    created_at: datetime
    updated_at: datetime


class CompetitionGroupCreate(BaseModel):
    competition_id: str
    name: str


class CompetitionGroupUpdate(BaseModel):
    competition_id: str | None = None
    name: str | None = None


class CompetitionGroupOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    competition_id: str
    name: str
    created_at: datetime
    updated_at: datetime


class CompetitionEntryCreate(BaseModel):
    competition_id: str
    user_id: str | None = None
    name: str
    phone: str | None = None
    no: str | None = None
    group_id: str | None = None
    group_name: str | None = None
    checked_in: bool = False


class CompetitionEntryUpdate(BaseModel):
    competition_id: str | None = None
    user_id: str | None = None
    name: str | None = None
    phone: str | None = None
    no: str | None = None
    group_id: str | None = None
    group_name: str | None = None
    checked_in: bool | None = None


class CompetitionEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    competition_id: str
    user_id: str | None = None
    name: str
    phone: str | None = None
    no: str | None = None
    group_id: str | None = None
    group_name: str | None = None
    checked_in: bool
    created_at: datetime
    updated_at: datetime


class ScoreCreate(BaseModel):
    competition_id: str
    entry_id: str
    weight: float = 0
    count: int = 0
    max_single: float = 0
    photo: str | None = None
    recorded_by: str | None = None
    note: str | None = None


class ScoreUpdate(BaseModel):
    competition_id: str | None = None
    entry_id: str | None = None
    weight: float | None = None
    count: int | None = None
    max_single: float | None = None
    photo: str | None = None
    recorded_by: str | None = None
    note: str | None = None


class ScoreOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    competition_id: str
    entry_id: str
    weight: float
    count: int
    max_single: float
    photo: str | None = None
    recorded_by: str | None = None
    note: str | None = None
    created_at: datetime
    updated_at: datetime


class AppealCreate(BaseModel):
    competition_id: str
    entry_id: str
    reason: str
    status: AppealStatus = "待处理"
    resolution: str | None = None
    reviewed_by: str | None = None


class AppealUpdate(BaseModel):
    competition_id: str | None = None
    entry_id: str | None = None
    reason: str | None = None
    status: AppealStatus | None = None
    resolution: str | None = None
    reviewed_by: str | None = None


class AppealOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    competition_id: str
    entry_id: str
    reason: str
    status: str
    resolution: str | None = None
    reviewed_by: str | None = None
    created_at: datetime
    updated_at: datetime
