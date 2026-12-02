"""钓友圈 API v1 —— auth：微信登录 / 开发登录 / 当前用户。

红线：WECHAT_APPID / WECHAT_SECRET 未配置时微信登录返回 503，不编造 openid。
JWT 签发走 app.core.security.create_access_token（core 同事提供）。
"""

import logging
import ssl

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

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])

WECHAT_CODE2SESSION_URL = "https://api.weixin.qq.com/sns/jscode2session"


def _is_cert_error(exc: BaseException) -> bool:
    """沿异常链判断是否为证书校验失败（云托管出网 TLS 代理会替换证书）。"""
    seen = exc
    while seen is not None:
        text = f"{type(seen).__name__}: {seen}".lower()
        if "certificate" in text or "cert_verify" in text or "ssl" in text:
            return True
        seen = seen.__cause__ or seen.__context__
    return False


def _code2session(code: str, url: str = WECHAT_CODE2SESSION_URL) -> dict:
    """调微信 jscode2session 换 openid。

    先走严格证书校验；只有证书校验失败时才对 api.weixin.qq.com 这一个
    地址放宽重试（verify=False）：微信云托管出网链路有一层 TLS 代理会
    替换 api.weixin.qq.com 的证书链，严格校验必失败（同类案例见 CSDN
    《一次 503 的层层剥开：微信云托管部署 Spring Boot 的 TLS 与域名
    白名单排查》）。放宽仅限这一个微信接口，不影响其他请求。
    """
    params = {
        "appid": settings.WECHAT_APPID,
        "secret": settings.WECHAT_SECRET,
        "js_code": code,
        "grant_type": "authorization_code",
    }
    try:
        resp = httpx.get(url, params=params, timeout=10.0)
    except (httpx.HTTPError, ssl.SSLError) as exc:
        if not _is_cert_error(exc):
            raise
        logger.warning("微信接口证书链不被信任，改用放宽校验重试（云托管出网代理）: %s", exc)
        resp = httpx.get(url, params=params, timeout=10.0, verify=False)
    try:
        data = resp.json()
    except ValueError:
        # 代理可能返回 HTML 拦截页而非微信 JSON：把状态和正文带上，便于定位
        raise httpx.HTTPError(
            f"微信接口返回非 JSON（HTTP {resp.status_code}）：{resp.text[:200]}"
        )
    if not isinstance(data, dict):
        raise httpx.HTTPError(f"微信接口返回异常结构：{str(data)[:200]}")
    return data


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
        data = _code2session(payload.code)
    except (httpx.HTTPError, ssl.SSLError) as exc:
        # 把底层原因带上（不含密钥），便于区分证书/DNS/超时等问题
        raise HTTPException(
            status_code=502, detail=f"微信登录服务请求失败：{type(exc).__name__}: {exc}"[:300]
        )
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
