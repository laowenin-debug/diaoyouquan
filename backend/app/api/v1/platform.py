"""钓友圈 API v1 —— platform：平台管理后台（除 GET /settings 公开读标题外，全部 require_role('admin')）。"""

from datetime import datetime, timezone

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
    PlatformSetting,
    User,
    Venue,
    VenueApplication,
)
from app.models.settings import MAX_APP_NAME_LEN, get_app_name, set_app_name
from app.schemas import (
    AppealOut,
    AuditLogOut,
    ClubApplicationOut,
    MerchantApplicationOut,
    UserOut,
    VenueApplicationOut,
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


class SettingsUpdate(BaseModel):
    """平台改小程序内标题：app_name（1–20 字）。"""

    app_name: str


class SettingsOut(BaseModel):
    app_name: str


def _get_merchant_application_or_404(db: Session, app_id: str) -> MerchantApplication:
    application = (
        db.query(MerchantApplication).filter(MerchantApplication.id == app_id).first()
    )
    if application is None:
        raise HTTPException(status_code=404, detail="商户入驻申请不存在")
    return application


def _get_venue_application_or_404(db: Session, app_id: str) -> VenueApplication:
    application = (
        db.query(VenueApplication).filter(VenueApplication.id == app_id).first()
    )
    if application is None:
        raise HTTPException(status_code=404, detail="新钓场申请不存在")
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


@router.post(
    "/venue-applications/{app_id}/approve", response_model=VenueApplicationOut
)
def approve_venue_application(
    app_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    """新钓场通过：置'已通过'并按申请内容建一条 Venue，进钓场列表。

    硬性约束：只建 Venue。Venue.merchant_id / owner_id 均可空，这里置空——
    绝不改提交人 role，绝不创建 Merchant。提交人想成为塘主，仍走
    “申请成为塘主”（商户入驻申请）流程。重复审批返回 409，不会建出重复钓场。
    """
    application = _get_venue_application_or_404(db, app_id)
    if application.status != "待审核":
        raise HTTPException(status_code=409, detail="该申请已审核，请勿重复审批")
    application.status = "已通过"
    application.reviewed_at = datetime.now(timezone.utc).replace(tzinfo=None)
    application.reviewed_by = admin.id
    venue = Venue(
        merchant_id=None,
        owner_id=None,
        name=application.name,
        type=application.type,
        city=application.city,
        address=application.address,
        price=application.price if application.price is not None else 0,
        phone=application.phone,
        intro=application.intro,
        rating=0,
        spot_count=0,
        emoji="🏞️",
        color="#2E86C1",
    )
    db.add(venue)
    db.commit()
    db.refresh(application)
    return application


@router.post(
    "/venue-applications/{app_id}/reject", response_model=VenueApplicationOut
)
def reject_venue_application(
    app_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    """新钓场拒绝：置'已拒绝'。不建钓场、不建商户、不改提交人 role。"""
    application = _get_venue_application_or_404(db, app_id)
    if application.status != "待审核":
        raise HTTPException(status_code=409, detail="该申请已审核，请勿重复审批")
    application.status = "已拒绝"
    application.reviewed_at = datetime.now(timezone.utc).replace(tzinfo=None)
    application.reviewed_by = admin.id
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


@router.get("/settings", response_model=SettingsOut)
def get_platform_settings(db: Session = Depends(get_db)):
    """读平台设置（公开读，不用登录）：目前只有 app_name 小程序内标题。

    前端启动时读这个接口设置导航栏标题和首页标题；未配置时回默认“钓友圈”。
    注意：微信公众平台上的账号名只能在公众平台改，不在这里改。
    """
    return {"app_name": get_app_name(db)}


@router.put("/settings", response_model=SettingsOut)
def update_platform_settings(
    payload: SettingsUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    """改平台设置（仅管理员）：改小程序内标题 app_name。

    改完即时生效：前端下次启动读到新名字；已打开的小程序在切到首页时同步。
    改名不需要重新发布小程序。app.json 里的 navigationBarTitleText 仍是默认值。
    """
    name = (payload.app_name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="小程序名称不能为空")
    if len(name) > MAX_APP_NAME_LEN:
        raise HTTPException(status_code=400, detail=f"小程序名称最多 {MAX_APP_NAME_LEN} 个字")
    return {"app_name": set_app_name(db, name)}
