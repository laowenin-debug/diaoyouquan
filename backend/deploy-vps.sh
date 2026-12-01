#!/usr/bin/env bash
# 钓友圈后端 VPS 一键部署测试脚本
# 在 VPS 上执行：cd /home/ubuntu/diaoyouquan/backend && bash deploy-vps.sh
# 只做：生成 .env（首次，随机密码）-> docker compose up -> 等待 /health -> 灌种子数据
# 不动 /home/ubuntu 下的其他项目，不碰 1241/3001。
# 注意：.env.example 里 ENV=dev（开 dev 登录）仅供测试用，正式对外前要改成 ENV=prod 并配好微信 AppID/Secret。
set -euo pipefail
cd "$(dirname "$0")"

command -v docker >/dev/null 2>&1 || { echo "未找到 docker，先装 Docker 再跑本脚本"; exit 1; }
docker compose version >/dev/null 2>&1 || { echo "未找到 docker compose 插件"; exit 1; }

if [ ! -f .env ]; then
  cp .env.example .env
  PG_PASS="$(openssl rand -hex 16)"
  JWT="$(openssl rand -hex 32)"
  sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=${PG_PASS}/" .env
  sed -i "s/^JWT_SECRET=.*/JWT_SECRET=${JWT}/" .env
  sed -i "s#^DATABASE_URL=.*#DATABASE_URL=postgresql+psycopg2://diaoyouquan:${PG_PASS}@db:5432/diaoyouquan#" .env
  echo "已生成随机数据库密码和 JWT 密钥并写入 .env（只在首次创建时生成一次，之后重复执行不会改）"
fi

API_PORT="$(grep '^API_PORT=' .env | cut -d= -f2)"
API_PORT="${API_PORT:-8000}"

docker compose up -d --build

echo "等待 API 就绪（最多 90 秒）..."
ok=0
for i in $(seq 1 30); do
  if curl -fsS "http://localhost:${API_PORT}/health" >/dev/null 2>&1; then
    ok=1
    echo "API 已就绪"
    break
  fi
  sleep 3
done
if [ "$ok" != "1" ]; then
  echo "API 90 秒内未就绪，看日志：docker compose logs api"
  exit 1
fi

docker compose exec -T api python seed.py
echo
echo "部署完成："
docker compose ps
echo "接口文档：http://$(hostname -I | awk '{print $1}'):${API_PORT}/docs"
echo "健康检查：curl http://localhost:${API_PORT}/health"
