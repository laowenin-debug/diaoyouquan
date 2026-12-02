"""钓场聚合：钓场、塘（pond）、塘内钓位。"""

from sqlalchemy import JSON, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Venue(Base):
    __tablename__ = "venues"

    merchant_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("merchants.id"), nullable=True
    )
    owner_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    city: Mapped[str] = mapped_column(String(32), nullable=False)
    type: Mapped[str] = mapped_column(String(32), nullable=False)
    address: Mapped[str] = mapped_column(String(128), nullable=False)
    distance: Mapped[str | None] = mapped_column(String(32), nullable=True)
    price: Mapped[float] = mapped_column(Float, nullable=False)
    rating: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    spot_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    emoji: Mapped[str | None] = mapped_column(String(16), nullable=True)
    color: Mapped[str | None] = mapped_column(String(16), nullable=True)
    intro: Mapped[str | None] = mapped_column(Text, nullable=True)
    # 经纬度（gcj02）：v2.2 新增，可空；线上表走 migrations/v2.2_add_coordinates.sql 加列
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    # 环境图 URL 列表（v2.3 新增，可空；线上表走 migrations/v2.3_add_image_fields.sql 加列）：
    # 存“相对路径”如 /uploads/<uuid>.jpg，前端按当前通道（云域名 / VPS）拼完整地址。
    # 文件本身只存在容器本地 uploads/ 目录，重新部署后会丢；正式用对象存储（COS）以后再换。
    images: Mapped[list | None] = mapped_column(JSON, nullable=True)


class Pond(Base):
    __tablename__ = "ponds"

    venue_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("venues.id"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    type: Mapped[str] = mapped_column(String(32), nullable=False)
    price: Mapped[float] = mapped_column(Float, nullable=False)


class VenueSpot(Base):
    __tablename__ = "venue_spots"

    pond_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ponds.id"), nullable=False
    )
    no: Mapped[str] = mapped_column(String(16), nullable=False)  # 钓位号，如 'A1'
    # 钓位状态：'空闲' / '已预约' / '使用中' / '维修中'
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="空闲")
    price: Mapped[float] = mapped_column(Float, nullable=False)
