"""钓友圈 API v1 —— venue_applications：新钓场申请的提交与平台查看。

提交：任意登录用户（POST /venue-applications/，user_id=当前用户）。
列表 / 详情：仅管理员（平台 venue-apps 页用）。
审批（通过 / 拒绝）：在 app/api/v1/platform.py 里，与商户/俱乐部审批放一起。
"""

import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user, require_role
from app.models import User, VenueApplication
from app.schemas import VenueApplicationCreate, VenueApplicationOut

router = APIRouter(prefix="/venue-applications", tags=["venue-applications"])


def _check_writable(user: User) -> None:
    if user.banned:
        raise HTTPException(status_code=403, detail="账号已被拉黑，无法进行写操作")


@router.post("/", response_model=VenueApplicationOut, status_code=201)
def submit_venue_application(
    payload: VenueApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """提交新钓场申请（user_id=当前用户，status 待审核）。

    只建申请记录：不建钓场（等平台通过）、不建商户、不改提交人 role。
    """
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data.setdefault("user_id", current_user.id)
    data.setdefault("applicant", current_user.nickname)
    data.setdefault("status", "待审核")
    data.setdefault("date", datetime.date.today().isoformat())
    application = VenueApplication(**data)
    db.add(application)
    db.commit()
    db.refresh(application)
    return application


@router.get("/", response_model=list[VenueApplicationOut])
def list_venue_applications(
    status: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    """平台列表：仅管理员，可按 status 过滤。"""
    q = db.query(VenueApplication)
    if status:
        q = q.filter(VenueApplication.status == status)
    return q.order_by(VenueApplication.created_at.desc()).offset(skip).limit(limit).all()


@router.get("/{app_id}", response_model=VenueApplicationOut)
def get_venue_application(
    app_id: str,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    """平台详情：仅管理员。"""
    application = (
        db.query(VenueApplication).filter(VenueApplication.id == app_id).first()
    )
    if application is None:
        raise HTTPException(status_code=404, detail="新钓场申请不存在")
    return application
