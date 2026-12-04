"""钓友圈 API v1 —— tools：天气 / 潮汐（QWeather 透传）。

红线：QWEATHER_KEY 未配置时返回 503 明确提示，不编造数据；
已配置时原样透传 QWeather 返回结果。

v2.2：GET /tools/weather 支持 city 与 location 二选一
  - ?city=厦门：按城市名查 7 天天气（原有行为）
  - ?location=lng,lat（如 118.09,24.55）：按经纬度查 7 天天气（定位天气用）
  - 两个都不给 → 400；两个都给时 location 优先。
"""

import httpx
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse

from app.core.config import settings

router = APIRouter(prefix="/tools", tags=["tools"])

QWEATHER_BASE = "https://devapi.qweather.com"


def _require_qweather_key() -> str:
    key = getattr(settings, "QWEATHER_KEY", None)
    if not key:
        raise HTTPException(
            status_code=503, detail="未配置 QWEATHER_KEY，无法查询天气/潮汐"
        )
    return key


async def _passthrough(path: str, params: dict) -> JSONResponse:
    key = _require_qweather_key()
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.get(
                f"{QWEATHER_BASE}{path}", params={**params, "key": key}
            )
        except httpx.HTTPError:
            raise HTTPException(status_code=502, detail="QWeather 服务请求失败")
    try:
        content = resp.json()
    except ValueError:
        raise HTTPException(status_code=502, detail="QWeather 返回了非 JSON 结果")
    return JSONResponse(content=content, status_code=resp.status_code)


@router.get("/weather")
async def get_weather(
    city: str | None = Query(default=None, description="城市名，如 厦门"),
    location: str | None = Query(
        default=None, description="经纬度，格式 lng,lat，如 118.09,24.55"
    ),
):
    """7 天天气：QWeather /v7/weather/7d 原样透传。

    city 与 location 二选一（都给时 location 优先）；两个都不给返回 400。
    """
    if location:
        parts = [p.strip() for p in location.split(",")]
        if len(parts) != 2:
            raise HTTPException(
                status_code=400, detail="location 格式应为 lng,lat，如 118.09,24.55"
            )
        try:
            lng, lat = float(parts[0]), float(parts[1])
        except ValueError:
            raise HTTPException(
                status_code=400, detail="location 格式应为 lng,lat，如 118.09,24.55"
            )
        if not (-180 <= lng <= 180 and -90 <= lat <= 90):
            raise HTTPException(status_code=400, detail="location 经纬度超出范围")
        return await _passthrough("/v7/weather/7d", {"location": f"{lng},{lat}"})
    if city:
        return await _passthrough("/v7/weather/7d", {"location": city})
    raise HTTPException(
        status_code=400, detail="缺少参数：请传 city（如 厦门）或 location（如 118.09,24.55）"
    )


@router.get("/tide")
async def get_tide(
    location: str = Query(
        description="和风潮汐站 LocationID，如 P66981（不是港口名）"
    ),
    date: str | None = Query(
        default=None,
        description="日期 yyyyMMdd，如 20261203；不传默认今天（东八区）",
    ),
):
    """海洋潮汐：QWeather /v7/ocean/tide 原样透传。

    v2.4 修正：和风潮汐接口要求 location 是潮汐站 LocationID（不是港口名，
    如“厦门港”查不到），且 date 必填（yyyyMMdd，10 天内）。
    潮汐站 ID 在 QWeather KEY 注册后用 GeoAPI 按经纬度查最近潮汐站得到，
    填进小程序 mock.js 里各港口的 station 字段；为空时小程序不调本接口。
    """
    if date is None:
        from datetime import datetime, timedelta, timezone

        date = datetime.now(timezone(timedelta(hours=8))).strftime("%Y%m%d")
    return await _passthrough("/v7/ocean/tide", {"location": location, "date": date})
