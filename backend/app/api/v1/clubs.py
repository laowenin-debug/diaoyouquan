"""钓友圈 API v1 —— clubs：俱乐部 / 入驻申请 / 成员管理。

详情接口（GET /{club_id}）用 ClubOut + members 拼装成 dict 返回，
等 schemas 同事补 ClubDetailOut 后再改 response_model。
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.models import Club, ClubApplication, ClubMember, User
from app.schemas import (
    ClubApplicationCreate,
    ClubApplicationOut,
    ClubMemberOut,
    ClubOut,
)

router = APIRouter(prefix="/clubs", tags=["clubs"])


class MemberPatchIn(BaseModel):
    status: str | None = None
    role: str | None = None


def _check_writable(user: User) -> None:
    if user.banned:
        raise HTTPException(status_code=403, detail="账号已被拉黑，无法进行写操作")


def _get_club_or_404(db: Session, club_id: str) -> Club:
    club = db.query(Club).filter(Club.id == club_id).first()
    if club is None:
        raise HTTPException(status_code=404, detail="俱乐部不存在")
    return club


@router.get("/", response_model=list[ClubOut])
def list_clubs(
    status: str | None = "已通过",
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """俱乐部列表：status 过滤，默认只返回'已通过'。"""
    q = db.query(Club)
    if status:
        q = q.filter(Club.status == status)
    return q.offset(skip).limit(limit).all()


@router.get("/{club_id}")
def get_club(club_id: str, db: Session = Depends(get_db)):
    """俱乐部详情：带成员一并返回。"""
    club = _get_club_or_404(db, club_id)
    result = ClubOut.model_validate(club, from_attributes=True).model_dump()
    members = db.query(ClubMember).filter(ClubMember.club_id == club.id).all()
    result["members"] = [
        ClubMemberOut.model_validate(m, from_attributes=True).model_dump()
        for m in members
    ]
    return result


@router.post("/applications", response_model=ClubApplicationOut, status_code=201)
def apply_club(
    payload: ClubApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """申请入驻俱乐部：建 ClubApplication，status 待审核。"""
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data.setdefault("leader_id", current_user.id)
    data.setdefault("leader", current_user.nickname)
    data.setdefault("status", "待审核")
    application = ClubApplication(**data)
    db.add(application)
    db.commit()
    db.refresh(application)
    return application


@router.get("/{club_id}/members", response_model=list[ClubMemberOut])
def list_members(
    club_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    club = _get_club_or_404(db, club_id)
    return (
        db.query(ClubMember)
        .filter(ClubMember.club_id == club.id)
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.post("/{club_id}/join", response_model=ClubMemberOut, status_code=201)
def join_club(
    club_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """申请加入俱乐部：建 ClubMember，status='pending'。"""
    _check_writable(current_user)
    club = _get_club_or_404(db, club_id)
    existing = (
        db.query(ClubMember)
        .filter(ClubMember.club_id == club.id, ClubMember.user_id == current_user.id)
        .first()
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="已加入或申请处理中")
    member = ClubMember(
        club_id=club.id, user_id=current_user.id, role="会员", status="pending"
    )
    db.add(member)
    db.commit()
    db.refresh(member)
    return member


@router.patch("/{club_id}/members/{member_id}", response_model=ClubMemberOut)
def update_member(
    club_id: str,
    member_id: str,
    payload: MemberPatchIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """会长或平台：通过申请 / 改成员角色（{status, role}）。"""
    _check_writable(current_user)
    club = _get_club_or_404(db, club_id)
    if club.leader_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="仅会长或平台可管理成员")
    member = (
        db.query(ClubMember)
        .filter(ClubMember.id == member_id, ClubMember.club_id == club.id)
        .first()
    )
    if member is None:
        raise HTTPException(status_code=404, detail="成员不存在")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(member, field, value)
    db.commit()
    db.refresh(member)
    return member
