// 钓友圈 v2 接线层：小程序 ↔ 后端（FastAPI），云托管优先、VPS 回落
// 主通道：微信云托管（环境 prod-d8gg09ax38dbe8d1d，服务 diaoyouquan），
//   小程序用 wx.cloud.callContainer 调，域名 https://diaoyouquan-358197-13-1547650436.sh.run.tcloudbase.com/
//   （2026-12-02 已验通：/health ok，/api/v1/venues/ 返回 8 个钓场）。
// 回落通道：VPS http://43.166.178.205:8000（2026-11-30 已在公网验通，/docs 可打开），
//   云通道不可用时自动走 VPS（比如开发者工具里用测试号，云环境没绑定，callContainer 会失败）。
// 用法（开发者工具）：真实 AppID（绑定了 prod 环境）时走云托管直连，不用勾“不校验合法域名”；
//   测试号 touristappid 时云 init/调用失败，自动回落 VPS，这时仍需勾选
//   “不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书”，
//   否则 wx.request 会被小程序域名白名单拦住，syncAll 会静默回落到本地 mock 数据。
// 登录：先 wx.login 拿 code → POST /auth/wechat-login；失败时只有当前通道是 VPS
//   才试 POST /auth/dev-login（昵称“钓友老陈”，即种子用户 u1，平台管理员）；
//   云上 ENV=prod，dev-login 固定 404，不要循环重试。都失败就无 token 继续，
//   公开接口能用，需登录的接口按现有逻辑回落本地 mock。
// 字段口径：后端返回 snake_case + 无图片/评论/鱼种等前端字段，adapter 在这里统一转成 mock.js 的形状，
//   各页面不用改读取逻辑；转不回来的字段见文件尾的“已知缺口”。
// 开关：USE_API = false 可一键回退纯 mock；USE_CLOUD = false 可强制只走 VPS。

var BASE_URL = 'http://43.166.178.205:8000/api/v1';
var API_PREFIX = '/api/v1';
var CLOUD_ENV = 'prod-d8gg09ax38dbe8d1d';
var CLOUD_SERVICE = 'diaoyouquan';
var USE_API = true;
var USE_CLOUD = true;
// 通道状态：云通道一旦失败，本次会话内直走 VPS，不再反复试云。
var cloudDown = false;
// 最近一次成功走的通道：'cloud' | 'vps'（供 globalData.apiStatus 用）。
var lastChannel = 'vps';
// 种子商户固定 id（seed.py：m1，湖畔老李）；当前登录用户是管理员，调商户接口时用 ?merchant_id=m1
var MERCHANT_ID = 'm1';
var DEV_NICKNAME = '钓友老陈';
var TOKEN_KEY = 'diaoyouquan_token';

// 后端 Venue 表没有 fish 字段；种子数据里的鱼种按钓场 id 补（与 mock.js / seed_data.json 一致）。
// 新建钓场没有这条映射时 fish 为空数组，钓场列表的鱼种筛选对它不生效。
var FISH_BY_VENUE = {
  v1: ['鲫鱼', '鲤鱼', '草鱼'],
  v2: ['鲫鱼', '草鱼'],
  v3: ['鲤鱼', '草鱼', '鲈鱼'],
  v4: ['鲈鱼', '黑鱼'],
  v5: ['鲫鱼', '鲤鱼'],
  v6: ['鲫鱼', '鲤鱼', '黑鱼'],
  v7: ['鲫鱼', '鲤鱼', '黑鱼'],
  v8: ['鲫鱼', '草鱼', '鲤鱼']
};

function getToken() {
  try { return wx.getStorageSync(TOKEN_KEY) || ''; } catch (e) { return ''; }
}

function setToken(t) {
  try { wx.setStorageSync(TOKEN_KEY, t); } catch (e) {}
}

// 退出登录：清掉 TOKEN_KEY 的存储；token 只存在 storage 里（getToken 每次现读），
// 本文件没有另外的内存 token 副本，所以清 storage 即清内存态。
function logout() {
  try {
    wx.removeStorageSync(TOKEN_KEY);
  } catch (e) {
    try { wx.setStorageSync(TOKEN_KEY, ''); } catch (e2) {}
  }
}

// ---------- 双传输层：云托管优先，失败回落 VPS ----------
// 注意：云和 VPS 是两套后端、JWT 密钥不同，token 不能混用。登录拿到的 token 只在
// 发它的那套后端上有效；通道切换后第一次请求会 401，登录流程会重新拿对应通道的 token。

function cloudAvailable() {
  return USE_CLOUD && !cloudDown && typeof wx !== 'undefined' &&
    wx.cloud && typeof wx.cloud.callContainer === 'function';
}

// 最近一次成功走的通道（'cloud' | 'vps'），供 globalData.apiStatus 用。
function getChannel() { return lastChannel; }

// 云托管调用：resolve 响应体；非 2xx 以带 statusCode 的 Error reject，
// 网络失败/超时直接 reject（request 层据此回落 VPS）。
// callContainer 不传 success/fail 时返回 Promise，解析结果 res.data；
// header 必须带 X-WX-SERVICE 指定服务名，否则平台不知道调哪个服务。
function requestCloud(path, method, data) {
  var p;
  try {
    p = wx.cloud.callContainer({
      config: { env: CLOUD_ENV },
      path: API_PREFIX + path,
      method: method || 'GET',
      header: {
        'content-type': 'application/json',
        'X-WX-SERVICE': CLOUD_SERVICE,
        Authorization: getToken() ? 'Bearer ' + getToken() : ''
      },
      data: data || {}
    });
  } catch (e) {
    return Promise.reject(e instanceof Error ? e : new Error('callContainer 调用失败 ' + path));
  }
  return Promise.resolve(p).then(function (res) {
    if (res && res.statusCode >= 200 && res.statusCode < 300) return res.data;
    var err = new Error('HTTP ' + (res && res.statusCode) + ' ' + path + ' ' + JSON.stringify(res && res.data));
    err.statusCode = res && res.statusCode;
    throw err;
  });
}

// VPS 调用：与原来 wx.request 的逻辑一致（401 以带 statusCode 的 Error reject）。
function requestVps(path, method, data) {
  return new Promise(function (resolve, reject) {
    wx.request({
      url: BASE_URL + path,
      method: method || 'GET',
      data: data || {},
      header: {
        'content-type': 'application/json',
        Authorization: getToken() ? 'Bearer ' + getToken() : ''
      },
      success: function (res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else {
          var err = new Error('HTTP ' + res.statusCode + ' ' + path + ' ' + JSON.stringify(res.data));
          err.statusCode = res.statusCode;
          reject(err);
        }
      },
      fail: function (err) {
        reject(new Error('请求失败 ' + path + ' ' + (err.errMsg || '')));
      }
    });
  });
}

// 单通道请求：只走指定通道；401 时在同一通道内重新登录后重试一次（不跨通道）。
function requestSingle(path, method, data, viaCloud, retried) {
  var p = viaCloud ? requestCloud(path, method, data) : requestVps(path, method, data);
  return p.then(function (d) {
    lastChannel = viaCloud ? 'cloud' : 'vps';
    return d;
  }, function (err) {
    if (err && err.statusCode === 401 && !retried) {
      // token 过期/换了通道：重新登录后在同一通道重试一次；登录失败（无 token）就不再重试
      return login().then(function (res) {
        if (!res || !res.access_token) throw err;
        return requestSingle(path, method, data, viaCloud, true);
      });
    }
    throw err;
  });
}

// 对外请求：优先云托管；云通道失败（网络/5xx/超时）回落 VPS 重试一次并记下，
// 本次会话后续请求直走 VPS。401 不是通道问题，不回落（由 requestSingle 内部处理）。
function request(path, method, data, retried) {
  var viaCloud = cloudAvailable();
  if (!viaCloud) return requestSingle(path, method, data, false, !!retried);
  return requestSingle(path, method, data, true, !!retried).then(null, function (err) {
    if (err && err.statusCode === 401) throw err;
    cloudDown = true;
    return requestSingle(path, method, data, false, !!retried);
  });
}

function wxLoginCode() {
  return new Promise(function (resolve, reject) {
    try {
      wx.login({
        success: function (res) {
          if (res && res.code) resolve(res.code);
          else reject(new Error('wx.login 无 code'));
        },
        fail: function (err) { reject(new Error('wx.login 失败 ' + (err && err.errMsg || ''))); }
      });
    } catch (e) { reject(e); }
  });
}

// 登录：先 wx.login 拿 code → POST /auth/wechat-login（走当前通道，单通道直调，
// 不跨通道回落——token 是通道专属的，另一套后端认不了）。
// 失败时只有当前通道是 VPS 才试 dev-login；云上 ENV=prod，dev-login 固定 404，不重试。
// 都失败就 resolve(null) 无 token 继续：公开接口能用，需登录的接口回落本地 mock。
// 注意：本函数永不 reject，syncAll 的 ensureLogin 失败分支因此基本走不到。
function login() {
  var viaCloud = cloudAvailable();
  return wxLoginCode().then(function (code) {
    return requestVia('/auth/wechat-login', 'POST', { code: code }, viaCloud);
  }).then(function (res) {
    if (res && res.access_token) { setToken(res.access_token); return res; }
    throw new Error('微信登录无 token');
  }).then(null, function (err) {
    if (!viaCloud) {
      return requestVia('/auth/dev-login', 'POST', { nickname: DEV_NICKNAME }, false).then(function (res) {
        if (res && res.access_token) { setToken(res.access_token); return res; }
        throw new Error('dev-login 无 token');
      });
    }
    throw err;
  }).then(function (res) { return res; }, function () { return null; });
}

// 单通道直调（登录内部用）：不回落、不做 401 重登，避免登录里套登录。
function requestVia(path, method, data, viaCloud) {
  var p = viaCloud ? requestCloud(path, method, data) : requestVps(path, method, data);
  return p.then(function (d) {
    lastChannel = viaCloud ? 'cloud' : 'vps';
    return d;
  });
}

function ensureLogin() {
  if (getToken()) return Promise.resolve();
  return login();
}

// ---------- adapters：后端 snake_case → 前端 mock 形状 ----------

function adaptVenue(v) {
  if (!v) return v;
  return {
    id: v.id,
    name: v.name,
    city: v.city,
    type: v.type,
    address: v.address,
    latitude: v.latitude == null ? null : v.latitude,
    longitude: v.longitude == null ? null : v.longitude,
    distance: v.distance,
    price: v.price,
    fish: FISH_BY_VENUE[v.id] || [],
    rating: v.rating,
    spotCount: v.spot_count,
    phone: v.phone,
    emoji: v.emoji || '🏞️',
    color: v.color || '#2E86C1',
    ownerId: v.owner_id,
    intro: v.intro,
    ponds: (v.ponds || []).map(function (p) {
      return {
        id: p.id,
        name: p.name,
        type: p.type,
        price: p.price,
        spots: (p.spots || []).map(function (s) {
          return { id: s.id, no: s.no, status: s.status, price: s.price };
        })
      };
    })
  };
}

function adaptWildSpot(s) {
  if (!s) return s;
  return {
    id: s.id,
    userId: s.user_id,
    name: s.name,
    waterType: s.water_type,
    city: s.city,
    area: s.area,
    exactLocation: s.exact_location,
    latitude: s.latitude == null ? null : s.latitude,
    longitude: s.longitude == null ? null : s.longitude,
    visibility: s.visibility,
    exactVisible: !!s.exact_visible,
    isBanned: !!s.is_banned,
    isPrivate: !!s.is_private,
    likes: s.likes,
    visits: s.visits,
    reports: [] // syncAll 里另调 /wild-spots/{id}/reports 补
  };
}

function adaptReport(r) {
  return {
    id: r.id,
    user: r.user_name,
    date: r.date,
    fish: r.fish,
    weight: r.weight,
    bait: r.bait,
    depth: r.depth,
    method: r.method
  };
}

function adaptPost(p) {
  if (!p) return p;
  return {
    id: p.id,
    userId: p.user_id,
    name: p.name,
    avatarColor: p.avatar_color,
    emoji: p.emoji || '🎣',
    time: p.time,
    status: p.status,
    visibility: p.visibility,
    text: p.text,
    // 后端 Post 表不存图片；沿用 mock 的 emoji 占位图格式
    images: [{ type: 'emoji', value: p.emoji || '🎣' }],
    venue: p.venue,
    fish: p.fish,
    weight: p.weight,
    likes: p.likes,
    liked: !!p.liked,
    comments: [] // syncAll 里另调 /posts/{id}/comments 补
  };
}

function adaptBooking(b) {
  if (!b) return b;
  return {
    id: b.id,
    venueId: b.venue_id,
    venueName: b.venue_name,
    pondId: b.pond_id,
    pondName: b.pond_name,
    spotId: b.spot_id,
    spotNo: b.spot_no,
    date: b.date,
    session: b.session,
    status: b.status,
    price: b.price,
    customer: b.customer,
    customerId: b.customer_id,
    payMethod: b.pay_method,
    code: b.code
  };
}

function adaptCompetition(c) {
  if (!c) return c;
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    venueId: c.venue_id,
    venueName: c.venue_name,
    pondId: c.pond_id,
    pondName: c.pond_name,
    date: c.date,
    weekday: c.weekday,
    time: c.time,
    fee: c.fee,
    rule: c.rule,
    rules: c.rule ? [c.rule] : [],
    status: c.status,
    prize: c.prize,
    capacity: c.capacity,
    registered: c.registered,
    desc: c.desc,
    organizer: c.organizer,
    organizerId: c.organizer_id,
    season: c.season,
    scoresLocked: !!c.scores_locked
  };
}

// 比赛详情：列表接口不带报名/成绩/申诉，详情接口才带；syncAll 里逐个比赛调详情补。
function adaptCompetitionEntry(e) {
  if (!e) return e;
  return {
    id: e.id,
    competitionId: e.competition_id,
    userId: e.user_id,
    name: e.name,
    phone: e.phone,
    no: e.no,
    group: e.group_name || '',
    checkedIn: !!e.checked_in
  };
}

function adaptScore(s) {
  if (!s) return s;
  // 成绩时间：种子数据把时间存在 note 里（'09:30'）；新录的成绩 note 为空，
  // 用 created_at 的 HH:MM（页面提交成功后会再改成本地时间显示，见 score.js）。
  var time = '';
  if (s.note && /^\d{2}:\d{2}$/.test(s.note)) {
    time = s.note;
  } else if (s.created_at && s.created_at.indexOf('T') >= 0) {
    time = s.created_at.substr(11, 5);
  }
  // dev-login 的用户 id 是 'u1'，后端 recorded_by 存的就是它；演示裁判统一显示“裁判老张”。
  // 正式微信登录后 recorded_by 是微信用户 id，届时需按用户查昵称再显示。
  var by = s.recorded_by === 'u1' ? '裁判老张' : (s.recorded_by || '裁判老张');
  return {
    id: s.id,
    entryId: s.entry_id,
    weight: s.weight,
    count: s.count,
    maxSingle: s.max_single,
    photo: s.photo || '',
    by: by,
    time: time
  };
}

function adaptAppeal(a) {
  if (!a) return a;
  return {
    id: a.id,
    entryId: a.entry_id,
    reason: a.reason,
    status: a.status
  };
}

function adaptCompetitionDetail(c) {
  if (!c) return c;
  var comp = adaptCompetition(c);
  comp.groups = (c.groups || []).map(function (g) { return g.name; });
  comp.entries = (c.entries || []).map(adaptCompetitionEntry);
  comp.scores = (c.scores || []).map(adaptScore);
  comp.appeals = (c.appeals || []).map(adaptAppeal);
  comp.rules = c.rules_json || comp.rules || [];
  comp.schedule = c.schedule_json || [];
  comp.prizes = c.prizes_json || [];
  return comp;
}

function adaptMerchantApplication(a) {
  if (!a) return a;
  return {
    id: a.id,
    serverId: a.id,
    name: a.name,
    type: a.type,
    city: a.city,
    address: a.address,
    applicant: a.applicant,
    phone: a.phone,
    spotCount: a.spot_count,
    intro: a.intro,
    proofUploaded: !!a.proof_uploaded,
    date: a.date,
    status: a.status,
    mine: true
  };
}

function adaptClub(c) {
  if (!c) return c;
  return {
    id: c.id,
    name: c.name,
    city: c.city,
    leader: c.leader,
    leaderId: c.leader_id,
    memberCount: c.member_count,
    status: c.status,
    intro: c.intro
  };
}

function adaptCustomer(c) {
  if (!c) return c;
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    level: c.level,
    balance: c.balance,
    totalSpent: c.total_spent,
    visitCount: c.visit_count,
    lastVisit: c.last_visit
  };
}

function adaptStocking(s) {
  if (!s) return s;
  return {
    id: s.id,
    date: s.date,
    pond: s.pond_name,
    pondId: s.pond_id,
    fish: s.fish,
    weight: s.weight,
    cost: s.cost,
    supplier: s.supplier
  };
}

function adaptLedger(r) {
  if (!r) return r;
  return {
    id: r.id,
    date: r.date,
    kind: r.kind,
    category: r.category,
    amount: r.amount,
    note: r.note
  };
}

function adaptStaff(s) {
  if (!s) return s;
  return {
    id: s.id,
    name: s.name,
    role: s.role,
    phone: s.phone,
    salary: s.salary,
    status: s.status
  };
}

function adaptProduct(p) {
  if (!p) return p;
  return {
    id: p.id,
    name: p.name,
    price: p.price,
    stock: p.stock,
    category: p.category,
    emoji: p.emoji
  };
}

// ---------- 写操作 ----------

// 下单：必须传 spot_id（后端按钓位取价；只传 spot_no 会 422 缺少价格）。
// spotMode=owner（老板安排）时 spot_id 传空，后端按鱼塘价/传入 price 计价。
function createBooking(b) {
  return request('/bookings/', 'POST', {
    venue_id: b.venueId,
    venue_name: b.venueName,
    pond_id: b.pondId,
    pond_name: b.pondName,
    spot_id: b.spotId || null,
    spot_no: b.spotNo,
    date: b.date,
    session: b.session,
    price: b.price,
    customer: b.customer
  }).then(adaptBooking);
}

function createPost(p) {
  return request('/posts/', 'POST', {
    text: p.text,
    venue: p.venue || null,
    fish: p.fish || null,
    weight: p.weight || null,
    visibility: p.visibility || 'public'
  }).then(adaptPost);
}

function createWildSpot(s) {
  return request('/wild-spots/', 'POST', {
    name: s.name,
    water_type: s.waterType,
    city: s.city,
    area: s.area,
    exact_location: s.exactLocation || null,
    visibility: s.visibility || 'public',
    exact_visible: !!s.exactVisible,
    is_banned: false,
    is_private: false
  }).then(adaptWildSpot);
}

function submitMerchantApplication(a) {
  return request('/merchants/applications', 'POST', {
    name: a.name,
    type: a.type,
    city: a.city,
    address: a.address,
    applicant: a.applicant,
    phone: a.phone,
    spot_count: a.spotCount || null,
    intro: a.intro || null,
    proof_uploaded: !!a.proofUploaded
  }).then(adaptMerchantApplication);
}

// 我提交的申请（/merchants/applications/me 按当前登录用户过滤）
function listMyApplications() {
  return request('/merchants/applications/me?limit=100', 'GET')
    .then(function (list) { return (list || []).map(adaptMerchantApplication); });
}

// 平台侧全部申请（需管理员，dev-login 的种子用户 u1 就是管理员）
function listMerchantApplications() {
  return request('/platform/merchant-applications?limit=100', 'GET')
    .then(function (list) { return (list || []).map(adaptMerchantApplication); });
}

function approveMerchantApplication(id) {
  return request('/platform/merchant-applications/' + id + '/approve', 'POST', {})
    .then(adaptMerchantApplication);
}

function rejectMerchantApplication(id) {
  return request('/platform/merchant-applications/' + id + '/reject', 'POST', {})
    .then(adaptMerchantApplication);
}

function getDashboard(date) {
  return request('/merchant/dashboard?merchant_id=' + MERCHANT_ID + (date ? '&date=' + date : ''), 'GET');
}

// ---------- 点赞：POST/DELETE /posts/{id}/like，返回服务端 PostOut（含 likes/liked） ----------
function likePost(postId) {
  return request('/posts/' + postId + '/like', 'POST', {}).then(adaptPost);
}

function unlikePost(postId) {
  return request('/posts/' + postId + '/like', 'DELETE').then(adaptPost);
}

// 我的钓场：GET /merchant/venues（后端按当前登录商户过滤，C 组在 merchant.py 里加）
function getMyVenues() {
  // 带 merchant_id：管理员（dev-login 的 u1）必须传参，venueOwner 会按登录账号取商户、忽略该参数
  return request('/merchant/venues?merchant_id=' + MERCHANT_ID, 'GET')
    .then(function (list) { return (list || []).map(adaptVenue); });
}

// ---------- 天气：/tools/weather 支持 city 或 location（lng,lat）二选一，A 组在后端扩展 ----------
function getWeather(city) {
  return request('/tools/weather?city=' + encodeURIComponent(city), 'GET');
}

function getWeatherByLocation(lat, lng) {
  return request('/tools/weather?location=' + lng + ',' + lat, 'GET');
}

// ---------- 比赛：报名 / 计分 / 申诉 / 锁定 ----------
// 详情接口一次返回 groups / entries / 每人最新成绩 / 申诉；成绩是追加式留痕，
// 详情只返回每人最新一条，所以页面“替换旧成绩”的逻辑仍然成立。
function getCompetitionDetail(id) {
  return request('/competitions/' + id, 'GET').then(adaptCompetitionDetail);
}

// 报名：后端按当前 registered 发参赛号；名额满了返回 409，页面层回落本地。
function signupCompetition(compId, name, phone) {
  return request('/competitions/' + compId + '/entries', 'POST', {
    name: name,
    phone: phone || ''
  }).then(adaptCompetitionEntry);
}

// 录成绩：需商户或平台身份，dev-login 的种子用户 u1 是平台管理员，可直接调通。
// 新报名选手的 entry.id 是服务端 UUID，计分必须用它；本地临时 id（'e'+时间戳）
// 在服务端不存在，写成绩会失败（VPS 的 Postgres 报外键错），页面层回落本地保存。
// 注意：本地 SQLite 镜像默认不强制外键，假 id 也会返回 201，仅作演示参考。
function submitScore(compId, entryId, score) {
  return request('/competitions/' + compId + '/scores', 'POST', {
    entry_id: entryId,
    weight: score.weight,
    count: score.count || 0,
    max_single: score.maxSingle || 0
  }).then(adaptScore);
}

// 申诉：entry_id 必须是服务端已有的报名 id（排名页申诉选手选的是真实报名）。
function submitAppeal(compId, entryId, reason) {
  return request('/competitions/' + compId + '/appeals', 'POST', {
    entry_id: entryId,
    reason: reason
  }).then(adaptAppeal);
}

// 锁定成绩：只把服务端 scores_locked 置 true，不改 status；页面层同时把本地
// status 置“已结束”并打 scoresLocked 标记，两边一致。锁定是单向的，没有解锁接口。
function lockCompetition(compId) {
  return request('/competitions/' + compId + '/lock', 'POST', {}).then(adaptCompetition);
}

// ---------- 全量同步：把后端数据写进 app.globalData ----------
// 每个集合独立 try/catch：某一路失败不影响其他路；全部失败则保持 mock 不动。
// 各页面 onShow 时都会重读 globalData，所以同步完成后切页即见真数据，无需改页面。

function syncAll(app) {
  var g = app.globalData;
  var result = { ok: [], failed: [], counts: {} };
  if (!USE_API) {
    g.apiStatus = 'mock';
    return Promise.resolve(result);
  }
  return ensureLogin().then(function () {
    var jobs = [];

    jobs.push(request('/venues/?limit=100', 'GET').then(function (list) {
      return Promise.all(list.map(function (v) {
        return request('/venues/' + v.id, 'GET').then(adaptVenue, function () { return adaptVenue(v); });
      }));
    }).then(function (venues) {
      g.venues = venues;
      result.ok.push('venues');
      result.counts.venues = venues.length;
    }, function (e) { result.failed.push('venues: ' + e.message); }));

    jobs.push(request('/wild-spots/', 'GET').then(function (list) {
      return Promise.all(list.map(function (s) {
        var spot = adaptWildSpot(s);
        return request('/wild-spots/' + s.id + '/reports', 'GET').then(function (reports) {
          spot.reports = (reports || []).map(adaptReport);
          return spot;
        }, function () { return spot; });
      }));
    }).then(function (spots) {
      g.wildSpots = spots;
      result.ok.push('wildSpots');
      result.counts.wildSpots = spots.length;
    }, function (e) { result.failed.push('wildSpots: ' + e.message); }));

    jobs.push(request('/posts/?limit=100', 'GET').then(function (list) {
      return Promise.all(list.map(function (p) {
        var post = adaptPost(p);
        return request('/posts/' + p.id + '/comments', 'GET').then(function (comments) {
          post.comments = (comments || []).map(function (c) { return { name: c.name, text: c.text }; });
          return post;
        }, function () { return post; });
      }));
    }).then(function (posts) {
      g.posts = posts;
      result.ok.push('posts');
      result.counts.posts = posts.length;
    }, function (e) { result.failed.push('posts: ' + e.message); }));

    jobs.push(Promise.all([
      request('/bookings/?limit=100', 'GET').catch(function () { return []; }),
      request('/bookings/?scope=merchant&merchant_id=' + MERCHANT_ID + '&limit=100', 'GET').catch(function () { return []; })
    ]).then(function (parts) {
      var seen = {};
      var merged = [];
      parts[0].concat(parts[1]).forEach(function (b) {
        if (!seen[b.id]) { seen[b.id] = true; merged.push(adaptBooking(b)); }
      });
      if (merged.length) {
        g.bookings = merged;
        result.ok.push('bookings');
        result.counts.bookings = merged.length;
      } else {
        result.failed.push('bookings: 空');
      }
    }));

    jobs.push(request('/competitions/?limit=100', 'GET').then(function (list) {
      // 列表接口不带报名/成绩/申诉，逐个比赛调详情补齐（与钓场详情同款做法）；
      // 某场比赛详情失败时退回列表形状，不影响其他比赛。
      return Promise.all(list.map(function (c) {
        return request('/competitions/' + c.id, 'GET').then(adaptCompetitionDetail, function () { return adaptCompetition(c); });
      }));
    }).then(function (comps) {
      g.competitions = comps;
      result.ok.push('competitions');
      result.counts.competitions = comps.length;
    }, function (e) { result.failed.push('competitions: ' + e.message); }));

    jobs.push(request('/clubs/', 'GET').then(function (list) {
      g.clubs = list.map(adaptClub);
      result.ok.push('clubs');
      result.counts.clubs = list.length;
    }, function (e) { result.failed.push('clubs: ' + e.message); }));

    jobs.push(request('/merchant/customers?merchant_id=' + MERCHANT_ID, 'GET').then(function (list) {
      g.customers = list.map(adaptCustomer);
      result.ok.push('customers');
      result.counts.customers = list.length;
    }, function (e) { result.failed.push('customers: ' + e.message); }));

    jobs.push(request('/merchant/stocking?merchant_id=' + MERCHANT_ID, 'GET').then(function (list) {
      g.stocking = list.map(adaptStocking);
      result.ok.push('stocking');
      result.counts.stocking = list.length;
    }, function (e) { result.failed.push('stocking: ' + e.message); }));

    jobs.push(request('/merchant/ledger?merchant_id=' + MERCHANT_ID, 'GET').then(function (list) {
      g.ledger = list.map(adaptLedger);
      result.ok.push('ledger');
      result.counts.ledger = list.length;
    }, function (e) { result.failed.push('ledger: ' + e.message); }));

    jobs.push(request('/merchant/staff?merchant_id=' + MERCHANT_ID, 'GET').then(function (list) {
      g.staff = list.map(adaptStaff);
      result.ok.push('staff');
      result.counts.staff = list.length;
    }, function (e) { result.failed.push('staff: ' + e.message); }));

    jobs.push(request('/merchant/products?merchant_id=' + MERCHANT_ID, 'GET').then(function (list) {
      g.products = list.map(adaptProduct);
      result.ok.push('products');
      result.counts.products = list.length;
    }, function (e) { result.failed.push('products: ' + e.message); }));

    jobs.push(getDashboard().then(function (d) {
      g.merchantDashboard = d;
      result.ok.push('dashboard');
      result.counts.dashboard = 1;
    }, function (e) { result.failed.push('dashboard: ' + e.message); }));

    return Promise.all(jobs).then(function () {
      // 全通：本次实际走的通道（'cloud' 云托管 / 'vps' VPS）；部分通：'partial'；全挂：'mock'
      g.apiStatus = result.failed.length ? (result.ok.length ? 'partial' : 'mock') : lastChannel;
      g.apiSyncedAt = new Date().toISOString();
      try { app.saveData(); } catch (e) {}
      return result;
    });
  }, function (e) {
    g.apiStatus = 'mock';
    result.failed.push('login: ' + e.message);
    return result;
  });
}

module.exports = {
  BASE_URL: BASE_URL,
  CLOUD_ENV: CLOUD_ENV,
  CLOUD_SERVICE: CLOUD_SERVICE,
  USE_API: USE_API,
  USE_CLOUD: USE_CLOUD,
  MERCHANT_ID: MERCHANT_ID,
  getChannel: getChannel,
  getToken: getToken,
  logout: logout,
  login: login,
  request: request,
  syncAll: syncAll,
  createBooking: createBooking,
  createPost: createPost,
  createWildSpot: createWildSpot,
  submitMerchantApplication: submitMerchantApplication,
  listMyApplications: listMyApplications,
  listMerchantApplications: listMerchantApplications,
  approveMerchantApplication: approveMerchantApplication,
  rejectMerchantApplication: rejectMerchantApplication,
  adaptMerchantApplication: adaptMerchantApplication,
  getCompetitionDetail: getCompetitionDetail,
  signupCompetition: signupCompetition,
  submitScore: submitScore,
  submitAppeal: submitAppeal,
  lockCompetition: lockCompetition,
  adaptCompetitionDetail: adaptCompetitionDetail,
  adaptCompetitionEntry: adaptCompetitionEntry,
  adaptScore: adaptScore,
  adaptAppeal: adaptAppeal,
  getDashboard: getDashboard,
  likePost: likePost,
  unlikePost: unlikePost,
  getMyVenues: getMyVenues,
  getWeather: getWeather,
  getWeatherByLocation: getWeatherByLocation,
  adaptVenue: adaptVenue,
  adaptWildSpot: adaptWildSpot,
  adaptPost: adaptPost,
  adaptBooking: adaptBooking,
  adaptCompetition: adaptCompetition
};

// 已知缺口（不在本次接线范围，后续再做）：
// 1. 动态图片：后端 Post 不存图片，同步后动态只剩 emoji 占位图；真图需接上传接口（后端有 uploads 目录，暂无上传路由）。
// 2. 好友/私信：后端 v1 没有好友与聊天接口，friends/chatData 仍用 mock。
// 3. 天气/潮汐：/tools/weather、/tools/tide 无 QWeather KEY 时返回 503，工具页仍用 mock 示例数据。
// 4. 微信登录：云服务 / VPS 的 .env 里配好 WECHAT_APPID/SECRET 后 /auth/wechat-login
//    才可用（未配时 503）；login 现在是 wx.login + code，AppID/Secret 在
//    mp.weixin.qq.com 开发管理里拿，填到云托管控制台服务设置 → 环境变量。
//    配好之前：云通道下登录失败、无 token，公开接口能用，需登录的接口回落本地；
//    VPS 通道下自动退回 dev-login（种子用户 u1）。
// 5. 商户入驻申请、比赛报名/计分/申诉/锁定已接线；比赛分组抽签、签到、发布比赛、
//    详情页申诉（没选选手，entryId 为空）仍走本地 mock。
// 6. dev-login 仅 ENV=dev 可用；云上 ENV=prod，dev-login 固定 404，login 不会在云通道
//    上试 dev-login。VPS 仍是 ENV=dev，云通道失败回落 VPS 后 dev-login 照常用。
// 7. 云托管通道：callContainer 不支持文件上传（本小程序目前没用到上传）；
//    云通道一旦失败，本次会话内直走 VPS（cloudDown 锁存），重启小程序后重新试云。
