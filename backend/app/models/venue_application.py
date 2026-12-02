"""新钓场申请聚合：钓友提交新钓场，走平台审核，通过后才进钓场列表。

与商户入驻申请（MerchantApplication）的区别：这里只建钓场，不建商户、
不改提交人角色。提交人想成为塘主，仍走现有的“申请成为塘主”流程。
"""

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class VenueApplication(Base):
    """新钓场申请（小程序发布页“发布新钓场”提交，平台 venue-apps 页审核）。"""

    __tablename__ = "venue_applications"

    name: Mapped[str] = mapped_column(String(64), nullable=False)  # 钓场名
    # 钓场类型：'黑坑' / '休闲塘' / '水库' / '竞技塘' / '海钓'
    type: Mapped[str] = mapped_column(String(16), nullable=False)
    city: Mapped[str] = mapped_column(String(32), nullable=False)
    address: Mapped[str] = mapped_column(String(128), nullable=False)
    applicant: Mapped[str | None] = mapped_column(
        String(64), nullable=True
    )  # 提交人姓名，服务端默认取当前用户昵称
    phone: Mapped[str] = mapped_column(String(32), nullable=False)
    price: Mapped[float | None] = mapped_column(
        Float, nullable=True
    )  # 收费价格（元/天），可空
    intro: Mapped[str | None] = mapped_column(Text, nullable=True)
    date: Mapped[str] = mapped_column(String(16), nullable=False)  # 申请日期 'YYYY-MM-DD'
    # 审核状态：'待审核' / '已通过' / '已拒绝'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="待审核")
    # 提交人（登录用户 id；只记录归属，审批通过也不改其 role、不建商户）
    user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
