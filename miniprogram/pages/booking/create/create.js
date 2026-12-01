// pages/booking/create 预约下单
// 第一阶段：订单 + 线下付款登记，不接线上支付
var mock = require('../../../utils/mock.js');
var api = require('../../../utils/api.js');

function fmtDate(d) {
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1);
  if (m.length < 2) m = '0' + m;
  var day = String(d.getDate());
  if (day.length < 2) day = '0' + day;
  return y + '-' + m + '-' + day;
}

Page({
  data: {
    venues: [],
    venueNames: [],
    venueIndex: 0,
    ponds: [],
    pondNames: [],
    pondIndex: 0,
    date: '',
    minDate: '',
    sessions: ['上午场', '下午场', '夜钓场', '全天'],
    sessionIndex: 0,
    spotMode: 'self',
    freeSpots: [],
    selectedSpotId: '',
    selectedSpotNo: '',
    price: 0,
    customer: '钓友老陈'
  },

  onLoad: function (options) {
    var app = getApp();
    var venues = (app.globalData.venues && app.globalData.venues.length)
      ? app.globalData.venues : mock.venues;
    var tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    var tomorrowStr = fmtDate(tomorrow);
    var venueIndex = 0;
    if (options && options.venueId) {
      for (var i = 0; i < venues.length; i++) {
        if (venues[i].id === options.venueId) { venueIndex = i; break; }
      }
    }
    this.setData({
      venues: venues,
      venueNames: venues.map(function (v) { return v.name + ' · ' + v.city + ' ¥' + v.price + '起'; }),
      venueIndex: venueIndex,
      date: tomorrowStr,
      minDate: tomorrowStr
    });
    this.refreshPonds(venueIndex, 0);
  },

  // 根据钓场刷新鱼塘列表，并重置钓位选择
  refreshPonds: function (venueIndex, pondIndex) {
    var venue = this.data.venues[venueIndex];
    var ponds = (venue && venue.ponds) ? venue.ponds : [];
    var idx = pondIndex || 0;
    if (idx >= ponds.length) idx = 0;
    this.setData({
      ponds: ponds,
      pondNames: ponds.map(function (p) { return p.name + ' · ' + p.type + ' ¥' + p.price; }),
      pondIndex: idx,
      selectedSpotId: '',
      selectedSpotNo: ''
    });
    this.refreshSpots(idx);
  },

  // 根据鱼塘刷新空闲钓位与价格
  refreshSpots: function (pondIndex) {
    var pond = this.data.ponds[pondIndex];
    var free = [];
    var price = 0;
    if (pond) {
      price = pond.price;
      free = (pond.spots || []).filter(function (s) { return s.status === '空闲'; });
    }
    this.setData({ freeSpots: free, price: price });
  },

  onVenueChange: function (e) {
    var idx = Number(e.detail.value);
    this.setData({ venueIndex: idx });
    this.refreshPonds(idx, 0);
  },

  onPondChange: function (e) {
    var idx = Number(e.detail.value);
    this.setData({ pondIndex: idx, selectedSpotId: '', selectedSpotNo: '' });
    this.refreshSpots(idx);
  },

  onDateChange: function (e) {
    this.setData({ date: e.detail.value });
  },

  onSessionChange: function (e) {
    this.setData({ sessionIndex: Number(e.detail.value) });
  },

  onSetMode: function (e) {
    var mode = e.currentTarget.dataset.mode;
    this.setData({
      spotMode: mode,
      selectedSpotId: mode === 'owner' ? '' : this.data.selectedSpotId,
      selectedSpotNo: mode === 'owner' ? '' : this.data.selectedSpotNo
    });
    // 老板安排时价格按鱼塘价；自己选且已选钓位时按钓位价
    if (mode === 'owner') {
      var pond = this.data.ponds[this.data.pondIndex];
      if (pond) this.setData({ price: pond.price });
    }
  },

  onSelectSpot: function (e) {
    var id = e.currentTarget.dataset.id;
    var no = e.currentTarget.dataset.no;
    var price = Number(e.currentTarget.dataset.price);
    this.setData({ selectedSpotId: id, selectedSpotNo: no, price: price });
  },

  onSubmit: function () {
    var venue = this.data.venues[this.data.venueIndex];
    var pond = this.data.ponds[this.data.pondIndex];
    if (!venue) {
      wx.showToast({ title: '请选择钓场', icon: 'none' });
      return;
    }
    if (!pond) {
      wx.showToast({ title: '请选择鱼塘', icon: 'none' });
      return;
    }
    if (!this.data.date) {
      wx.showToast({ title: '请选择日期', icon: 'none' });
      return;
    }
    if (this.data.spotMode === 'self' && !this.data.selectedSpotNo) {
      if (!this.data.freeSpots.length) {
        wx.showToast({ title: '该鱼塘暂无空闲钓位，可选老板安排', icon: 'none' });
      } else {
        wx.showToast({ title: '请选择一个空闲钓位', icon: 'none' });
      }
      return;
    }
    var app = getApp();
    var code = 'DYQ-' + String(Math.floor(1000 + Math.random() * 9000));
    var booking = {
      id: 'BK' + Date.now(),
      venueId: venue.id,
      venueName: venue.name,
      pondId: pond.id,
      pondName: pond.name,
      spotId: this.data.spotMode === 'self' ? this.data.selectedSpotId : '',
      spotNo: this.data.spotMode === 'owner' ? '待安排' : this.data.selectedSpotNo,
      date: this.data.date,
      session: this.data.sessions[this.data.sessionIndex],
      status: '待付款',
      price: this.data.price,
      customer: '钓友老陈',
      payMethod: '',
      code: code
    };
    // 接线：先调后端下单（后端校验钓位空闲并写回状态，重复下单会 409）。
    // 成功用服务端返回的订单（含服务端订单号/价格），失败则走本地保存，不挡用户下单。
    var self = this;
    if (api.USE_API) {
      api.createBooking(booking).then(function (saved) {
        wx.showToast({ title: '预约已同步到服务器', icon: 'success' });
        self._commitBooking(saved, venue, pond);
      }, function (err) {
        console.warn('[api] createBooking 失败，走本地保存', err);
        wx.showToast({ title: '已本地保存，未同步到服务器', icon: 'none' });
        self._commitBooking(booking, venue, pond);
      });
    } else {
      wx.showToast({ title: '预约提交成功', icon: 'success' });
      this._commitBooking(booking, venue, pond);
    }
  },

  // 把订单写进本地 globalData（并把已选钓位标为已预约），然后跳到我的预约
  _commitBooking: function (booking, venue, pond) {
    var app = getApp();
    // 选定具体钓位：把该钓位状态写回已预约，防重复预约
    if (booking.spotId) {
      var venues = app.globalData.venues && app.globalData.venues.length
        ? app.globalData.venues : mock.venues;
      for (var i = 0; i < venues.length; i++) {
        if (venues[i].id !== venue.id) continue;
        var ponds = venues[i].ponds || [];
        for (var j = 0; j < ponds.length; j++) {
          if (ponds[j].id !== pond.id) continue;
          var spots = ponds[j].spots || [];
          for (var k = 0; k < spots.length; k++) {
            if (spots[k].id === booking.spotId) spots[k].status = '已预约';
          }
        }
      }
      app.globalData.venues = venues;
    }
    if (!app.globalData.bookings) app.globalData.bookings = mock.bookings.slice();
    app.globalData.bookings.unshift(booking);
    app.saveData();
    wx.navigateTo({ url: '/pages/booking/list/list' });
  },

  onGoList: function () {
    wx.navigateTo({ url: '/pages/booking/list/list' });
  }
});
