const mock = require('../../../utils/mock.js');
const util = require('../../../utils/util.js');

function getSpots() {
  const app = getApp();
  const g = app.globalData;
  return (g.wildSpots && g.wildSpots.length) ? g.wildSpots : mock.wildSpots;
}

function getFriendIds() {
  const app = getApp();
  const g = app.globalData;
  const friends = (g.friends && g.friends.length) ? g.friends : mock.friends;
  return friends.map(function (f) { return f.id; });
}

Page({
  data: {
    waterTypes: ['全部', '河流', '水库', '湖泊', '野塘'],
    waterType: '全部',
    cities: ['全部', '厦门', '深圳', '青岛', '杭州', '武汉'],
    city: '全部',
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
    this.setData({ all: getSpots() }, function () {
      this.applyFilter();
    }.bind(this));
  },

  applyFilter() {
    const waterType = this.data.waterType;
    const city = this.data.city;
    const friendIds = getFriendIds();
    const list = this.data.all.filter(function (s) {
      const waterOk = waterType === '全部' || s.waterType === waterType;
      const cityOk = city === '全部' || s.city === city;
      // 可见范围：私密钓位仅主人可见，好友可见仅主人和好友可见，公开人人可见
      const visOk = util.canView(s, 'u1', friendIds);
      return waterOk && cityOk && visOk;
    });
    this.setData({ list: list });
  },

  onWaterTap(e) {
    this.setData({ waterType: e.currentTarget.dataset.type }, function () {
      this.applyFilter();
    }.bind(this));
  },

  onCityTap(e) {
    this.setData({ city: e.currentTarget.dataset.city }, function () {
      this.applyFilter();
    }.bind(this));
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/home/spot-detail/spot-detail?id=' + e.currentTarget.dataset.id });
  },

  goPublish() {
    wx.navigateTo({ url: '/pages/home/publish/publish?type=spot' });
  }
});
