// 商户隔离共用（C 组 v2.2）：当前商户自己的钓场。
// API 模式调 api.getMyVenues()（D 组实现：GET /merchant/venues 后过 adaptVenue，
// 后端按当前登录商户过滤）；USE_API 为 false 或接口失败时，按 ownerId 过滤
// mock 钓场兜底。商户页不要再直接读全局 g.venues / mock.venues。
var api = require('../../utils/api.js');
var mock = require('../../utils/mock.js');

// 商户 id → mock/种子 ownerId（A 组归属：v1–v4 → u5，即商户 m1 湖畔老李；
// v5–v8 → u6，即商户 m2；mock.js 里归属改过来之前，全部 ownerId 仍为 'u5'，
// 此时 m1 看到全部 8 个、m2 看到 0 个是数据未到位，不是过滤逻辑问题）。
var MERCHANT_OWNER = { m1: 'u5', m2: 'u6' };

function ownerIdForMerchant() {
  return MERCHANT_OWNER[api.MERCHANT_ID] || null;
}

// mock 兜底：只留当前商户 ownerId 的钓场；映射里没有当前商户时不过滤。
function filterMockVenues(venues) {
  var owner = ownerIdForMerchant();
  var list = (venues || []).slice();
  if (!owner) { return list; }
  return list.filter(function (v) { return v.ownerId === owner; });
}

// 当前商户的钓场列表（Promise）：接口成功返回适配好的列表；接口失败或
// USE_API 为 false 时回落到按 ownerId 过滤的 mock 钓场。永不 reject。
function loadMyVenues() {
  if (api.USE_API && typeof api.getMyVenues === 'function') {
    return api.getMyVenues().then(function (list) {
      return list || [];
    }, function () {
      return filterMockVenues(mock.venues);
    });
  }
  return Promise.resolve(filterMockVenues(mock.venues));
}

// 按自家钓场过滤带 venueId 的记录（比赛/预约/放鱼/商品的 mock 兜底，
// 以及全局同步来的未隔离数据）：没带 venueId 的记录（如后端商户接口已按
// 商户隔离返回的）直接保留。
function filterByMyVenues(records, venues) {
  var ids = {};
  (venues || []).forEach(function (v) { ids[v.id] = true; });
  return (records || []).filter(function (r) {
    return !r.venueId || ids[r.venueId];
  });
}

module.exports = {
  MERCHANT_OWNER: MERCHANT_OWNER,
  ownerIdForMerchant: ownerIdForMerchant,
  filterMockVenues: filterMockVenues,
  loadMyVenues: loadMyVenues,
  filterByMyVenues: filterByMyVenues
};
