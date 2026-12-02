// 钓友圈 v2.3 发布流程三分流：发动态 / 发布新钓位 / 发布新钓场。
// 新 API 封装都放这里，复用 utils/api.js 已导出的 request / createPost /
// createWildSpot（request 已在 api.js 的 module.exports 里，不用再改 api.js）。
// 图片真正上传是 B 组负责的 api.uploadImages：这里只在它存在时调用，
// 不自己实现上传；它不存在时只提交文字。

var api = require('./api.js');

function adaptVenueApplication(a) {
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
    price: a.price,
    intro: a.intro,
    date: a.date,
    status: a.status,
    userId: a.user_id,
    reviewedAt: a.reviewed_at,
    reviewedBy: a.reviewed_by
  };
}

// ---------- 发动态 ----------
// p: { text, venue, fish, weight, visibility, images: [本地临时路径] }
// 有 api.uploadImages（B 组）时先上传，返回的 URL 随动态一起提交；
// 没有时只提交文字，本地图仍保留在页面本地动态里显示。
function submitPost(p) {
  var doCreate = function (imageUrls) {
    var body = {
      text: p.text,
      venue: p.venue || null,
      fish: p.fish || null,
      weight: p.weight || null,
      visibility: p.visibility || 'public'
    };
    if (imageUrls && imageUrls.length) body.images = imageUrls;
    return api.createPost(body);
  };
  var localImages = p.images || [];
  if (localImages.length && typeof api.uploadImages === 'function') {
    return api.uploadImages(localImages).then(function (urls) {
      return doCreate(urls || []);
    }, function (err) {
      console.warn('[publish_api] 图片上传失败，只提交文字', err);
      return doCreate(null);
    });
  }
  return doCreate(null);
}

// ---------- 发布新钓位（野钓） ----------
// s: { name, waterType, city, area, latitude, longitude, visibility, exactVisible }
// latitude/longitude 由发布页 wx.getLocation（gcj02）取到后传进来；
// api.createWildSpot 已把经纬度透传给后端 POST /wild-spots/。
function createWildSpot(s) {
  return api.createWildSpot(s);
}

// 给新钓位补一条鱼情报告（鱼种+重量都填了才调；date 取当天）。
// r: { fish, weight, bait, depth, method }
function createFishReport(spotId, r) {
  var today = new Date();
  var date = today.getFullYear() + '-' +
    ('0' + (today.getMonth() + 1)).slice(-2) + '-' +
    ('0' + today.getDate()).slice(-2);
  return api.request('/wild-spots/' + spotId + '/reports', 'POST', {
    date: date,
    fish: r.fish,
    weight: r.weight,
    bait: r.bait || null,
    depth: r.depth || null,
    method: r.method || null
  });
}

// ---------- 发布新钓场（走平台审核） ----------
// v: { name, type, city, address, phone, price, intro }
// 提交后状态为“待审核”，不进钓场列表；通过后才进列表，且提交人不变成塘主。
function submitVenueApplication(v) {
  var price = v.price === '' || v.price == null ? null : Number(v.price);
  return api.request('/venue-applications/', 'POST', {
    name: v.name,
    type: v.type,
    city: v.city,
    address: v.address,
    phone: v.phone,
    price: price,
    intro: v.intro || null
  }).then(adaptVenueApplication);
}

// 平台列表（仅管理员）：GET /venue-applications/，可按 status 过滤。
function listVenueApplications(status) {
  var path = '/venue-applications/?limit=100';
  if (status) path += '&status=' + encodeURIComponent(status);
  return api.request(path, 'GET')
    .then(function (list) { return (list || []).map(adaptVenueApplication); });
}

function getVenueApplication(id) {
  return api.request('/venue-applications/' + id, 'GET')
    .then(adaptVenueApplication);
}

// 平台审批（仅管理员）：通过建 Venue 记录，拒绝只改状态；
// 两者都不改提交人 role、不建商户（后端 platform.py 里保证）。
function approveVenueApplication(id) {
  return api.request('/platform/venue-applications/' + id + '/approve', 'POST', {})
    .then(adaptVenueApplication);
}

function rejectVenueApplication(id) {
  return api.request('/platform/venue-applications/' + id + '/reject', 'POST', {})
    .then(adaptVenueApplication);
}

module.exports = {
  submitPost: submitPost,
  createWildSpot: createWildSpot,
  createFishReport: createFishReport,
  submitVenueApplication: submitVenueApplication,
  listVenueApplications: listVenueApplications,
  getVenueApplication: getVenueApplication,
  approveVenueApplication: approveVenueApplication,
  rejectVenueApplication: rejectVenueApplication,
  adaptVenueApplication: adaptVenueApplication
};
