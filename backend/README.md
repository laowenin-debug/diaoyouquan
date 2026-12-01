# 钓友圈后端 v1

钓友圈微信小程序的后端：以商户经营管理为核心、赛事为特色、预约交易为辅助；野钓钓位分享是钓友端中心。

技术栈：Python 3.12 + FastAPI + PostgreSQL + SQLAlchemy 2.0 + Pydantic v2，Docker Compose 部署。

## 目录结构

```
backend/
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
├── .env.example
├── .gitignore
├── seed.py                 # 种子数据导入（幂等）
├── seed_data.json          # 由 node 从前端 mock.js 完整导出
├── README.md
├── uploads/                # 钓场图片、商品图片、称重凭证（初期本地存储）
└── app/
    ├── main.py             # 入口：uvicorn app.main:app（同事负责）
    ├── core/               # config、database、security、permissions（同事负责）
    ├── models/             # SQLAlchemy 模型（同事负责）
    ├── schemas/            # Pydantic 请求/响应模型（同事负责）
    ├── api/v1/             # 路由（同事负责，按 services 的签名调用）
    └── services/           # 业务逻辑层（本目录已实现）
        ├── visibility.py   # 野钓钓位/动态可见性
        ├── bookings.py     # 预约、取消、线下收款登记
        ├── competitions.py # 分组抽签、成绩、排名、申诉
        └── dashboard.py    # 商户经营看板聚合
```

运行方式：从 `backend/` 目录执行 `uvicorn app.main:app`，全部用绝对导入（`from app.core...`、`from app.models...`）。

## 本地运行

### A. Docker Compose（推荐）

```bash
cd backend
cp .env.example .env
docker compose up -d
python seed.py                 # 或：docker compose exec api python seed.py
```

打开 http://localhost:8000/docs 查看接口文档。

### B. 不用 Docker

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python seed.py
uvicorn app.main:app --reload
```

默认用 SQLite（`DATABASE_URL` 未配 Postgres 时）；部署时 `.env` 覆盖为 Postgres。
Postgres 只映射到 `127.0.0.1:5433`，不开放公网。

## 部署到 VPS（Ubuntu，已跑 ArcReel:1241、FreeLLMAPI:3001、Hermes）

只交代码 + 说明，不由助手直接部署（没有 SSH 权限）。部署分两步走，**先检查、再启动**。

### 第 1 步：先跑只读检查脚本，确认资源够不够

SSH 到 VPS，以 `ubuntu` 用户执行下面这个脚本（来自 `~/workspace/goals/wechat-mini-program/files/overall-analysis.md`，
只读：不装软件、不改配置、不停容器）。跑完把输出完整发回，再定端口——不要先 `docker compose up`。

```bash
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

echo
echo "===== 7. 当前项目目录 ====="
ls -la /home/ubuntu/

echo
echo "========== 检查完成 =========="
echo "输出完成后请把结果复制给我。"
```

检查确认的事项：CPU / 内存 / 磁盘余量够不够；Docker 和 `docker compose` 可用；
现有容器、网络、数据卷的名字（避免重名）；8000 / 5433 是否已被占用（以及 1241 / 3001 绝不能动）。

### 第 2 步：确认无冲突后，再启动

```bash
# 在 VPS 上用独立目录，与现有项目分开，例如 /home/ubuntu/diaoyouquan/
cd /home/ubuntu/diaoyouquan/backend
cp .env.example .env
# 按第 1 步的检查结果改 .env（见下），再启动
docker compose up -d
docker compose exec api python seed.py
```

部署时做到以下几点：

- **不动现有服务**：不改、不停、不删 ArcReel / FreeLLMAPI / Hermes 的任何容器、镜像、配置；
  不覆盖已有的容器、网络、数据卷；钓友圈用自己独立的项目目录、独立的 Compose 项目、独立的网络和数据卷。
- **不开放 Postgres 公网端口**：数据库只映射到 `127.0.0.1:${POSTGRES_PORT}`，仅本机和 API 容器能连。
- **端口冲突只改 `.env`，不用改 compose 文件**：如果检查发现 8000 或 5433 在 VPS 上已被占用，
  只改 `.env` 里的 `API_PORT` / `POSTGRES_PORT` 这两个值即可（例如改成 8001 / 5434），
  `docker-compose.yml` 不用动。同理，若项目名、网络名、数据卷名与 VPS 上已有的重名，
  只改 `.env` 里的 `COMPOSE_PROJECT_NAME` / `NETWORK_NAME` / `VOLUME_NAME`。
  绝不占用 1241（ArcReel）/ 3001（FreeLLMAPI）。

## 种子数据

来源：`seed_data.json` 由 node 从前端 `miniprogram/utils/mock.js` 完整导出（部署时不需要 node），
`seed.py` 按主键幂等灌入，可反复执行，结束打印各表新增/跳过数量。

覆盖的表：users、friendships（u1 的 8 位好友，双向）、merchants（固定 m1 湖畔老李钓场）、
merchant_applications（星河湾夜钓场/王老板、望月湖垂钓基地/陈老板，两条待审核，与前端平台页默认数据一致）、
venues、ponds、venue_spots、wild_spots、fish_reports、posts、comments、competitions、
competition_groups、competition_entries、scores、appeals、clubs、club_members、products、
product_orders、customers、stocking_records、ledger_entries、staff、bookings。
未 seed：memberships（mock 无会员等级数据）、post_likes（按约定不灌入）、
club_applications（空表，平台审核时再产生）。

mock 里 `chatData` 含 `Date.now()`，导出时就是数字，直接保留，未灌入数据库（私信不在 v1 后端范围）；
`tides` / `weather` 是前端静态演示数据，未灌入数据库——真实天气/潮汐走 QWeather，见下。

## 关键设计

- **字符串主键**：全部 String(36)，默认 uuid4 hex；种子数据直接用 mock 的字符串 id。
- **商户隔离**：商户侧查询一律按 `merchant_id` 过滤（dashboard 的预约/钓位经 Venue 归属到商户）。
- **visibility 可见性**：public 公开只显示区域（area），精确位置不返回；friends 仅好友可见、private 仅自己可见，
  且主人本人恒可见；`services/visibility.py` 的 `can_view` / `get_friend_ids` / `serialize_wild_spot` 是唯一判断口。
- **线下收款红线**：绝无微信支付、在线支付、代收货款逻辑；收款只有线下登记（`register_payment` 只写一条 PaymentRecord，
  method 如“线下微信”/“线下现金”）。
- **成绩追加式留痕**：`record_score` 只追加新 Score，不覆盖旧记录；`scores_locked` 后录分报 403，
  改分只能走 `handle_appeal` 申诉复核（同样追加一条 note='申诉复核' 的成绩）。
- **预约写回钓位状态**：建单时钓位必须是“空闲”否则 409，建单后同一事务内把钓位写回“已预约”；
  取消时若钓位仍是“已预约”则恢复“空闲”；纯人数订单（无 spot_id）不占钓位。
- **分组抽签**：报名按创建时间顺序轮流分进已有分组；无分组时按比赛 JSON 字段的 groups 列表新建，默认 A组/B组。

## 环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| ENV | dev | dev 时登录不校验密码（种子用户 password_hash 为空） |
| API_PORT | 8000 | API 对外端口 |
| POSTGRES_PORT | 5433 | Postgres 本机映射端口（仅 127.0.0.1） |
| POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_DB | diaoyouquan / change-me / diaoyouquan | 数据库凭据，生产务必改掉 |
| DATABASE_URL | postgresql+psycopg2://diaoyouquan:change-me@db:5432/diaoyouquan | SQLAlchemy 连接串 |
| JWT_SECRET | change-me-in-production | 生产务必改掉 |
| WECHAT_APPID / WECHAT_SECRET | （空） | 微信登录用；未配置时登录接口返回 503，不编造数据 |
| QWEATHER_KEY | （空） | 天气/潮汐用；未配置时返回 503，不编造数据 |
| COMPOSE_PROJECT_NAME | diaoyouquan | Compose 项目名；VPS 上重名时只改 `.env` |
| NETWORK_NAME | diaoyouquan-net | 独立 Docker 网络名；VPS 上重名时只改 `.env` |
| VOLUME_NAME | diaoyouquan-pgdata | Postgres 数据卷名；VPS 上重名时只改 `.env` |

## API 概览（规划，路由由 api/v1 同事按 services 签名实现）

基础路径 `/api/v1`，接口文档见 `/docs`：

- `auth`：微信登录（需真实 WECHAT_APPID/SECRET）、dev 登录、刷新 token
- `users`：用户信息、好友（`Friendship`）、我的申请
- `merchants`：商户入驻申请、商户工作台、平台审核（商户入驻 / 俱乐部申请）
- `venues`：钓场、鱼塘、钓位（含空闲状态）
- `wild-spots`：野钓钓位分享、鱼获报告（visibility 过滤）
- `posts`：动态、评论、点赞
- `bookings`：预约创建 / 取消、线下收款登记（`register_payment`）
- `competitions`：比赛、报名、分组抽签、成绩录入、排名、申诉
- `clubs`：俱乐部、成员、申请
- `products`：商品、商品订单（到店自提）、线下收款登记
- `finance`：客户、会员、放鱼记录、账本、员工、经营看板（`get_dashboard`）
- `tools`：天气、潮汐（需 QWEATHER_KEY，未配置返回 503）

## 未做 / 下一步

- Vue 管理后台仍是占位（`admin/` 只有 README），不在本次交付内。
- 小程序尚未接线，仍用 mock 数据。接线需要 HTTPS 域名 443 + ICP 备案，不能用 IP 直连。
- **部署到 lao 的 VPS**：按上文“部署到 VPS”一节走——先跑只读检查脚本发回输出、确认无冲突后再启动；
  部署隔离要求：Compose 项目名、网络、数据卷都经 `.env` 配置（默认 `diaoyouquan` / `diaoyouquan-net` / `diaoyouquan-pgdata`）；
  API 默认 8000，Postgres 只映射 `127.0.0.1:5433`；端口、项目名、网络名、卷名冲突时只改 `.env`，不用改 compose 文件；
  绝不占用 1241（ArcReel）/ 3001（FreeLLMAPI），绝不碰 ArcReel / FreeLLMAPI / Hermes。
- 微信登录需要真实 WECHAT_APPID / WECHAT_SECRET，天气/潮汐需要 QWEATHER_KEY，未配置返回 503。
- 数据库迁移（Alembic）后续再接，目前启动时 `Base.metadata.create_all` 建表。
- 本机没有 docker，`docker compose config` 未校验；本文档不声称已校验通过。
  同样，`seed.py` 尚未在真实数据库上跑通验证（本机无 Postgres / Docker，只做了语法检查与 JSON 解析检查；
  models 同事的表已就位，待有数据库环境时跑一遍 `python seed.py` 验证灌入）。

## 自己在 VPS 上部署（一键脚本）

如果助手暂时连不上 VPS（出站 SSH 权限未开），也可以自己在 VPS 上跑，三个命令：

```bash
# 1. 把项目传到 VPS，解压到 /home/ubuntu/diaoyouquan/（里面要有 backend/）
# 2. 只读检查（不装软件、不改配置、不停容器），把输出发给助手确认资源和端口
cd /home/ubuntu/diaoyouquan/backend && bash check-vps.sh

# 3. 一键部署：生成 .env（首次，随机密码）-> docker compose up -> 等待 /health -> 灌种子数据
bash deploy-vps.sh
# 完成后浏览器打开 http://<VPS-IP>:8000/docs 试接口
```

说明：部署只动 `/home/ubuntu/diaoyouquan/` 这一个目录和 `diaoyouquan` 自己的容器/网络/数据卷，不动 ArcReel、FreeLLMAPI、Hermes，不碰 1241/3001。`.env` 里 `ENV=dev` 仅供测试（开 dev 登录），正式对外前改成 `ENV=prod` 并配好微信 AppID/Secret、QWeather Key。

## 2026-11-30 VPS 实测修复（部署后记）

部署到 lao 的 Ubuntu VPS（43.166.178.205，`/home/ubuntu/diaoyouquan/`）时实测抓出两个 bug，本地 SQLite 冒烟测试没发现，均已修：

1. **容器反复重启**：`app/core/config.py` 的 Settings 不认多余环境变量。docker compose 的 `env_file` 会把 `.env` 里所有变量（含仅供 compose 插值的 `POSTGRES_USER/PASSWORD/DB`、`COMPOSE_PROJECT_NAME` 等）都注入 api 容器，pydantic 报 `ValidationError: Extra inputs are not permitted`，容器重启循环。修：`SettingsConfigDict(env_file=".env", extra="ignore")`。
2. **种子数据外键报错**：`seed.py` 把父子行放在同一个 flush 里，模型只有 ForeignKey、没有 relationship()，且 SessionLocal 用 `autoflush=False`，flush 时不保证按依赖顺序写入；Postgres 强制外键，`ponds` 先于 `venues` 写入报 `ForeignKeyViolation`。SQLite 默认不强制外键，所以本地没发现。修：`_insert` 里逐条 flush（父行在代码顺序上总在子行之前）。已用 `PRAGMA foreign_keys=ON` 在本地复现并验证：全量种子 + 二次执行幂等均通过。

部署后实测（走服务器本机 localhost）：/health 正常、/docs 200、74 条路径；钓场 8、野钓位 8、动态 10、比赛 6、驾驶舱聚合正常；预约全流程：下单 201（价格从钓位自动取 80）→ 钓位变“已预约” → 重复下单 409 → 取消后钓位恢复“空闲”。

注意：下单接口按 `spot_id` 找钓位、取价格，只传 `spot_no` 会报 422“缺少价格”——小程序接线时必须从钓场详情里取 `spot_id` 传过去。

公网访问：服务器本机与内网地址可访问；公网 `http://43.166.178.205:8000` 打不开是腾讯云安全组没放行 8000 端口（主机防火墙没拦），需在腾讯云控制台给这台实例的安全组加一条入方向规则：TCP 8000，来源 0.0.0.0/0。

## 微信云托管（MySQL）部署（2026-12-02）

- 后端同时支持 PostgreSQL（VPS）和 MySQL（云托管自带库）：`DATABASE_URL` 用
  `mysql+pymysql://...` 即可，`requirements.txt` 已含 `pymysql`。
- 模型只用通用 SQLAlchemy 类型（String 均带长度、通用 JSON、无 PG 专属类型），
  `ilike` 在 MySQL 下按 LIKE 执行；已在 MariaDB 10.11 上实测通过：
  建表、首启自动灌种子（users 10 / venues 8 / venue_spots 68 / posts 10 /
  competitions 6）、dev-login、下单 201、重复下单 409、排行榜搜索均正常。
- 首启且 `users` 表为空时自动执行 `seed.main()`（幂等）；已有数据时跳过。
  云托管上必须设 `ENV=prod`，否则 dev-login 入口会开着。
- 部署步骤见 `CLOUDHOSTING.md`；打包上传只用本目录（不要含 `.venv`、`__pycache__`、`.env`）。
