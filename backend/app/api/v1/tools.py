"""钓友圈 API v1 —— tools：天气 / 潮汐（QWeather 透传）。

红线：QWEATHER_KEY 未配置时返回 503 明确提示，不编造数据；
已配置时原样透传 QWeather 返回结果。
"""

import httpx
from fastapi import APIRouter, HTTPException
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
async def get_weather(city: str):
    """7 天天气：QWeather /v7/weather/7d 原样透传。"""
    return await _passthrough("/v7/weather/7d", {"location": city})


@router.get("/tide")
async def get_tide(port: str):
    """海洋潮汐：QWeather /v7/ocean/tide 原样透传。"""
    return await _passthrough("/v7/ocean/tide", {"location": port})
