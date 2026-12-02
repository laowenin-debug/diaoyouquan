// 管理员数据管理端调用（v2.3 C 组新增）。
// 只调后端已放行管理员的接口：服务端按 token 的 role 校验，
// 非管理员调这些写接口会收到 403；读列表用公开列表接口（管理员可见全部）。
// request 由 utils/api.js 导出（已导出，无需再改 api.js）。
var api = require('./api.js');

function listVenues() {
  return api.request('/venues/?limit=100', 'GET');
}

function getVenue(id) {
  return api.request('/venues/' + id, 'GET');
}

function updateVenue(id, data) {
  return api.request('/venues/' + id, 'PATCH', data);
}

function deleteVenue(id) {
  return api.request('/venues/' + id, 'DELETE');
}

function updateVenueSpot(id, data) {
  return api.request('/venues/spots/' + id, 'PATCH', data);
}

function listWildSpots() {
  return api.request('/wild-spots/?limit=100', 'GET');
}

function getWildSpot(id) {
  return api.request('/wild-spots/' + id, 'GET');
}

function updateWildSpot(id, data) {
  return api.request('/wild-spots/' + id, 'PATCH', data);
}

function deleteWildSpot(id) {
  return api.request('/wild-spots/' + id, 'DELETE');
}

function listPosts() {
  return api.request('/posts/?limit=100', 'GET');
}

function getPost(id) {
  return api.request('/posts/' + id, 'GET');
}

function updatePost(id, data) {
  return api.request('/posts/' + id, 'PATCH', data);
}

function deletePost(id) {
  return api.request('/posts/' + id, 'DELETE');
}

function listProducts() {
  return api.request('/products/?limit=100', 'GET');
}

function getProduct(id) {
  return api.request('/products/' + id, 'GET');
}

function updateProduct(id, data) {
  return api.request('/products/' + id, 'PATCH', data);
}

function deleteProduct(id) {
  return api.request('/products/' + id, 'DELETE');
}

function updateProductOrderStatus(orderId, status) {
  return api.request('/products/orders/' + orderId + '/status', 'PATCH', { status: status });
}

module.exports = {
  listVenues: listVenues,
  getVenue: getVenue,
  updateVenue: updateVenue,
  deleteVenue: deleteVenue,
  updateVenueSpot: updateVenueSpot,
  listWildSpots: listWildSpots,
  getWildSpot: getWildSpot,
  updateWildSpot: updateWildSpot,
  deleteWildSpot: deleteWildSpot,
  listPosts: listPosts,
  getPost: getPost,
  updatePost: updatePost,
  deletePost: deletePost,
  listProducts: listProducts,
  getProduct: getProduct,
  updateProduct: updateProduct,
  deleteProduct: deleteProduct,
  updateProductOrderStatus: updateProductOrderStatus
};
