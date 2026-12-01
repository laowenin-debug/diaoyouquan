"""用户聚合：用户、好友关系。

id / created_at / updated_at 由 app.core.database.Base 统一提供。
枚举用普通 String 列，校验在 Pydantic 层（见 app/schemas/users.py）。
"""

from sqlalchemy import Boolean, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    openid: Mapped[str | None] = mapped_column(String(64), nullable=True, unique=True)
    nickname: Mapped[str] = mapped_column(String(64), nullable=False)
    avatar_color: Mapped[str] = mapped_column(
        String(16), nullable=False, default="#0F5F5C"
    )
    emoji: Mapped[str] = mapped_column(String(16), nullable=False, default="🎣")
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    city: Mapped[str] = mapped_column(String(32), nullable=False, default="厦门")
    level: Mapped[str] = mapped_column(String(16), nullable=False, default="Lv.1")
    # 角色：'admin' / 'venueOwner' / 'user'
    role: Mapped[str] = mapped_column(String(16), nullable=False, default="user")
    is_venue_owner: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    motto: Mapped[str | None] = mapped_column(String(255), nullable=True)
    join_date: Mapped[str | None] = mapped_column(String(16), nullable=True)  # 'YYYY-MM-DD'
    muted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    banned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    post_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)


class Friendship(Base):
    __tablename__ = "friendships"
    __table_args__ = (
        UniqueConstraint("user_id", "friend_id", name="uq_friendships_user_friend"),
    )

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False
    )
    friend_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False
    )
    # 好友状态，默认 'accepted'（单向存一条即可，双向查询时 user_id/friend_id 互换查）
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="accepted")
