const mock = require('../../../utils/mock.js');
const app = getApp();

Page({
  data: {
    types: ['全部', '比赛', '放鱼活动', '夜钓', '会员专场', '交流', '教学'],
    typeFilter: '全部',
    statuses: ['报名中', '进行中', '已结束'],
    statusTab: '报名中',
    all: [],
    filtered: []
  },

  onLoad() {
    this.loadList();
  },

  onShow() {
    this.loadList();
  },

  loadList() {
    var all = (app.globalData.competitions && app.globalData.competitions.length)
      ? app.globalData.competitions : mock.competitions;
    this.setData({ all: all });
    this.applyFilter();
  },

  applyFilter() {
    var type = this.data.typeFilter;
    var status = this.data.statusTab;
    var list = this.data.all.filter(function (c) {
      var typeOk = type === '全部' || c.type === type;
      return typeOk && c.status === status;
    });
    this.setData({ filtered: list });
  },

  onTypeTap(e) {
    this.setData({ typeFilter: e.currentTarget.dataset.type });
    this.applyFilter();
  },

  onStatusTap(e) {
    this.setData({ statusTab: e.currentTarget.dataset.status });
    this.applyFilter();
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/competition/detail/detail?id=' + e.currentTarget.dataset.id });
  },

  goCreate() {
    wx.navigateTo({ url: '/pages/competition/create/create' });
  },

  goArchive() {
    wx.navigateTo({ url: '/pages/competition/archive/archive' });
  }
});
