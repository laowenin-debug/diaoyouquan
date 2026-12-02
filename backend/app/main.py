"""钓友圈微信小程序后端 v1 入口。

运行方式（从 backend/ 目录执行）：
    uvicorn app.main:app
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.v1.router import api_router
from app.core.database import Base, SessionLocal, engine

app = FastAPI(
    title="钓友圈 API",
    description=(
        "钓友圈微信小程序后端 v1 初版：商户经营管理为核心、赛事为特色、"
        "预约交易为辅助；收款只有线下登记，不接微信支付、不代收货款；"
        "当前为 mock 未接线阶段。"
    ),
    version="v1",
)

# 开发版 CORS 全部放行，生产收紧为小程序域名白名单。
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    # v1 先用建表，后续再接 Alembic 迁移。
    Base.metadata.create_all(bind=engine)
    # 云托管等没有 shell 的部署：首启且 users 表为空时自动灌种子数据，
    # 已有数据时跳过（seed.main 本身幂等）。VPS 上已灌过，不会重复。
    try:
        from app.models.users import User

        db = SessionLocal()
        try:
            needs_seed = db.query(User).count() == 0
        finally:
            db.close()
        if needs_seed:
            import seed

            seed.main()
    except Exception:
        # 种子失败不阻断启动（日志可见），接口仍可建表后正常使用。
        import traceback

        traceback.print_exc()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def root():
    return {"name": "钓友圈 API", "version": "v1", "docs": "/docs"}


app.include_router(api_router)

# v2.3 图片静态服务：/uploads/<文件名> 直接返回 backend/uploads/ 下的文件。
# 目录不存在时 StaticFiles 会在挂载时报错，先建目录再挂。
# 局限：文件只存在容器本地，重新部署后会丢；正式用对象存储（COS）以后再换。
import os

from app.core.config import settings as _settings

os.makedirs(_settings.UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=_settings.UPLOAD_DIR), name="uploads")
