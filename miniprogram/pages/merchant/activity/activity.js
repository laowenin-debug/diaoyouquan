const mock = require('../../../utils/mock.js');
const myVenues = require('../myVenues.js');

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
    var self = this;
    var app = getApp();
    var g = (app && app.globalData) || {};
    // 比赛按钓场归属隔离：只显示自家钓场的比赛（API 模式下 g.competitions
    // 是全局列表，必须按 venueId 过滤；mock 兜底同理）
    var comps = (g.competitions && g.competitions.length ? g.competitions : mock.competitions).slice();
    this.renderComps(comps, myVenues.filterMockVenues(mock.venues));
    myVenues.loadMyVenues().then(function (venues) {
      self.renderComps(comps, venues || []);
    });
  },

  renderComps(comps, venues) {
    var mine = myVenues.filterByMyVenues(comps, venues);
    this.setData({ competitions: mine });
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
