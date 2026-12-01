#!/usr/bin/env bash
# 钓友圈 VPS 只读检查：在 VPS 上以 ubuntu 用户执行，只读，不装软件、不改配置、不停容器
# 用法：bash check-vps.sh
echo "========== 钓友圈服务器环境检查 =========="
echo
echo "===== 1. 系统版本 ====="
lsb_release -a 2>/dev/null || cat /etc/os-release
echo
echo "===== 2. CPU / 内存 ====="
nproc
free -h
echo
echo "===== 3. 磁盘空间 ====="
df -h
echo
echo "===== 4. Docker 版本 ====="
docker --version
docker compose version
docker ps
echo
echo "===== 5. 已有容器 ====="
docker ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
echo
echo "===== 6. 端口占用 ====="
ss -tlnp 2>/dev/null || netstat -tlnp 2>/dev/null || echo "ss/netstat 不可用"
echo "--- 钓友圈要用的端口（8000 API / 5433 Postgres）是否空闲 ---"
if ss -tlnp 2>/dev/null | grep -E ':8000|:5433' >/dev/null; then
  echo "注意：8000 或 5433 已被占用，部署前改 .env 里的 API_PORT / POSTGRES_PORT"
else
  echo "8000 / 5433 均空闲"
fi
echo
echo "===== 7. 当前项目目录 ====="
ls -la /home/ubuntu/
echo
echo "========== 检查完成 =========="
echo "输出完成后请把结果复制给我。"
