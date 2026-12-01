"""商品聚合：商品、商品订单（自提）。"""

from typing import Any

from sqlalchemy import Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Product(Base):
    __tablename__ = "products"

    name: Mapped[str] = mapped_column(String(64), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    price: Mapped[float] = mapped_column(Float, nullable=False)
    origin: Mapped[float | None] = mapped_column(Float, nullable=True)  # 原价
    sales: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rating: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    color: Mapped[str | None] = mapped_column(String(16), nullable=True)
    emoji: Mapped[str | None] = mapped_column(String(16), nullable=True)
    stock: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    venue_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("venues.id"), nullable=True
    )
    merchant_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("merchants.id"), nullable=True
    )
    desc: Mapped[str | None] = mapped_column(Text, nullable=True)
    specs: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)


class ProductOrder(Base):
    __tablename__ = "product_orders"

    product_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("products.id"), nullable=False
    )
    product_name: Mapped[str] = mapped_column(String(64), nullable=False)
    buyer: Mapped[str] = mapped_column(String(64), nullable=False)  # 买家姓名
    buyer_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    merchant_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("merchants.id"), nullable=True
    )  # 冗余商户归属：下单时从商品的 merchant_id 复制，供驾驶舱按商户过滤
    qty: Mapped[int] = mapped_column(Integer, nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    # 订单状态与预约订单相同：'待付款' / '线下已付款' / '待核销' / '已完成' / '已取消'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="待付款")
    date: Mapped[str] = mapped_column(String(16), nullable=False)  # 'YYYY-MM-DD'
