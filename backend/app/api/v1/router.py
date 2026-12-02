"""钓友圈 API v1 路由聚合：挂在 /api/v1 下。"""

from fastapi import APIRouter

from app.api.v1 import (
    auth,
    bookings,
    clubs,
    competitions,
    merchant,
    merchants,
    platform,
    posts,
    products,
    tools,
    uploads,
    users,
    venue_applications,
    venues,
    wild_spots,
)

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(merchants.router)
api_router.include_router(venue_applications.router)
api_router.include_router(venues.router)
api_router.include_router(wild_spots.router)
api_router.include_router(posts.router)
api_router.include_router(bookings.router)
api_router.include_router(competitions.router)
api_router.include_router(clubs.router)
api_router.include_router(products.router)
api_router.include_router(merchant.router)
api_router.include_router(platform.router)
api_router.include_router(tools.router)
api_router.include_router(uploads.router)
