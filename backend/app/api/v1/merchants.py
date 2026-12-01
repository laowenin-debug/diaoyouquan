"""钓友圈 API v1 —— merchants：商户与入驻申请。"""

import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_merchant, get_current_user, require_role
from app.models import Merchant, MerchantApplication
from app.schemas import (
    MerchantApplicationCreate,
    MerchantApplicationOut,
    MerchantCreate,
    MerchantOut,
    MerchantUpdate,
)

router = APIRouter(prefix="/merchants", tags=["merchants"])


def _check_writable(user) -> None:
    if user.banned:
        raise HTTPException(status_code=403, detail="账号已被拉黑，无法进行写操作")


@router.post("/", response_model=MerchantOut, status_code=201)
def create_merchant(
    payload: MerchantCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _owner=Depends(require_role("venueOwner")),
):
    """钓场主为自己创建商户（owner_id=当前用户）。"""
    _check_writable(current_user)
    existing = (
        db.query(Merchant).filter(Merchant.owner_id == current_user.id).first()
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="该用户已有商户")
    data = payload.model_dump(exclude_unset=True)
    data.setdefault("owner_id", current_user.id)
    data.setdefault("status", "active")
    merchant = Merchant(**data)
    db.add(merchant)
    db.commit()
    db.refresh(merchant)
    return merchant


@router.get("/me", response_model=MerchantOut)
def get_my_merchant(merchant: Merchant = Depends(get_current_merchant)):
    return merchant


@router.patch("/me", response_model=MerchantOut)
def update_my_merchant(
    payload: MerchantUpdate,
    db: Session = Depends(get_db),
    merchant: Merchant = Depends(get_current_merchant),
    current_user=Depends(get_current_user),
):
    _check_writable(current_user)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(merchant, field, value)
    db.commit()
    db.refresh(merchant)
    return merchant


@router.get("/", response_model=list[MerchantOut])
def list_merchants(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """公开列表：只返回 status='active' 的商户。"""
    return (
        db.query(Merchant)
        .filter(Merchant.status == "active")
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.post("/applications", response_model=MerchantApplicationOut, status_code=201)
def submit_application(
    payload: MerchantApplicationCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """提交入驻申请（applicant_user_id=当前用户，status 待审核）。"""
    _check_writable(current_user)
    data = payload.model_dump(exclude_unset=True)
    data.setdefault("applicant_user_id", current_user.id)
    data.setdefault("status", "待审核")
    data.setdefault("date", datetime.date.today().isoformat())
    application = MerchantApplication(**data)
    db.add(application)
    db.commit()
    db.refresh(application)
    return application


@router.get("/applications/me", response_model=list[MerchantApplicationOut])
def list_my_applications(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return (
        db.query(MerchantApplication)
        .filter(MerchantApplication.applicant_user_id == current_user.id)
        .offset(skip)
        .limit(limit)
        .all()
    )
