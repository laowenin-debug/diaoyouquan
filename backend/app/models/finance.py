"""财务聚合：放鱼记录、账本、员工。"""

from sqlalchemy import Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class StockingRecord(Base):
    __tablename__ = "stocking_records"

    merchant_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("merchants.id"), nullable=True
    )
    venue_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("venues.id"), nullable=False
    )
    venue_name: Mapped[str] = mapped_column(String(64), nullable=False)
    pond_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("ponds.id"), nullable=True
    )
    pond_name: Mapped[str | None] = mapped_column(String(64), nullable=True)
    date: Mapped[str] = mapped_column(String(16), nullable=False)  # 'YYYY-MM-DD'
    fish: Mapped[str] = mapped_column(String(64), nullable=False)
    qty: Mapped[int] = mapped_column(Integer, nullable=False)
    weight: Mapped[float] = mapped_column(Float, nullable=False)
    unit_price: Mapped[float] = mapped_column(Float, nullable=False)
    cost: Mapped[float] = mapped_column(Float, nullable=False)
    supplier: Mapped[str | None] = mapped_column(String(64), nullable=True)


class LedgerEntry(Base):
    __tablename__ = "ledger"

    merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchants.id"), nullable=False
    )
    date: Mapped[str] = mapped_column(String(16), nullable=False)  # 'YYYY-MM-DD'
    # 收支方向：'收入' / '支出'
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)


class Staff(Base):
    __tablename__ = "staff"

    merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchants.id"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    # 员工角色：'收银员' / '管理员' / '普通员工'
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    venue_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("venues.id"), nullable=True
    )
    venue_name: Mapped[str | None] = mapped_column(String(64), nullable=True)
