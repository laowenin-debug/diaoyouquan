"""SQLAlchemy 基类 / engine / Session / FastAPI 依赖。

约定：
- 全部主键为 String(36)，默认 uuid4 hex（种子数据可直接用 'u1'、'v1'、
  'BK2026112801' 这类字符串 id 做主键）。
- 每张表都有 created_at / updated_at（DateTime，默认 UTC now；updated_at
  在更新时自动刷新），由 Base 统一提供，模型无需重复声明。
- SQLite 时加 connect_args={"check_same_thread": False}。
"""

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, String, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from app.core.config import settings


def _uuid_hex() -> str:
    return uuid.uuid4().hex


def _utcnow() -> datetime:
    """naive UTC now（与 DateTime 列保持一致，避免 utcnow 的弃用警告）。"""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Base(DeclarativeBase):
    """全部模型的基类：统一主键 + 时间戳。"""

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_hex)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utcnow, onupdate=_utcnow, nullable=False
    )


_connect_args = (
    {"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}
)
engine = create_engine(
    settings.DATABASE_URL,
    connect_args=_connect_args,
    # 云数据库空闲会断连；每次取连接前先 ping，断了自动重连。
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """FastAPI 依赖：yield 一个 Session，请求结束时关闭。"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
