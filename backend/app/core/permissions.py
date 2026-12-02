"""鉴权依赖：当前用户 / 角色守卫 / 当前商户。

角色：'admin'（平台）/ 'venueOwner'（塘主）/ 'user'（普通钓友）。
"""

from fastapi import Depends, HTTPException, Query, status
from jose import JWTError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token, oauth2_scheme
from app.models.merchants import Merchant
from app.models.users import User


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """解码 token，按 sub 取用户；不存在 401，被封禁（banned）403。"""
    try:
        payload = decode_access_token(token)
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="登录凭证无效或已过期",
        )
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="登录凭证无效",
        )
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="用户不存在",
        )
    if user.banned:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="账号已被封禁",
        )
    return user


def require_role(*roles: str):
    """依赖工厂：仅允许 role 在 roles 内的用户，否则 403。

    用法：`Depends(require_role("admin"))`、
    `Depends(require_role("admin", "venueOwner"))`。
    """

    def _check(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="无权访问",
            )
        return user

    return _check


def get_optional_merchant(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    merchant_id: str | None = Query(default=None),
) -> Merchant | None:
    """取「当前用户归属的商户」，拿不到时返回 None 而不是 403：

    - admin：返回 None（管理员越过归属检查，不需要指定商户）；
    - venueOwner：取 owner_id == user.id 的商户，没有则 403；
    - 其余角色：返回 None，调用方按「仅商户可操作」403。

    供管理员放行后的 DELETE/PATCH 接口使用：调用方先判
    `current_user.role == "admin"` 跳过归属检查，否则要求 merchant
    非空再比对归属。新建/上架类接口仍用 get_current_merchant。
    """
    if current_user.role == "admin":
        return None
    if current_user.role == "venueOwner":
        merchant = (
            db.query(Merchant)
            .filter(Merchant.owner_id == current_user.id)
            .first()
        )
        if merchant is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="当前账号尚未关联商户",
            )
        return merchant
    return None


def require_merchant(merchant: Merchant | None) -> Merchant:
    """optional 商户依赖的配套守卫：非管理员调用方必须有归属商户。"""
    if merchant is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="当前角色无商户权限",
        )
    return merchant


def get_current_merchant(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    merchant_id: str | None = Query(default=None),
) -> Merchant:
    """取「当前用户归属的商户」：

    - venueOwner：取 merchants 表中 owner_id == user.id 的商户，没有则 403；
    - admin：必须用查询参数 merchant_id 指定商户，按 id 取，没有则 403；
    - 其余角色：403。
    """
    if current_user.role == "venueOwner":
        merchant = (
            db.query(Merchant)
            .filter(Merchant.owner_id == current_user.id)
            .first()
        )
        if merchant is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="当前账号尚未关联商户",
            )
        return merchant
    if current_user.role == "admin":
        if not merchant_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="管理员需指定 merchant_id",
            )
        merchant = db.get(Merchant, merchant_id)
        if merchant is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="商户不存在",
            )
        return merchant
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="当前角色无商户权限",
    )
