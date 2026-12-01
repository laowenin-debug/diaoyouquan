"""钓友圈 API v1 —— auth：微信登录 / 开发登录 / 当前用户。

红线：WECHAT_APPID / WECHAT_SECRET 未配置时微信登录返回 503，不编造 openid。
JWT 签发走 app.core.security.create_access_token（core 同事提供）。
"""

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.permissions import get_current_user
from app.core.security import create_access_token
from app.models import User
from app.schemas import UserOut

router = APIRouter(prefix="/auth", tags=["auth"])

WECHAT_CODE2SESSION_URL = "https://api.weixin.qq.com/sns/jscode2session"


class WechatLoginIn(BaseModel):
    code: str


class DevLoginIn(BaseModel):
    nickname: str


def _token_response(user: User) -> dict:
    token = create_access_token(data={"sub": str(user.id)})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": UserOut.model_validate(user, from_attributes=True).model_dump(),
    }


@router.post("/wechat-login")
def wechat_login(payload: WechatLoginIn, db: Session = Depends(get_db)):
    """微信登录：code 换 openid，查无用户则按 openid 新建，返回 JWT。"""
    if not getattr(settings, "WECHAT_APPID", None) or not getattr(
        settings, "WECHAT_SECRET", None
    ):
        raise HTTPException(
            status_code=503,
            detail="未配置 WECHAT_APPID/WECHAT_SECRET，无法使用微信登录",
        )
    try:
        resp = httpx.get(
            WECHAT_CODE2SESSION_URL,
            params={
                "appid": settings.WECHAT_APPID,
                "secret": settings.WECHAT_SECRET,
                "js_code": payload.code,
                "grant_type": "authorization_code",
            },
            timeout=10.0,
        )
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="微信登录服务请求失败")
    data = resp.json()
    if data.get("errcode"):
        raise HTTPException(
            status_code=400, detail=f"微信登录失败：{data.get('errmsg', '')}"
        )
    openid = data.get("openid")
    if not openid:
        raise HTTPException(status_code=400, detail="微信登录失败：未返回 openid")
    user = db.query(User).filter(User.openid == openid).first()
    if user is None:
        user = User(openid=openid, nickname="微信用户", role="user")
        db.add(user)
        db.commit()
        db.refresh(user)
    return _token_response(user)


@router.post("/dev-login")
def dev_login(payload: DevLoginIn, db: Session = Depends(get_db)):
    """开发调试入口：仅 ENV=dev 可用，否则 404；生产禁用（见 README）。"""
    if getattr(settings, "ENV", "") != "dev":
        raise HTTPException(status_code=404, detail="Not Found")
    user = db.query(User).filter(User.nickname == payload.nickname).first()
    if user is None:
        user = User(nickname=payload.nickname, role="user")
        db.add(user)
        db.commit()
        db.refresh(user)
    return _token_response(user)


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user
