const mock = require('../../../utils/mock.js');

const FILTERS = ['全部', '报名中', '进行中', '已结束'];

Page({
  data: {
    competitions: [],
    filtered: [],
    filters: FILTERS,
    activeFilter: '全部',
    expandedId: ''
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    var app = getApp();
    var g = (app && app.globalData) || {};
    var comps = (g.competitions && g.competitions.length ? g.competitions : mock.competitions).slice();
    this.setData({ competitions: comps });
    this.applyFilter();
  },

  applyFilter() {
    var f = this.data.activeFilter;
    var filtered = this.data.competitions.filter(function (c) {
      return f === '全部' || c.status === f;
    });
    this.setData({ filtered: filtered });
  },

  setFilter(e) {
    this.setData({ activeFilter: e.currentTarget.dataset.filter });
    this.applyFilter();
  },

  toggleEntries(e) {
    var id = e.currentTarget.dataset.id;
    this.setData({ expandedId: this.data.expandedId === id ? '' : id });
  },

  goDetail(e) {
    var id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/competition/detail/detail?id=' + id });
  },

  goCreate() {
    wx.navigateTo({ url: '/pages/competition/create/create' });
  },

  confirmEntry() {
    wx.showToast({ title: '已确认报名（演示）', icon: 'success' });
  }
});
