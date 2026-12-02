# 钓友圈 v2 — 前后端接线（API 版）

后端已在 VPS 上跑通（2026-11-30 16:40 lao 手机打开 `http://43.166.178.205:8000/docs` 验证通过）。
本版把小程序从 mock 数据接到真接口，**不需要域名、不需要备案**就能在开发者工具里测通全流程。

## 怎么测（开发者工具）

1. 解压本包，用微信开发者工具导入 `miniprogram/`（测试号 AppID 即可）。
2. **关键一步**：右上角「详情」→「本地设置」→ 勾选
   「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」。
   不勾的话，`http://43.166.178.205:8000` 会被域名白名单拦住，小程序会静默用回 mock 数据。
3. 编译运行。启动时自动调 `POST /auth/dev-login`（昵称“钓友老陈”，种子用户 u1，平台管理员），
   再拉取全部数据覆盖 `globalData`。切到「钓场」「钓点」「比赛」等页看到的就是服务器上的真数据。
4. 下单验证：钓场详情 → 预约 → 选一个空闲钓位下单。
   成功会提示「预约已同步到服务器」；再用同一个钓位下一次单，后端会 409 拦住。
   我的预约里会出现服务端订单号（`BK…` 是本地号，服务端返回的是 UUID）。
5. 发布验证：首页发布一条动态 / 一个钓位，提示「已同步到服务器」即写入后端了。

## 改了什么（相对 v2 原包）

| 文件 | 改动 |
|---|---|
| `miniprogram/utils/api.js`（新增） | 接线层：dev-login、请求封装（401 自动重登）、snake_case→mock 形状的 adapter、`syncAll` 全量同步、createBooking / createPost / createWildSpot / submitMerchantApplication / getDashboard |
| `miniprogram/app.js` | 启动后调 `api.syncAll`，真数据覆盖 `globalData`；失败保留 mock。`globalData.apiStatus` 为 `api` / `partial` / `mock` |
| `miniprogram/pages/booking/create/create.js` | 下单先调后端（必须传 `spot_id`，后端按钓位取价）；失败回落本地保存 |
| `miniprogram/pages/home/publish/publish.js` | 发布动态/钓位先调后端，成功用服务端 id；失败仍本地发布 |

其他 30 多个页面**一行没改**：它们都读 `app.globalData`，启动同步后自动变成真数据。
一键回退：把 `utils/api.js` 里的 `USE_API` 改成 `false`，即恢复纯 mock。

## 实测结果（2026-11-30，本地 SQLite 镜像后端 + 真实种子数据）

`syncAll` 12 个集合全部成功、0 失败：
钓场 8（含鱼塘钓位）、野钓位 8（含鱼情报告）、动态 10（含评论）、预约 8（我的+商户去重合并）、
比赛 6、俱乐部 4、会员 8、放鱼 8、账本 14、员工 5、商品 12、商户看板 1。
看板数字与 VPS 实测一致：今日预约 2、空余钓位 44、本月收入 13440。
下单：新建订单成功（201，价格 80）；同一钓位重复下单被 409 正确拦住。
新建动态、新建野钓位均成功。

说明：
- 俱乐部是 4 不是 5：后端列表默认只返回状态“已通过”的，`cl4` 待审核被过滤，属正常行为。
- `globalData` 里的 `myPosts`、`friends`、`chatData`、天气潮汐仍是 mock（后端 v1 没有这些接口，见下）。

## 2026-11-30 晚：塘主申请闭环已接线（本包相对接线版新增）

申请页提交、我的申请、平台审核三处都已接真接口，申请 → 平台审核 → 进入工作台全通：

| 文件 | 改动 |
|---|---|
| `miniprogram/utils/api.js` | 新增 `listMyApplications`（GET /merchants/applications/me）、`listMerchantApplications`（GET /platform/merchant-applications，需管理员）、`approveMerchantApplication` / `rejectMerchantApplication`（POST /platform/merchant-applications/{id}/approve|reject）、`adaptMerchantApplication`；`submitMerchantApplication` 现在也传 `proof_uploaded` |
| `miniprogram/pages/merchant/apply/apply.js` | 提交先调后端，成功把服务端 id 存进本地记录（去重和刷新状态靠它），失败回落本地保存并提示“仅本地，未同步”；“我的申请”以服务端状态为准，本地未同步的申请一并显示 |
| `miniprogram/pages/merchant/platform/platform.js` | 审核列表以服务端为准（申请页提交的就在里面；种子数据里原有的两条演示申请也在服务端，所以仍会显示）；通过/拒绝先调服务端接口，成功才改状态，失败不改状态并提示重试；通过时后端还会给申请人自动建一个商户 |

行为说明：
- 平台页“通过”后，申请人在申请页“我的申请”里会看到“已通过”，点“进入商户工作台”即可。
- 仍是开发模式登录（dev-login，种子用户 u1，平台管理员），所以平台审核接口能直接调通；正式上线换微信登录后，平台审核仍需管理员身份。
- 其余写操作（比赛报名计分等）仍走本地 mock，不在本次范围。

实测（2026-11-30 21:18，本地 SQLite 镜像后端 + 真实种子数据，VPS 直连写接口被本机出口限制挡住，故用本地镜像验）：
提交 201（状态“待审核”，applicant_user_id=u1）→ /me 查到它 → 平台列表查到它（共 3 条，含种子里的两条演示申请）→ 通过 → 状态“已通过”，并自动新建商户（u1 名下）→ 另一条测试申请拒绝 → “已拒绝”。测试数据只在本地镜像库，不在 VPS 上。
测试方法同上：导入 `miniprogram/`，勾选“不校验合法域名”，申请页提交一个测试申请，再切平台管理页通过它，回申请页看状态。

## 2026-12-01：比赛报名 / 计分 / 申诉 / 锁定已接线（本包相对申请闭环版新增）

比赛是钓友圈的另一条主线，这次把“报名 → 计分 → 排名 → 申诉 → 锁定”整条线接通了：

| 文件 | 改动 |
|---|---|
| `miniprogram/utils/api.js` | 新增 `adaptCompetitionEntry` / `adaptScore` / `adaptAppeal` / `adaptCompetitionDetail`，`getCompetitionDetail`（GET /competitions/{id}）、`signupCompetition`（POST /entries）、`submitScore`（POST /scores）、`submitAppeal`（POST /appeals）、`lockCompetition`（POST /lock）；`syncAll` 的比赛集合现在逐个比赛调详情补报名/成绩/申诉（列表接口本身不带这些，之前同步后比赛页只有空壳），失败单个比赛退回列表形状；`adaptCompetition` 增加 `scoresLocked` |
| `miniprogram/pages/competition/detail/detail.js` | 报名先调服务端，成功用服务端报名（服务端发参赛号），失败回落本地 |
| `miniprogram/pages/competition/score/score.js` | 录成绩先调服务端，成功用服务端成绩，失败回落本地；锁定判断增加 `scoresLocked` |
| `miniprogram/pages/competition/ranking/ranking.js` | 申诉先调服务端（选的是真实报名），锁定先调服务端；锁定判断增加 `scoresLocked` |

行为说明：
- 报名：c1 周末鲫鱼挑战赛（报名中，60 人上限、已报 42）这类比赛点报名即可；名额满了后端 409，页面回落本地。**新报名在服务端暂无分组**（分组抽签接口未接），详情页“分组抽签结果”里看不到他，但报名已生效，计分页能选到他；抽签后才有分组。
- 计分：进行中的 c3 碧波湾海鲈路亚公开赛（e8 湖畔老李等 4 人）可直接录成绩；成绩是追加式留痕，详情只取每人最新一条，所以重复录分会覆盖显示。**锁定是单向的，没有解锁接口**——测锁定请最后测，选一个不在意的比赛；锁定后该比赛再录分会被 403 拦住，只能走申诉复核。
- 排名：排名页是本地按 `comp.scores` 现算的，同步后拿到的是服务端真实成绩，排名与服务端 `/ranking` 一致（已核对）。
- 申诉：排名页申诉选选手、填理由，先调服务端；详情页的申诉没选选手（entryId 为空），仍走本地，未接。
- 显示细节：服务端新成绩的 `recorded_by` 是 dev 登录用户 id `u1`，前端统一显示“裁判老张”；种子成绩的裁判名（裁判老张/裁判老李）原样保留。成绩时间显示用本地填表时间（服务端存的是 UTC）。
- 未接的还剩：分组抽签、签到、发布比赛、商户预约确认/取消、放鱼/账本/会员/员工/商品等商户写操作、好友/私信、图片上传、天气潮汐、微信登录。

实测（2026-12-01，本地 SQLite 镜像后端 + 真实种子数据，VPS 直连写接口被本机出口限制挡住，故用本地镜像验；另用 node + wx 桩直接跑了真实 `api.js` 的 `syncAll` 全流程）：
- `syncAll` 12 个集合全部成功、0 失败；比赛详情已含报名/成绩/申诉（c1 6 条报名含 curl 测试报名的钓友老陈，c3 3 条成绩）。
- 报名：POST /competitions/c1/entries 201（参赛号 43，registered 42→43，group 为空，符合“未抽签无分组”）。
- 计分：POST /competitions/c3/scores（e8，20.5kg）201；详情再查 e8 最新成绩就是 20.5；/ranking 验算 e8 升到第 1。
- 申诉：POST /competitions/c3/appeals 201（状态“待处理”）。
- 锁定：POST /competitions/c5/lock 后 `scores_locked=true`、status 仍是“报名中”（所以前端用 status + scoresLocked 双条件判锁定）；锁定后录分 403“成绩已锁定，请走申诉复核”。
- 边界：名额已满的 c4 报名返回 409；本地临时报名 id（'e'+时间戳）在服务端不存在，VPS 的 Postgres 会报外键错、页面回落本地（本地 SQLite 镜像因不强制外键会返回 201，仅作演示参考，不是 VPS 行为）。
测试方法同上：导入 `miniprogram/`，勾选“不校验合法域名”，按下面四步验。

测试步骤（开发者工具，勾“不校验合法域名”）：
1. 报名：比赛 → 周末鲫鱼挑战赛（c1，报名中）→ 点报名，应提示“报名已同步到服务器”，报名人数 42→43；再进详情，报名列表里有“钓友老陈 43号”，分组里暂无他（未抽签，正常）。
2. 计分：比赛 → 碧波湾海鲈路亚公开赛（c3，进行中）→ 计分 → 选“08号 湖畔老李”填总重提交，应提示“成绩已同步到服务器”；再看排名，他应排第 1。
3. 申诉：排名页 → 选一位选手、填申诉理由提交，应提示“申诉已同步到服务器”。
4. 锁定（可选、单向）：排名页点“🔒 锁定成绩”前想清楚——没有解锁接口，锁了该比赛就不能再录分。建议最后测，选一个不在意的比赛。

## 已知缺口（不在本次接线范围）

1. **动态图片**：后端 Post 不存图片，同步后动态只剩 emoji 占位图；真图需接上传接口（后端有 uploads 目录，暂无上传路由）。
2. **好友/私信**：后端 v1 没有好友与聊天接口，仍用 mock。
3. **天气/潮汐**：无 QWeather KEY 时 `/tools/weather`、`/tools/tide` 返回 503，工具页仍用 mock 示例数据。
4. **微信登录**：`WECHAT_APPID` / `WECHAT_SECRET` 未配时 `/auth/wechat-login` 返回 503；
   上线前在 VPS 的 `.env` 配好后，把 `api.js` 的 `login` 换成 `wx.login` + code。
5. **商户入驻申请、比赛报名/计分/申诉/锁定已接线**（见上两节）；分组抽签、签到、发布比赛、详情页申诉、商户预约确认/取消、放鱼/账本/会员/员工/商品等写操作仍走本地 mock。
6. **dev-login 仅 ENV=dev 可用**：VPS 上改成 `ENV=prod` 后小程序登录会 404，必须先接好微信登录。
7. 后端 Venue 表没有 `fish` 字段：鱼种按钓场 id 从种子数据补（`api.js` 的 `FISH_BY_VENUE`），新建钓场暂无鱼种。

## 正式上线路径（免费域名走不通的原因）

- 免费域名（.tk/.ml 等）已停，剩下的境外免费域名备不了案，小程序请求域名必须是已备案的 HTTPS 域名。
- 便宜域名（.top/.xyz 首年几块钱）也备不了：备案要求服务器在大陆，这台 VPS 在北美。
- 上线走**微信云托管**：免域名、免备案，自带 `https://xxx.run.weixinapp.com` 域名；
  后端是 Docker 里的 FastAPI，可直接部署。首个环境送 1 个月免费额度，之后按量计费（以开通时页面为准）。

## 2026-12-02：已改成微信云托管（本包相对比赛接线版新增）

后端已在云托管上跑通（环境 `prod-d8gg09ax38dbe8d1d`，服务 `diaoyouquan`，
公网域名 `https://diaoyuquan-358197-13-1547650436.sh.run.tcloudbase.com/`，
`/health` 通，`/api/v1/venues/` 返回 8 个钓场；云上 `ENV=prod`）。
本包把小程序的默认通道从 VPS 改成云托管，VPS 保留作回落。

| 文件 | 改动 |
|---|---|
| `miniprogram/utils/api.js` | 新增 `USE_CLOUD = true` 总开关（`USE_API = false` 仍可一键回退纯 mock）；`request()` 双传输层：优先 `wx.cloud.callContainer`（config.env=`prod-d8gg09ax38dbe8d1d`，header 带 `X-WX-SERVICE: diaoyouquan`），云失败自动回落 `wx.request` 走 VPS，本次会话内云失败后直走 VPS；两通道共用 401 自动重登；登录改成 `wx.login` 拿 code → `POST /auth/wechat-login`（走当前通道），失败时只有当前通道是 VPS 才试 dev-login，云上不试（`ENV=prod` 下 dev-login 固定 404）；都失败就无 token 继续（公开接口能用，需登录的接口回落本地 mock）；`globalData.apiStatus` 改成 `cloud` / `vps` / `partial` / `mock`（全通时是本次实际走的通道）；新增导出 `CLOUD_ENV` / `USE_CLOUD` / `getChannel()`，其余导出和 adapter 全部不变，VPS 地址没删 |
| `miniprogram/app.js` | `onLaunch` 里 `syncAll` 之前先 `wx.cloud.init({env:'prod-d8gg09ax38dbe8d1d', traceUser:true})`，try/catch 包住（wx.cloud 不存在或 init 失败就继续走 VPS 回落）；其余不动 |

行为说明：
- 用**绑定了 prod 环境的真实 AppID**时走云托管直连，不用勾“不校验合法域名”。
- 用**测试号 touristappid** 时云 init/调用会失败（测试号没绑云环境），自动回落 VPS，
  这是正常的、不是 bug；这时仍需勾选“不校验合法域名”，否则 VPS 请求会被域名白名单拦住。
- 云和 VPS 是两套后端、JWT 密钥不同，token 不能混用；通道切换后第一次请求会 401，
  登录流程会自动拿当前通道的 token，不用管。
- **微信登录**要等云服务上配好 `WECHAT_APPID` / `WECHAT_SECRET` 环境变量（现在是空，
  调登录会 503）：云托管控制台 → 服务设置 → 环境变量，填这两项；
  AppID/AppSecret 在 `mp.weixin.qq.com` → 开发管理 → 开发者 ID 里拿。
  配好之前：云通道下登录失败、无 token，公开接口（钓场列表等）能用，需登录的
  接口（下单、发布、报名等）回落本地 mock；切到 VPS 通道时自动退回 dev-login。
- 云上 dev-login 不可用（`ENV=prod`，404 是设计如此，不是 bug）。
- `callContainer` 不支持文件上传（本小程序目前没用到上传；以后接图片上传要走对象存储）。
- 云通道一旦失败，本次会话内直走 VPS（锁存），重启小程序后重新试云。

实测（2026-12-02，node + 伪造 wx 跑真实 `api.js`，33 项全通过；未在开发者工具里跑——
云通道真机验证靠下面三步）：
- 云调用成功：callContainer 带 `X-WX-SERVICE: diaoyouquan`、env=prod、path 带 `/api/v1` 前缀，
  不调 wx.request，通道记为 cloud。
- 云调用失败 → 回落 VPS 拿到数据，通道记为 vps；第二次请求直走 VPS（云只试一次）。
- 微信登录 503 → VPS 上 dev-login 成功拿到 token 并存入；云通道可用时微信登录 503 则
  login 直接 resolve(null)、不试 dev-login、无 token 存入。
- 无 token 继续：login 失败后公开接口仍走云通道返回数据。
- 云上 401 → 微信登录重登后同一通道重试成功，全程未回落 VPS。
- syncAll 全流程：云通道 12 集合 0 失败、`apiStatus=cloud`；VPS 通道 12 集合 0 失败、`apiStatus=vps`。

## v2.2（2026-12-02）：地图、定位天气、登录退出、商户隔离、图片放大、点赞接后端

六项改动（用户 2026-12-02 22:27 的 DevTools 反馈）：

1. **地图**：钓点页（pages/home/spots/spots）顶部加 `<map>`，野钓点 + 钓场两种标记；禁钓区 🚫 / 私人水域 🔒 在标题和气泡上区分，点标记进详情页；“回到我的位置”按钮（wx.getLocation gcj02 + moveToLocation）。app.json 补了 `scope.userLocation` 权限说明。
2. **定位天气**：工具页（pages/home/tools/tools）先 wx.getLocation(gcj02) 再显示天气；后端 GET /tools/weather 扩展为 city/location 二选一（`?location=lng,lat`，两个都不给 400，格式错 400）；无 QWeather KEY 时 503，前端兜底 mock（对上定位城市就显示它，对不上默认厦门并注明“演示数据”）；“定位”按钮可重新定位，城市切换保留。
3. **登录/退出**：我的页（pages/profile/index/index）顶部登录状态区；已登录显示头像昵称 + “退出登录”（清 token）；未登录显示“登录”按钮（走 api.js 现成 login：云通道微信真登录，VPS 通道 dev-login 兜底）。
4. **商户隔离**：新增 GET /api/v1/merchant/venues（只返回当前商户的钓场，含 ponds；venueOwner 按登录账号，admin 传 `?merchant_id=`）；商户工作台（驾驶舱/钓场/预约/会员/放鱼/账本/员工/报表/商品/活动）一律只显示自家钓场；mock 模式按 ownerId 过滤（m1→u5，m2→u6）。种子数据变化：新增商户 m2（owner u6 爆护小能手），钓场 v1–v4 归 m1、v5–v8 归 m2；u6 改为 venueOwner。驾驶舱 m1 新数（本地实测）：free_spots 24（原来 44，因为只算自家 4 个钓场）。
5. **图片放大**：util.previewImages(current, urls) 通用辅助；动态图片（post-card，用户实拍图 type file）、商品图点开放大。mock 动态是 emoji 占位图，打不开是正常的；钓点/钓场详情页没有真实图片，未造假图。
6. **点赞接后端**：api.likePost/unlikePost 调 POST/DELETE /posts/{id}/like；首页点赞先调接口，成功用服务端 likes/liked 更新，失败回滚并 toast；mock/无网络保持本地切换。后端点赞幂等：重复点赞不重复加，重复取消不重复减。

**经纬度全链路**：后端 venues/wild_spots 表新增 latitude/longitude（Float，可空），mock/seed 已补 16 个坐标（gcj02）；野钓钓位的列表序列化也补了坐标（之前手写 serializer 漏了）。**发版前必须先在云数据库执行 `backend/migrations/v2.2_add_coordinates.sql`**（两条 ALTER TABLE）：线上表已存在，create_all 不会加列；不执行也不报错，只是接口返回的坐标为空，前端自动用 mock 同 id 坐标兜底。另：WildSpotCreate/Update 也接受 latitude/longitude（发布钓位可带坐标）。另修一个 v1 就有的潜 bug：GET /bookings/ 用户态过滤写成了不存在的 `Booking.user_id`，改为 `Booking.customer_id`（原来直接 500，现在返回本人预约）。

**后端发版方式**：后端改动已推 GitHub main，流水线自动构建新版本，用户在控制台点发布即生效；同时别忘了先执行上面的迁移 SQL。预约仍传 spot_id（后端只认 spot_id）。

**怎么测（DevTools，云托管包）**：
1. 地图：进“钓点”页，地图上有野钓点和钓场两种标记，禁钓区有 🚫 提示，点标记进详情，点“回到我的位置”地图回到定位点。
2. 定位天气：进“工具”页，允许定位后显示定位城市的天气；拒绝授权或无 KEY 时显示“演示数据”。
3. 登录退出：“我的”页点登录（微信真登录），登上后显示昵称头像，点“退出登录”回到未登录。
4. 商户隔离：用 湖畔老李（u5，dev-login 昵称登录）进工作台，只看到 v1–v4；换 爆护小能手（u6）只看到 v5–v8；管理员（钓友老陈 u1）看全部不受影响。
5. 图片放大：动态里的实拍图、商品图点开能放大滑动。
6. 点赞：首页动态点赞，数字跟着服务端变，刷新后还在；断网时本地切换。

**本地验证（2026-12-02，SQLite 镜像，全部通过）**：43 个 JS node --check 全过；41 个 JSON 全过；37 页跳转目标 + wxml 处理函数全过；后端 102 条路由（101 + GET /merchant/venues）；钓场 8 个、野钓点 8 个全部带坐标；商户隔离 u5→v1–v4、u6→v5–v8、互不重叠，admin 无 merchant_id 403、带参各回各的；点赞 128→129（幂等）→128；天气无参/坏 location 400、无 KEY 503（city 和 location 都一样）；预约 201、重复 409、取消 200、钓位恢复空闲；GET /bookings/ 用户态 200。未验证：开发者工具编译/真机（地图渲染、定位授权弹窗、登录端到端、图片放大手势）、QWeather 有 KEY 时的 location 透传。

## v2.3（2026-12-03）：发布三分流、图片上传、管理员最高权限、小程序改名 + 点赞/图片放大复核

四项改动（用户 2026-12-03 04:21“还有之前提到的一起改”，三组并行做完合并；改名是 04:34 刚确认后协调员补做的第四项）：

1. **发布三分流（A 组）**：发布页（pages/home/publish/publish）先选类型再进表单，三路互不干扰。① 发动态：正文 + 最多 3 张本地图，可选谁可以看；② 发布新钓位：进页即 wx.getLocation（gcj02）取当前真实定位自动填经纬度（不选已有钓场），可附钓位照片；③ 发布新钓场：填新钓场表单 → POST /venue-applications/ 提交平台审核，待审时不进钓场列表，通过后才进列表。新增后端 5 条路由：POST/GET /venue-applications/、GET /venue-applications/{id}、POST /platform/venue-applications/{id}/approve|reject；审批在 platform.py 里，与商户/俱乐部审批放一起。通过只建 Venue（merchant_id/owner_id 均为 null），不建商户、不改提交人 role；重复审批 409。
2. **图片上传（B 组）**：新增 POST /api/v1/uploads/（multipart，字段名 file；只收 image/*，扩展名白名单 jpg/jpeg/png/webp/gif；单张上限 5 MiB，超了 413；文件名 uuid 重命名防穿越）。返回 `{"url": "/uploads/<uuid>.ext"}`，前端 uploadImages（utils/api.js）按上传通道拼成完整地址再写进动态/钓位/钓场的 images；钓场环境图由塘主在商户端上传（uploadVenuePhoto → PATCH /venues/{id}），钓位图由钓友发布时附照片。venues/wild_spots/posts 各加 images（JSON，可空）列。动态详情、钓场/钓位详情页加了真图展示；adaptPost 把真图透传成 type 'file'，post-card 只对 type 'file' 的图调 wx.previewImage，emoji 占位图不触发。
3. **管理员最高权限（C 组）**：后端各 DELETE/PATCH 加 admin 放行——管理员可删任意钓场/野钓点/动态/商品、可改任意动态/钓场/商品/钓位；普通用户删他人动态/钓位仍 403，塘主删别家钓场仍 403。删钓场前有预检：未完成预约 / 已有比赛 / 已有商品 / 已有放鱼记录 / 已有员工关联时返回 409 明示（文案里点名原因），其余未预见的关联引用由 IntegrityError 兜底转 409。平台管理页（pages/merchant/platform/platform）加“数据管理”区（钓场/野钓点/动态/商品四类列表，可改可删）与“新钓场申请审核”入口（→ venue-apps 页，可通过/拒绝）。
4. **小程序改名（协调员补做，04:34 确认）**：改的是小程序里面首页显示的标题，不是微信平台账号名。后端 platform_settings 键值表存 app_name（默认“钓友圈”，模型 backend/app/models/settings.py，迁移 SQL 见下）；新增 2 条路由：GET /platform/settings 公开读（未登录也能读）、PUT /platform/settings 仅管理员（空名 400、超 20 字 400）。前端 app.js 的 globalData.appName 默认“钓友圈”，onLaunch 读配置并 wx.setNavigationBarTitle，读不到/失败时回默认；首页标题改成 `{{appName}}` 动态（loadData 时从 globalData 取）；平台管理页新增“平台设置”区（输入框 + 保存，调 api.updateAppName，保存后即时同步导航栏标题与 globalData）。app.json 的 navigationBarTitleText 保留“钓友圈”作默认值；project.config.json 与微信平台账号名没动。**改名不需要重新发布小程序**：前端每次启动都读 GET /platform/settings，改完下次启动即生效。

**另补（协调员）**：首页点赞未登录时弹 toast“请先登录”并 switchTab 到我的页，不再静默本地假切换；已登录仍走后端，成功用服务端 likes/liked 更新，失败回滚。

**图片存在哪（重要）**：文件只存在后端容器本地 `backend/uploads/`（settings.UPLOAD_DIR），云托管重新部署 / 容器重建后文件会丢失，images 里的 URL 会变死链。正式方案是接腾讯云 COS 再把 url 换成 COS 地址，上传接口返回口径（`{"url": ...}`）届时不用变，前端不用改。当前就是本地盘，不要当作已接对象存储。

**管理员入口在哪**：平台管理页（我的 → 平台管理，需 admin 角色）——顶部“新钓场申请审核”进 venue-apps 页；下方“数据管理”区可查改删全部钓场/野钓点/动态/商品。商户入驻审核、俱乐部审核、申诉处理仍在同一页。

**怎么测（DevTools，云托管包）**：
1. 发布三分流：发布页切三种类型各发一条——动态出现在首页；新钓位用当前定位提交后在钓点页/地图上能看到且带坐标；新钓场提交后先在钓场列表里找不到，管理员在“新钓场申请审核”里通过后才出现，通过后提交人仍是普通钓友（没变成塘主）。
2. 图片上传：发动态时选一张真图，提交后动态里的图点开能放大滑动；塘主在商户端给自家钓场传环境图，详情页能看到；非图片/超 5 MiB 应被拒。
3. 管理员权限：用管理员账号删一个钓场/野钓点/动态/商品都能成功、改他人动态能成功；换普通账号删别人的内容应被拒；删一个已有预约/放鱼记录/员工的钓场应弹 409 并点名原因。
4. 点赞：未登录点首页动态的赞，应提示“请先登录”并跳到我的页、数字不动；登录后点赞数字跟着服务端变，刷新后还在。
5. 改名：管理员在平台管理页“平台设置”里改名保存，重启小程序后首页标题与导航栏标题都变成新名；普通用户调改名接口应被拒；改名不需要重新发布小程序。

**本地验证（2026-12-03，SQLite 镜像，全部通过）**：46 个 JS node --check 全过；42 个 JSON 全过；app.json 38 页文件齐全、tabBar 与 navigator 跳转目标全过、283 个 wxml 处理函数全过；后端 60 个 py 全部 py_compile；后端 110 条 /api/v1 路由（v2.2 的 102 + 新钓场申请 5 条 + 上传 1 条 + 平台设置 2 条）；新钓位带坐标 201 且列表带坐标；新钓场提交 201 待审核、待审不在列表、非管理员看申请列表 403、通过 200 进列表且 merchant/owner 为 null、提交人 role 不变、商户数不变、重复审批 409、拒绝 → 已拒绝；上传真图 201、GET 回 200 且字节一致、非图片 400、超 5 MiB 413、PATCH 钓场 images 后详情回显；管理员删钓场/野钓点/商品成功、改他人动态成功，普通用户删他人动态/钓位 403，塘主删别家钓场 403，有未完成预约/放鱼记录/员工关联/已有订单的钓场或商品删除返回 409 明示；预约 201、重复 409、商户取消 200、钓位回空闲；改名：GET /platform/settings 未登录 200 默认“钓友圈”、管理员 PUT 改名 200、改后 GET 读到新名、普通用户 PUT 403、空名/21 字 400、20 字边界通过；v2.2 回归：dev-login 成功，点赞 128→129 且刷新后仍在（fake-wx stub 跑真实 pages/home/index/index.js + utils/api.js：未登录 toast“请先登录”+ 跳我的页且数不变，已登录后端返回值更新，取消赞回落 129），商户隔离 u5→v1–v4、u6→v5–v8 互不重叠，钓点地图数据野钓点和钓场都带坐标；图片放大端到端：真图上传 → 挂动态 → adaptPost 渲染出 type 为 file 的真图 → 点 post-card 真图触发 wx.previewImage 且 current 与上传返回的完整 URL 完全一致，emoji 占位图不触发；改名端到端（fake-wx stub 跑真实 app.js + 首页 + 平台页）：启动读配置后导航栏标题与首页 data.appName 都变成新名，平台页改名保存后服务端、globalData、导航栏标题同步更新，读配置失败时回默认“钓友圈”。未验证：开发者工具编译/真机（定位授权弹窗、发布页三种表单手势、图片放大手势、真实上传拍照、改名在真机重启后生效）、IntegrityError 兜底分支在 SQLite 下触发不了（MySQL 上才走得到，未实测）。

**发版前必须先在云数据库（DMS，diaoyouquan 库）执行三个迁移 SQL，顺序不限（三个都只建表/加列，老数据不受影响），执行完再发布含 v2.3 后端的新版本**：
1. `backend/migrations/v2.3_venue_applications.sql`——建 venue_applications 新表（幂等，IF NOT EXISTS）。
2. `backend/migrations/v2.3_add_image_fields.sql`——给 venues / wild_spots / posts 各加 images（JSON，可空）列（MySQL 无 IF NOT EXISTS 形式的 ADD COLUMN，只执行一次；重复执行会报 Duplicate column name，可忽略或先查 information_schema 确认；不执行就发布新版本会 500，因为新版本一启动就读 images 列）。
3. `backend/migrations/v2.3_platform_settings.sql`——建 platform_settings 新表（幂等，IF NOT EXISTS；存 app_name，改名读配置生效，不执行就发布新版本会 500，因为 GET /platform/settings 一启动就读这张表）。
4. 另提醒：v2.2 的回填坐标 SQL（`backend/migrations/v2.2_backfill_coordinates.sql`，8 个钓场 + 8 个野钓点）仍未执行的话，线上老种子行的经纬度仍是 null，地图接口仍返回 null（前端自动用 mock 同 id 坐标兜底）。

**改名需求已实现（2026-12-03 04:34 确认，协调员补做，见上文第 4 项）**：小程序名称指小程序里面首页显示的标题（不是微信平台账号名），后端平台设置存 app_name，管理员在平台管理页改名，前端启动时读配置并设置导航栏标题 + 首页标题；project.config.json 的 projectname 与微信平台账号名不动。改名不需要重新发布小程序。
