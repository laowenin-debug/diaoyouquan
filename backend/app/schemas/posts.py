"""动态 schemas：Post / Comment / PostLike 各配 Create / Update / Out。

PostOut.liked 由接口层按当前用户计算（查 post_likes 表），不建库列。
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

PostStatus = Literal["approved", "pending"]
Visibility = Literal["public", "friends", "private"]


class PostCreate(BaseModel):
    user_id: str | None = None  # 服务端从当前登录用户填充，客户端不用传
    name: str | None = None  # 默认取当前用户昵称
    avatar_color: str | None = None  # 默认取当前用户头像色
    emoji: str | None = None  # 默认取当前用户 emoji
    time: str | None = None  # 默认“刚刚”
    status: PostStatus = "approved"
    visibility: Visibility = "public"
    text: str
    # 动态实拍图 URL 列表（v2.3）：相对路径如 /uploads/<uuid>.jpg
    images: list[str] | None = None
    venue: str | None = None
    fish: str | None = None
    weight: str | None = None
    likes: int = 0


class PostUpdate(BaseModel):
    user_id: str | None = None
    name: str | None = None
    avatar_color: str | None = None
    emoji: str | None = None
    time: str | None = None
    status: PostStatus | None = None
    visibility: Visibility | None = None
    text: str | None = None
    images: list[str] | None = None
    venue: str | None = None
    fish: str | None = None
    weight: str | None = None
    likes: int | None = None


class PostOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    name: str
    avatar_color: str
    emoji: str
    time: str
    status: str
    visibility: str
    text: str
    # 动态实拍图 URL 列表（v2.3 新增，可空）
    images: list[str] | None = None
    venue: str | None = None
    fish: str | None = None
    weight: str | None = None
    likes: int
    # 当前查看者是否点过赞（接口层计算，默认 False）
    liked: bool = False
    created_at: datetime
    updated_at: datetime


class CommentCreate(BaseModel):
    post_id: str | None = None  # 服务端从路径填充，客户端不用传
    user_id: str | None = None
    name: str | None = None  # 默认取当前用户昵称
    text: str


class CommentUpdate(BaseModel):
    post_id: str | None = None
    user_id: str | None = None
    name: str | None = None
    text: str | None = None


class CommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    post_id: str
    user_id: str | None = None
    name: str
    text: str
    created_at: datetime
    updated_at: datetime


class PostLikeCreate(BaseModel):
    post_id: str
    user_id: str


class PostLikeUpdate(BaseModel):
    post_id: str | None = None
    user_id: str | None = None


class PostLikeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    post_id: str
    user_id: str
    created_at: datetime
    updated_at: datetime
