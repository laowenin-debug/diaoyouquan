"""预约 / 收款聚合：预约订单、线下收款登记。

一期收款不代收：订单只记状态，线下收款由商户登记到 payment_records。
"""

from sqlalchemy import Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

# 预约 / 商品订单共用状态集
ORDER_STATUSES = ("待付款", "线下已付款", "待核销", "已完成", "已取消")


class Booking(Base):
    __tablename__ = "bookings"

    venue_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("venues.id"), nullable=False
    )
    venue_name: Mapped[str] = mapped_column(String(64), nullable=False)
    pond_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("ponds.id"), nullable=True
    )
    pond_name: Mapped[str | None] = mapped_column(String(64), nullable=True)
    spot_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("venue_spots.id"), nullable=True
    )
    spot_no: Mapped[str | None] = mapped_column(String(16), nullable=True)
    date: Mapped[str] = mapped_column(String(16), nullable=False)  # 'YYYY-MM-DD'
    session: Mapped[str] = mapped_column(String(32), nullable=False)  # 场次，如 '上午场'
    # 订单状态：'待付款' / '线下已付款' / '待核销' / '已完成' / '已取消'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="待付款")
    price: Mapped[float] = mapped_column(Float, nullable=False)
    customer: Mapped[str] = mapped_column(String(64), nullable=False)  # 客户姓名
    customer_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    pay_method: Mapped[str | None] = mapped_column(String(32), nullable=True)
    code: Mapped[str | None] = mapped_column(String(32), nullable=True)  # 核销码，如 'DYQ-8291'


class PaymentRecord(Base):
    """线下收款登记（预约订单 / 商品订单共用）。"""

    __tablename__ = "payment_records"

    # 订单类型：'booking'（预约）/ 'product'（商品）
    order_type: Mapped[str] = mapped_column(String(16), nullable=False)
    order_id: Mapped[str] = mapped_column(String(64), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    method: Mapped[str] = mapped_column(String(32), nullable=False)  # 如 '线下微信' / '线下现金'
    recorded_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)
