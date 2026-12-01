"""应用配置（pydantic-settings）。

从 backend/ 目录启动（`uvicorn app.main:app`），`.env` 按当前工作目录解析，
部署时在 backend/.env 里覆盖 DATABASE_URL 为 Postgres 连接串。
"""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # extra="ignore"：docker compose 的 env_file 会把 .env 里所有变量
    #（含 POSTGRES_USER/PASSWORD/DB、COMPOSE_PROJECT_NAME 等仅供 compose
    # 插值用的变量）都注入容器环境，Settings 只认自己声明的字段，
    # 其余忽略。否则容器启动即报 ValidationError（extra_forbidden）重启循环。
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ENV: str = "dev"
    DATABASE_URL: str = "sqlite:///./diaoyouquan.db"
    JWT_SECRET: str = "dev-secret-change-me"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080
    API_PORT: int = 8000
    POSTGRES_PORT: int = 5433
    WECHAT_APPID: str = ""
    WECHAT_SECRET: str = ""
    QWEATHER_KEY: str = ""
    UPLOAD_DIR: str = "uploads"


settings = Settings()
