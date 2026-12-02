"""平台设置键值表：存管理员可改的展示配置（目前只有 app_name 小程序内标题）。

id / created_at / updated_at 由 app.core.database.Base 统一提供。
读取公开（前端启动时未登录也要读标题），写入仅管理员。
"""

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

APP_NAME_KEY = "app_name"
DEFAULT_APP_NAME = "钓友圈"
MAX_APP_NAME_LEN = 20


class PlatformSetting(Base):
    __tablename__ = "platform_settings"

    key: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    value: Mapped[str | None] = mapped_column(Text, nullable=True)


def get_app_name(db) -> str:
    """读小程序内标题；未配置或空值时回默认“钓友圈”。"""
    row = db.query(PlatformSetting).filter(PlatformSetting.key == APP_NAME_KEY).first()
    if row and row.value and row.value.strip():
        return row.value.strip()
    return DEFAULT_APP_NAME


def set_app_name(db, name: str) -> str:
    """写小程序内标题（调用方负责管理员校验）；返回写好的名字。"""
    name = (name or "").strip()
    row = db.query(PlatformSetting).filter(PlatformSetting.key == APP_NAME_KEY).first()
    if row is None:
        row = PlatformSetting(key=APP_NAME_KEY, value=name)
        db.add(row)
    else:
        row.value = name
    db.commit()
    db.refresh(row)
    return row.value
