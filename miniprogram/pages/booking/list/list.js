// pages/booking/list 我的预约/订单
var mock = require('../../../utils/mock.js');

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

  onCancelBooking: function (e) {
    var id = e.currentTarget.dataset.id;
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
    wx.showToast({ title: '预约已取消', icon: 'none' });
    this.loadData();
  },

  onRefund: function () {
    wx.showToast({ title: '退款申请已提交（演示）', icon: 'none' });
  },

  onGoCreate: function () {
    wx.navigateTo({ url: '/pages/booking/create/create' });
  }
});
