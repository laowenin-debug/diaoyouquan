// pages/booking/list 我的预约/订单
var mock = require('../../../utils/mock.js');
var api = require('../../../utils/api.js');

// 待履约 = 线下已付款 + 待核销
function matchTab(status, tab) {
  if (tab === '全部') return true;
  if (tab === '待付款') return status === '待付款';
  if (tab === '待履约') return status === '线下已付款' || status === '待核销';
  if (tab === '已完成') return status === '已完成';
  return true;
}

function statusClass(status) {
  if (status === '待付款') return 'st-pending';
  if (status === '线下已付款' || status === '待核销') return 'st-paid';
  if (status === '已完成') return 'st-done';
  if (status === '已取消') return 'st-cancel';
  return '';
}

Page({
  data: {
    tabs: ['全部', '待付款', '待履约', '已完成'],
    tabIndex: 0,
    bookings: [],
    orders: []
  },

  onLoad: function () {
    this.loadData();
  },

  onShow: function () {
    this.loadData();
  },

  loadData: function () {
    var app = getApp();
    var bookings = (app.globalData.bookings && app.globalData.bookings.length)
      ? app.globalData.bookings : mock.bookings;
    var orders = (app.globalData.orders && app.globalData.orders.length)
      ? app.globalData.orders : mock.orders;
    var tab = this.data.tabs[this.data.tabIndex];
    var filteredBookings = bookings
      .filter(function (b) { return matchTab(b.status, tab); })
      .map(function (b) {
        return Object.assign({}, b, { statusClass: statusClass(b.status) });
      });
    var filteredOrders = orders
      .filter(function (o) { return matchTab(o.status, tab); })
      .map(function (o) {
        return Object.assign({}, o, { statusClass: statusClass(o.status) });
      });
    this.setData({ bookings: filteredBookings, orders: filteredOrders });
  },

  onTabTap: function (e) {
    var idx = Number(e.currentTarget.dataset.index);
    this.setData({ tabIndex: idx });
    this.loadData();
  },

  onGoBookingDetail: function (e) {
    var id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/booking/detail/detail?id=' + id });
  },

  onOrderTap: function () {
    wx.showToast({ title: '商品订单详情演示', icon: 'none' });
  },

  // 取消预约：先调后端（后端校验本人+待付款，成功才释放钓位），
  // 成功后再改本地；失败（403/断网）不改本地，订单不会刷新后“复活”。
  // USE_API 关掉时保持原来的纯本地行为。
  onCancelBooking: function (e) {
    var id = e.currentTarget.dataset.id;
    var self = this;
    if (!api.USE_API) {
      this._cancelLocal(id);
      wx.showToast({ title: '预约已取消', icon: 'none' });
      this.loadData();
      return;
    }
    api.cancelBooking(id).then(function () {
      self._cancelLocal(id);
      wx.showToast({ title: '预约已取消', icon: 'none' });
      self.loadData();
    }, function (err) {
      console.warn('[api] cancelBooking 失败', err);
      wx.showToast({ title: (err && err.statusCode === 403) ? '这个预约不能自己取消，请联系塘主' : '取消失败，请稍后再试', icon: 'none' });
    });
  },

  _cancelLocal: function (id) {
    var app = getApp();
    var list = app.globalData.bookings && app.globalData.bookings.length
      ? app.globalData.bookings : mock.bookings;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id && list[i].status === '待付款') {
        list[i].status = '已取消';
      }
    }
    app.globalData.bookings = list;
    app.saveData();
  },

  onRefund: function () {
    wx.showToast({ title: '退款申请已提交（演示）', icon: 'none' });
  },

  onGoCreate: function () {
    wx.navigateTo({ url: '/pages/booking/create/create' });
  }
});
