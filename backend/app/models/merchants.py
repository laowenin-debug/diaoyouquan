"""商户聚合：商户、塘主（商户入驻）申请。"""

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Merchant(Base):
    __tablename__ = "merchants"

    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    city: Mapped[str] = mapped_column(String(32), nullable=False)
    address: Mapped[str] = mapped_column(String(128), nullable=False)
    phone: Mapped[str] = mapped_column(String(32), nullable=False)
    intro: Mapped[str | None] = mapped_column(Text, nullable=True)
    # 商户状态，默认 'active'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")


class MerchantApplication(Base):
    """塘主申请（小程序 merchant/apply 页提交，平台 merchant/platform 页审核）。"""

    __tablename__ = "merchant_applications"

    name: Mapped[str] = mapped_column(String(64), nullable=False)  # 钓场名
    # 钓场类型：'黑坑' / '休闲塘' / '水库' / '竞技塘'
    type: Mapped[str] = mapped_column(String(16), nullable=False)
    city: Mapped[str] = mapped_column(String(32), nullable=False)
    address: Mapped[str] = mapped_column(String(128), nullable=False)
    applicant: Mapped[str] = mapped_column(String(64), nullable=False)  # 负责人姓名
    phone: Mapped[str] = mapped_column(String(32), nullable=False)
    spot_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    intro: Mapped[str | None] = mapped_column(Text, nullable=True)
    proof_uploaded: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    date: Mapped[str] = mapped_column(String(16), nullable=False)  # 申请日期 'YYYY-MM-DD'
    # 审核状态：'待审核' / '已通过' / '已拒绝'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="待审核")
    applicant_user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
