"""俱乐部聚合：俱乐部、入会/建会申请、成员。"""

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Club(Base):
    __tablename__ = "clubs"

    name: Mapped[str] = mapped_column(String(64), nullable=False)
    city: Mapped[str] = mapped_column(String(32), nullable=False)
    leader: Mapped[str] = mapped_column(String(64), nullable=False)  # 会长姓名
    leader_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    member_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 审核状态：'待审核' / '已通过' / '已拒绝'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="待审核")
    intro: Mapped[str | None] = mapped_column(Text, nullable=True)


class ClubApplication(Base):
    """建会申请（小程序 club/apply 页提交，平台审核）。"""

    __tablename__ = "club_applications"

    club_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("clubs.id"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    city: Mapped[str] = mapped_column(String(32), nullable=False)
    leader: Mapped[str] = mapped_column(String(64), nullable=False)
    leader_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    intro: Mapped[str | None] = mapped_column(Text, nullable=True)
    # 审核状态：'待审核' / '已通过' / '已拒绝'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="待审核")


class ClubMember(Base):
    __tablename__ = "club_members"

    club_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("clubs.id"), nullable=False
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False
    )
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="会员")
    # 成员状态：'pending'（待审核）/ 'active'（正式成员）
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")
