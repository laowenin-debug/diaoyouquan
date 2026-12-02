"""动态聚合：帖子、评论、点赞。

注意：Post 没有 liked 列——liked 是“当前查看者是否点过赞”，由接口层
查 post_likes 表后在 PostOut.liked 里返回。
"""

from sqlalchemy import JSON, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Post(Base):
    __tablename__ = "posts"

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)  # 作者昵称冗余
    avatar_color: Mapped[str] = mapped_column(String(16), nullable=False)
    emoji: Mapped[str] = mapped_column(String(16), nullable=False)
    time: Mapped[str] = mapped_column(String(32), nullable=False)  # 如 '刚刚'
    # 审核状态：'approved' / 'pending'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="approved")
    # 可见性：'public'（公开，默认）/ 'friends'（好友可见）/ 'private'（仅自己可见）
    visibility: Mapped[str] = mapped_column(String(16), nullable=False, default="public")
    text: Mapped[str] = mapped_column(Text, nullable=False)
    # 动态实拍图 URL 列表（v2.3 新增，可空；线上表走 migrations/v2.3_add_image_fields.sql 加列），
    # 相对路径如 /uploads/<uuid>.jpg；文件只存在容器本地，重新部署后会丢，正式用 COS 以后再换。
    images: Mapped[list | None] = mapped_column(JSON, nullable=True)
    venue: Mapped[str | None] = mapped_column(String(64), nullable=True)
    fish: Mapped[str | None] = mapped_column(String(64), nullable=True)
    weight: Mapped[str | None] = mapped_column(String(64), nullable=True)
    likes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class Comment(Base):
    __tablename__ = "comments"

    post_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("posts.id"), nullable=False
    )
    user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)


class PostLike(Base):
    __tablename__ = "post_likes"
    __table_args__ = (
        UniqueConstraint("post_id", "user_id", name="uq_post_likes_post_user"),
    )

    post_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("posts.id"), nullable=False
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False
    )
