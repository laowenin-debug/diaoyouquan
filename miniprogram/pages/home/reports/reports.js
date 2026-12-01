const mock = require('../../../utils/mock.js');

function getSpots() {
  const app = getApp();
  const g = app.globalData;
  return (g.wildSpots && g.wildSpots.length) ? g.wildSpots : mock.wildSpots;
}

Page({
  data: {
    fishTypes: ['全部', '鲫鱼', '鲤鱼', '草鱼', '鲈鱼', '黑鱼'],
    fish: '全部',
    all: [],
    list: []
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    const all = [];
    getSpots().forEach(function (s) {
      (s.reports || []).forEach(function (r) {
        all.push(Object.assign({}, r, { spotName: s.name, spotId: s.id }));
      });
    });
    all.sort(function (a, b) { return b.date.localeCompare(a.date); });
    this.setData({ all: all }, function () {
      this.applyFilter();
    }.bind(this));
  },

  applyFilter() {
    const fish = this.data.fish;
    const list = this.data.all.filter(function (r) {
      return fish === '全部' || r.fish === fish;
    });
    this.setData({ list: list });
  },

  onFishTap(e) {
    this.setData({ fish: e.currentTarget.dataset.fish }, function () {
      this.applyFilter();
    }.bind(this));
  },

  goSpot(e) {
    wx.navigateTo({ url: '/pages/home/spot-detail/spot-detail?id=' + e.currentTarget.dataset.id });
  },

  goPublish() {
    wx.navigateTo({ url: '/pages/home/publish/publish?type=report' });
  }
});
