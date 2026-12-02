"""野钓聚合：野钓钓位、渔获上报。

野钓钓位与可预约的钓场钓位（venue_spots）是两种钓位，共用一套“钓位”
概念但分表：野钓钓位由钓友分享、免费，精确位置按可见性控制。
"""

from sqlalchemy import JSON, Boolean, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class WildSpot(Base):
    __tablename__ = "wild_spots"

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    water_type: Mapped[str] = mapped_column(String(32), nullable=False)
    city: Mapped[str] = mapped_column(String(32), nullable=False)
    area: Mapped[str] = mapped_column(String(128), nullable=False)  # 大致区域
    exact_location: Mapped[str | None] = mapped_column(String(128), nullable=True)
    # 可见性：'public'（公开，默认）/ 'friends'（好友可见）/ 'private'（仅自己可见）
    visibility: Mapped[str] = mapped_column(String(16), nullable=False, default="public")
    # 精确位置是否对当前查看者可见（接口层按可见性计算后返回，不由前端直接写库）
    exact_visible: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_banned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_private: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    likes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    visits: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 经纬度（gcj02）：v2.2 新增，可空；线上表走 migrations/v2.2_add_coordinates.sql 加列
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    # 钓位实拍图 URL 列表（v2.3 新增，可空；线上表走 migrations/v2.3_add_image_fields.sql 加列），
    # 相对路径如 /uploads/<uuid>.jpg；文件只存在容器本地，重新部署后会丢，正式用 COS 以后再换。
    images: Mapped[list | None] = mapped_column(JSON, nullable=True)


class FishReport(Base):
    __tablename__ = "fish_reports"

    spot_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("wild_spots.id"), nullable=False
    )
    user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    user_name: Mapped[str] = mapped_column(String(64), nullable=False)
    date: Mapped[str] = mapped_column(String(16), nullable=False)  # 'YYYY-MM-DD'
    fish: Mapped[str] = mapped_column(String(64), nullable=False)
    weight: Mapped[str] = mapped_column(String(64), nullable=False)  # 如 '3.2斤'
    bait: Mapped[str | None] = mapped_column(String(64), nullable=True)
    depth: Mapped[str | None] = mapped_column(String(64), nullable=True)
    method: Mapped[str | None] = mapped_column(String(64), nullable=True)
