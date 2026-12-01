"""钓友圈 API v1 —— platform：平台管理后台（全部 require_role('admin')）。"""

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user, require_role
from app.models import (
    Appeal,
    AuditLog,
    Club,
    ClubApplication,
    Merchant,
    MerchantApplication,
    User,
)
from app.schemas import (
    AppealOut,
    AuditLogOut,
    ClubApplicationOut,
    MerchantApplicationOut,
    UserOut,
)
from app.services.competitions import handle_appeal

router = APIRouter(prefix="/platform", tags=["platform"])


class AdminUserPatch(BaseModel):
    """平台管理员改用户：角色 / 禁言 / 拉黑。"""

    role: str | None = None
    muted: bool | None = None
    banned: bool | None = None


class AppealHandleIn(BaseModel):
    resolution: str
    score_adjustment: dict | None = None


def _get_merchant_application_or_404(db: Session, app_id: str) -> MerchantApplication:
    application = (
        db.query(MerchantApplication).filter(MerchantApplication.id == app_id).first()
    )
    if application is None:
        raise HTTPException(status_code=404, detail="商户入驻申请不存在")
    return application


def _get_club_application_or_404(db: Session, app_id: str) -> ClubApplication:
    application = (
        db.query(ClubApplication).filter(ClubApplication.id == app_id).first()
    )
    if application is None:
        raise HTTPException(status_code=404, detail="俱乐部入驻申请不存在")
    return application


@router.get("/merchant-applications", response_model=list[MerchantApplicationOut])
def list_merchant_applications(
    status: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    q = db.query(MerchantApplication)
    if status:
        q = q.filter(MerchantApplication.status == status)
    return q.offset(skip).limit(limit).all()


@router.post(
    "/merchant-applications/{app_id}/approve", response_model=MerchantApplicationOut
)
def approve_merchant_application(
    app_id: str,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    """商户入驻通过：置'已通过'；如申请人还没有商户则为其建一个 Merchant
    （name 取申请的钓场名）。"""
    application = _get_merchant_application_or_404(db, app_id)
    application.status = "已通过"
    existing = (
        db.query(Merchant)
        .filter(Merchant.owner_id == application.applicant_user_id)
        .first()
    )
    if existing is None:
        venue_name = (
            getattr(application, "venue_name", None)
            or getattr(application, "name", None)
            or "未命名钓场"
        )
        merchant = Merchant(
            owner_id=application.applicant_user_id,
            name=venue_name,
            status="active",
        )
        for field in ("city", "address", "phone"):
            value = getattr(application, field, None)
            if value is not None and hasattr(merchant, field):
                setattr(merchant, field, value)
        db.add(merchant)
    db.commit()
    db.refresh(application)
    return application


@router.post(
    "/merchant-applications/{app_id}/reject", response_model=MerchantApplicationOut
)
def reject_merchant_application(
    app_id: str,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    application = _get_merchant_application_or_404(db, app_id)
    application.status = "已拒绝"
    db.commit()
    db.refresh(application)
    return application


@router.get("/club-applications", response_model=list[ClubApplicationOut])
def list_club_applications(
    status: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    q = db.query(ClubApplication)
    if status:
        q = q.filter(ClubApplication.status == status)
    return q.offset(skip).limit(limit).all()


@router.post("/club-applications/{app_id}/approve", response_model=ClubApplicationOut)
def approve_club_application(
    app_id: str,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    """俱乐部入驻通过：置'已通过'并建 Club。"""
    application = _get_club_application_or_404(db, app_id)
    application.status = "已通过"
    club = Club(
        name=getattr(application, "name", None) or "未命名俱乐部",
        leader_id=application.applicant_user_id,
        city=getattr(application, "city", None),
        status="已通过",
    )
    db.add(club)
    db.commit()
    db.refresh(application)
    return application


@router.post("/club-applications/{app_id}/reject", response_model=ClubApplicationOut)
def reject_club_application(
    app_id: str,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    application = _get_club_application_or_404(db, app_id)
    application.status = "已拒绝"
    db.commit()
    db.refresh(application)
    return application


@router.get("/appeals", response_model=list[AppealOut])
def list_all_appeals(
    status: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    """全部比赛申诉列表。"""
    q = db.query(Appeal)
    if status:
        q = q.filter(Appeal.status == status)
    return q.offset(skip).limit(limit).all()


@router.post("/appeals/{appeal_id}/handle", response_model=AppealOut)
def handle_appeal_endpoint(
    appeal_id: str,
    payload: AppealHandleIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _admin: User = Depends(require_role("admin")),
):
    """处理申诉：调 services.handle_appeal（置'已处理'并写 resolution；
    如有 score_adjustment 则追加一条'申诉复核' Score）。"""
    appeal = db.query(Appeal).filter(Appeal.id == appeal_id).first()
    if appeal is None:
        raise HTTPException(status_code=404, detail="申诉不存在")
    handle_appeal(
        db, appeal, payload.resolution, current_user.id, payload.score_adjustment
    )
    db.refresh(appeal)
    return appeal


@router.get("/users", response_model=list[UserOut])
def list_users(
    role: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    q = db.query(User)
    if role:
        q = q.filter(User.role == role)
    return q.offset(skip).limit(limit).all()


@router.patch("/users/{user_id}", response_model=UserOut)
def admin_update_user(
    user_id: str,
    payload: AdminUserPatch,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    """平台改用户 role / muted / banned。"""
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="用户不存在")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user


@router.get("/audit-logs", response_model=list[AuditLogOut])
def list_audit_logs(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    return db.query(AuditLog).offset(skip).limit(limit).all()
