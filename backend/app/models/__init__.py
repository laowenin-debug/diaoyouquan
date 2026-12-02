"""模型包：import 全部模型模块，保证 Base.metadata 完整。

api / services / seed 层只需 `from app.models import <Model>` 或
`from app.models.<module> import <Model>`。
"""

from app.models import (
    audit,
    bookings,
    clubs,
    competitions,
    customers,
    finance,
    merchants,
    posts,
    products,
    settings,
    spots,
    users,
    venue_application,
    venues,
)
from app.models.audit import AuditLog
from app.models.bookings import Booking, PaymentRecord
from app.models.clubs import Club, ClubApplication, ClubMember
from app.models.competitions import (
    Appeal,
    Competition,
    CompetitionEntry,
    CompetitionGroup,
    Score,
)
from app.models.customers import Customer, Membership
from app.models.finance import LedgerEntry, Staff, StockingRecord
from app.models.merchants import Merchant, MerchantApplication
from app.models.posts import Comment, Post, PostLike
from app.models.products import Product, ProductOrder
from app.models.settings import DEFAULT_APP_NAME, PlatformSetting
from app.models.spots import FishReport, WildSpot
from app.models.users import Friendship, User
from app.models.venue_application import VenueApplication
from app.models.venues import Pond, Venue, VenueSpot

__all__ = [
    "audit",
    "bookings",
    "clubs",
    "competitions",
    "customers",
    "finance",
    "merchants",
    "posts",
    "products",
    "settings",
    "spots",
    "users",
    "venues",
    "AuditLog",
    "Booking",
    "PaymentRecord",
    "Club",
    "ClubApplication",
    "ClubMember",
    "Competition",
    "CompetitionGroup",
    "CompetitionEntry",
    "Score",
    "Appeal",
    "Customer",
    "Membership",
    "StockingRecord",
    "LedgerEntry",
    "Staff",
    "Merchant",
    "MerchantApplication",
    "Post",
    "Comment",
    "PostLike",
    "Product",
    "ProductOrder",
    "PlatformSetting",
    "WildSpot",
    "FishReport",
    "User",
    "Friendship",
    "Venue",
    "VenueApplication",
    "Pond",
    "VenueSpot",
]
