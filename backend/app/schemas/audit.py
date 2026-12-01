"""审计 schemas：AuditLog 配 Create / Update / Out。

审计日志正常只写不改；Update 仍按统一约定提供（全部可选字段），供管理端
修正记录详情时使用。
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AuditLogCreate(BaseModel):
    actor_id: str | None = None
    actor_name: str | None = None
    action: str
    target_type: str | None = None
    target_id: str | None = None
    detail: str | None = None


class AuditLogUpdate(BaseModel):
    actor_id: str | None = None
    actor_name: str | None = None
    action: str | None = None
    target_type: str | None = None
    target_id: str | None = None
    detail: str | None = None


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    actor_id: str | None = None
    actor_name: str | None = None
    action: str
    target_type: str | None = None
    target_id: str | None = None
    detail: str | None = None
    created_at: datetime
    updated_at: datetime
