FROM python:3.12-slim

WORKDIR /code

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

# python:3.12-slim 自带 python、无 curl，用 urllib 请求 /health 做健康检查
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=5)"

# 云托管会把版本配置里的容器端口注入为 $PORT（默认 80），容器必须监听它；
# 本地 / VPS 上没有 $PORT 时默认 8000。不要写死 8000，否则控制台端口
# 填 80 就会健康检查失败（2026-12-02 云托管首部署就栽在这里）。
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
