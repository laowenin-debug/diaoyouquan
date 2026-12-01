"""赛事聚合：比赛、分组、报名、成绩、申诉。

成绩（Score）为追加式历史：同一 entry 可有多条记录，最新一条为当前成绩，
不要用 UPDATE 覆盖旧成绩。
"""

from sqlalchemy import Boolean, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Competition(Base):
    __tablename__ = "competitions"

    name: Mapped[str] = mapped_column(String(64), nullable=False)
    type: Mapped[str] = mapped_column(String(32), nullable=False)
    venue_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("venues.id"), nullable=True
    )
    venue_name: Mapped[str] = mapped_column(String(64), nullable=False)
    pond_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("ponds.id"), nullable=True
    )
    pond_name: Mapped[str | None] = mapped_column(String(64), nullable=True)
    date: Mapped[str] = mapped_column(String(16), nullable=False)  # 'YYYY-MM-DD'
    weekday: Mapped[str | None] = mapped_column(String(16), nullable=True)
    time: Mapped[str | None] = mapped_column(String(32), nullable=True)
    fee: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    rule: Mapped[str | None] = mapped_column(String(64), nullable=True)  # 如 '总重量' / '最大单尾' / '有效尾数'
    # 比赛状态：'报名中' / '进行中' / '已结束'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="报名中")
    prize: Mapped[str | None] = mapped_column(String(255), nullable=True)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    registered: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    desc: Mapped[str | None] = mapped_column(Text, nullable=True)
    # 主办方：'venue'（钓场）/ 'club'（俱乐部）/ 'platform'（平台）
    organizer: Mapped[str] = mapped_column(String(16), nullable=False, default="venue")
    organizer_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    season: Mapped[str | None] = mapped_column(String(32), nullable=True)  # 预留跨钓场
    level: Mapped[str | None] = mapped_column(String(32), nullable=True)  # 预留跨钓场
    scores_locked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    rules_json: Mapped[dict | list | None] = mapped_column(JSON, nullable=True)
    schedule_json: Mapped[dict | list | None] = mapped_column(JSON, nullable=True)
    prizes_json: Mapped[dict | list | None] = mapped_column(JSON, nullable=True)


class CompetitionGroup(Base):
    __tablename__ = "competition_groups"

    competition_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("competitions.id"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)


class CompetitionEntry(Base):
    __tablename__ = "competition_entries"

    competition_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("competitions.id"), nullable=False
    )
    user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    no: Mapped[str | None] = mapped_column(String(16), nullable=True)  # 参赛号
    group_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("competition_groups.id"), nullable=True
    )
    group_name: Mapped[str | None] = mapped_column(String(64), nullable=True)
    checked_in: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class Score(Base):
    """成绩记录（追加式历史，最新一条为当前成绩）。"""

    __tablename__ = "scores"

    competition_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("competitions.id"), nullable=False
    )
    entry_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("competition_entries.id"), nullable=False
    )
    weight: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_single: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    photo: Mapped[str | None] = mapped_column(String(255), nullable=True)
    recorded_by: Mapped[str | None] = mapped_column(String(64), nullable=True)
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)


class Appeal(Base):
    __tablename__ = "appeals"

    competition_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("competitions.id"), nullable=False
    )
    entry_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("competition_entries.id"), nullable=False
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    # 申诉状态：'待处理' / '已处理'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="待处理")
    resolution: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
