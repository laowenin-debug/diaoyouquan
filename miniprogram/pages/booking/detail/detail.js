// pages/booking/detail 预约订单详情
var mock = require('../../../utils/mock.js');
var api = require('../../../utils/api.js');

Page({
  data: {
    booking: null,
    venuePhone: '',
    venueAddress: ''
  },

  onLoad: function (options) {
    this.loadBooking(options && options.id);
  },

  onShow: function () {
    if (this.data.booking) this.loadBooking(this.data.booking.id);
  },

  loadBooking: function (id) {
    var app = getApp();
    var bookings = (app.globalData.bookings && app.globalData.bookings.length)
      ? app.globalData.bookings : mock.bookings;
    var found = null;
    for (var i = 0; i < bookings.length; i++) {
      if (bookings[i].id === id) { found = bookings[i]; break; }
    }
    if (!found) {
      wx.showToast({ title: '未找到该预约订单', icon: 'none' });
      return;
    }
    var venues = (app.globalData.venues && app.globalData.venues.length)
      ? app.globalData.venues : mock.venues;
    var phone = '';
    var address = '';
    for (var j = 0; j < venues.length; j++) {
      if (venues[j].id === found.venueId) {
        phone = venues[j].phone || '';
        address = venues[j].address || '';
        break;
      }
    }
    this.setData({ booking: found, venuePhone: phone, venueAddress: address });
  },

  // 线下付款登记：状态改为线下已付款，付款方式记为线下微信
  onRegisterPay: function () {
    var booking = this.data.booking;
    if (!booking || booking.status !== '待付款') return;
    var app = getApp();
    var list = app.globalData.bookings && app.globalData.bookings.length
      ? app.globalData.bookings : mock.bookings;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === booking.id) {
        list[i].status = '线下已付款';
        list[i].payMethod = '线下微信';
      }
    }
    app.globalData.bookings = list;
    app.saveData();
    wx.showToast({ title: '已登记线下付款，请到店后由商户核实', icon: 'none' });
    this.loadBooking(booking.id);
  },

  // 取消预约：先调后端（后端校验本人+待付款，成功才释放钓位），
  // 成功后再改本地；失败（403/断网）不改本地，订单不会刷新后“复活”。
  // USE_API 关掉时保持原来的纯本地行为。
  onCancel: function () {
    var booking = this.data.booking;
    if (!booking || booking.status !== '待付款') return;
    var self = this;
    if (!api.USE_API) {
      this._cancelLocal(booking.id);
      wx.showToast({ title: '预约已取消', icon: 'none' });
      this.loadBooking(booking.id);
      return;
    }
    api.cancelBooking(booking.id).then(function () {
      self._cancelLocal(booking.id);
      wx.showToast({ title: '预约已取消', icon: 'none' });
      self.loadBooking(booking.id);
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
      if (list[i].id === id) list[i].status = '已取消';
    }
    app.globalData.bookings = list;
    app.saveData();
  },

  onContact: function () {
    wx.showToast({ title: '电话演示：' + (this.data.venuePhone || '暂无电话'), icon: 'none' });
  },

  onGoList: function () {
    wx.navigateTo({ url: '/pages/booking/list/list' });
  },

  onGoCreate: function () {
    wx.navigateTo({ url: '/pages/booking/create/create' });
  }
});
