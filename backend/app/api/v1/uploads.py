"""钓友圈 API v1 —— uploads：图片上传（v2.3，B 组）。

端点：POST /api/v1/uploads/（multipart/form-data，字段名 file）。
返回：{"url": "/uploads/<安全唯一名>", "filename": ..., "size": ...}，
url 是相对路径，前端按当前通道拼完整地址（云公网域名 / VPS 地址）。

存储局限（先跑通，正式再换，切勿当作已接对象存储）：
- 文件只存在容器本地 backend/uploads/（settings.UPLOAD_DIR）；
  云托管重新部署 / 容器重建后文件会丢失，images 字段里的 URL 会变死链。
- 正式方案是接腾讯云 COS（或同类对象存储）再把 url 换成 COS 地址；
  本路由的返回口径（{"url": ...}）届时不用变，前端不用改。
- 不要把本路由理解成已接 COS：没有接，当前就是本地盘。

安全：
- 必须登录（get_current_user；banned 账号 403）。任何登录用户都可传
  （动态图、钓位图、钓场环境图都走这里）；“只能传自己名下钓场”的
  归属检查不在上传这一步，在 PATCH /venues/{id} 那一步（venues.py
  的 _check_own_venue / 管理员放行），上传本身不绑定归属。
- 只接受图片：Content-Type 须为 image/*，且文件扩展名须在白名单内，
  二者任一不符都 400；单文件上限 5 MiB，超了 413。
- 文件名不信任客户端：只取其扩展名（白名单内），主名用 uuid4 hex
  重命名，杜绝目录穿越（../../）与重名覆盖；保存路径固定拼在
  UPLOAD_DIR 下，不接受任何子路径。

挂载注意：本路由不要自己去改 router.py——协调员统一挂
（api_router.include_router(uploads.router)）。本地测试时在测试
脚本里手动 include 本 router 即可。
"""

import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.core.config import settings
from app.core.permissions import get_current_user
from app.models.users import User

router = APIRouter(prefix="/uploads", tags=["uploads"])

MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 单张图上限 5 MiB

# 扩展名白名单（小写，含点）；Content-Type 白名单在 _check_image 里另判。
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
# Content-Type 与扩展名的对应（用于无扩展名 / 扩展名与类型不符时兜底取扩展名）。
CONTENT_TYPE_EXTENSIONS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}


def _upload_dir() -> Path:
    # settings.UPLOAD_DIR 默认是相对路径 "uploads"，按进程工作目录
    # （backend/）解析，与 DATABASE_URL 的 sqlite 相对路径约定一致。
    d = Path(settings.UPLOAD_DIR)
    d.mkdir(parents=True, exist_ok=True)
    return d


def _safe_extension(filename: str | None, content_type: str | None) -> str:
    """只从客户端文件名取扩展名（白名单内才认），否则按 Content-Type 推断；
    两个都对不上就拒绝——不信任任何客户端给出的主名与路径。"""
    ext = ""
    if filename:
        ext = Path(filename).suffix.lower()
    if ext in ALLOWED_EXTENSIONS:
        return ext
    ext = CONTENT_TYPE_EXTENSIONS.get((content_type or "").lower(), "")
    if ext:
        return ext
    raise HTTPException(
        status_code=400,
        detail="只支持 jpg / jpeg / png / webp / gif 图片",
    )


@router.post("/", status_code=201)
async def upload_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """上传一张图片，返回可访问的相对 URL（前端按通道拼完整地址）。"""
    if current_user.banned:
        raise HTTPException(status_code=403, detail="账号已被拉黑，无法进行写操作")
    if not (file.content_type or "").lower().startswith("image/"):
        raise HTTPException(status_code=400, detail="只支持上传图片文件")
    ext = _safe_extension(file.filename, file.content_type)
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="文件为空")
    if len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="图片超过 5 MiB 上限")
    # 安全唯一名：uuid4 hex + 白名单扩展名，杜绝目录穿越与重名覆盖。
    name = f"{uuid.uuid4().hex}{ext}"
    dest = _upload_dir() / name
    dest.write_bytes(content)
    return {"url": f"/uploads/{name}", "filename": name, "size": len(content)}
