"""钓友圈 API v1 —— posts：动态流 / 评论 / 点赞。

动态流：status='approved' 且 can_view 通过的可见；自己的全部可见；
PostOut.liked 按当前用户是否点赞计算。
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.models import Comment, Post, PostLike, User
from app.schemas import CommentCreate, CommentOut, PostCreate, PostOut, PostUpdate
from app.services.visibility import can_view, get_friend_ids

router = APIRouter(prefix="/posts", tags=["posts"])


def _check_writable(user: User) -> None:
    if user.banned:
        raise HTTPException(status_code=403, detail="账号已被拉黑，无法进行写操作")


def _get_post_or_404(db: Session, post_id: str) -> Post:
    post = db.query(Post).filter(Post.id == post_id).first()
    if post is None:
        raise HTTPException(status_code=404, detail="动态不存在")
    return post


def _check_can_view(post: Post, viewer: User, friend_ids: set) -> None:
    if viewer.role == "admin" or post.user_id == viewer.id:
        return
    if post.status != "approved" or not can_view(
        post.visibility, post.user_id, viewer.id, friend_ids
    ):
        raise HTTPException(status_code=403, detail="无权查看该动态")


def _post_out(db: Session, post: Post, viewer_id: str) -> PostOut:
    out = PostOut.model_validate(post, from_attributes=True)
    liked = (
        db.query(PostLike)
        .filter(PostLike.post_id == post.id, PostLike.user_id == viewer_id)
        .first()
        is not None
    )
    out.liked = liked
    return out


@router.get("/", response_model=list[PostOut])
def list_posts(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    friend_ids = get_friend_ids(db, current_user.id)
    posts = db.query(Post).order_by(Post.created_at.desc()).all()
    visible = []
    for post in posts:
        if post.user_id == current_user.id or current_user.role == "admin":
            visible.append(post)
        elif post.status == "approved" and can_view(
            post.visibility, post.user_id, current_user.id, friend_ids
        ):
            visible.append(post)
    page = visible[skip : skip + limit]
    return [_post_out(db, post, current_user.id) for post in page]


@router.get("/{post_id}", response_model=PostOut)
def get_post(
    post_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    post = _get_post_or_404(db, post_id)
    friend_ids = get_friend_ids(db, current_user.id)
    _check_can_view(post, current_user, friend_ids)
    return _post_out(db, post, current_user.id)


@router.post("/", response_model=PostOut, status_code=201)
def create_post(
    payload: PostCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """登录用户发动态（visibility 默认 public；新动态默认待审核）。"""
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data.setdefault("user_id", current_user.id)
    data.setdefault("visibility", "public")
    data.setdefault("status", "pending")
    # 作者身份信息默认取当前用户，客户端不用传
    data.setdefault("name", current_user.nickname)
    data.setdefault("avatar_color", current_user.avatar_color or "#0F5F5C")
    data.setdefault("emoji", current_user.emoji or "🎣")
    data.setdefault("time", "刚刚")
    post = Post(**data)
    db.add(post)
    db.commit()
    db.refresh(post)
    return _post_out(db, post, current_user.id)


@router.patch("/{post_id}", response_model=PostOut)
def update_post(
    post_id: str,
    payload: PostUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """仅动态主人可改；平台管理员可改任意动态。"""
    _check_writable(current_user)
    post = _get_post_or_404(db, post_id)
    if post.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="只能修改自己的动态")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(post, field, value)
    db.commit()
    db.refresh(post)
    return _post_out(db, post, current_user.id)


@router.delete("/{post_id}")
def delete_post(
    post_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """动态主人或平台管理员可删（连同评论、点赞一并删除）。"""
    _check_writable(current_user)
    post = _get_post_or_404(db, post_id)
    if post.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="只能删除自己的动态")
    db.query(Comment).filter(Comment.post_id == post.id).delete(
        synchronize_session=False
    )
    db.query(PostLike).filter(PostLike.post_id == post.id).delete(
        synchronize_session=False
    )
    db.delete(post)
    db.commit()
    return {"deleted": True, "post_id": post_id}


@router.post("/{post_id}/comments", response_model=CommentOut, status_code=201)
def create_comment(
    post_id: str,
    payload: CommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _check_writable(current_user)
    post = _get_post_or_404(db, post_id)
    friend_ids = get_friend_ids(db, current_user.id)
    _check_can_view(post, current_user, friend_ids)
    data = payload.model_dump(exclude_unset=True)
    data.setdefault("post_id", post.id)
    data.setdefault("user_id", current_user.id)
    data.setdefault("name", current_user.nickname)
    comment = Comment(**data)
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment


@router.get("/{post_id}/comments", response_model=list[CommentOut])
def list_comments(
    post_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    post = _get_post_or_404(db, post_id)
    friend_ids = get_friend_ids(db, current_user.id)
    _check_can_view(post, current_user, friend_ids)
    return (
        db.query(Comment)
        .filter(Comment.post_id == post.id)
        .order_by(Comment.created_at.asc())
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.post("/{post_id}/like", response_model=PostOut)
def like_post(
    post_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """点赞（幂等：已赞返回当前状态，不重复计数）。"""
    _check_writable(current_user)
    post = _get_post_or_404(db, post_id)
    friend_ids = get_friend_ids(db, current_user.id)
    _check_can_view(post, current_user, friend_ids)
    existing = (
        db.query(PostLike)
        .filter(PostLike.post_id == post.id, PostLike.user_id == current_user.id)
        .first()
    )
    if existing is None:
        db.add(PostLike(post_id=post.id, user_id=current_user.id))
        post.likes = (post.likes or 0) + 1
        db.commit()
        db.refresh(post)
    return _post_out(db, post, current_user.id)


@router.delete("/{post_id}/like", response_model=PostOut)
def unlike_post(
    post_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """取消赞（likes -1，不低于 0）。"""
    _check_writable(current_user)
    post = _get_post_or_404(db, post_id)
    existing = (
        db.query(PostLike)
        .filter(PostLike.post_id == post.id, PostLike.user_id == current_user.id)
        .first()
    )
    if existing is not None:
        db.delete(existing)
        post.likes = max(0, (post.likes or 0) - 1)
        db.commit()
        db.refresh(post)
    return _post_out(db, post, current_user.id)
