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
    spot: null,
    fav: false,
    photos: ['🌊', '🎣', '🐟', '🌿'],
    envIntro: ''
  },

  onLoad(options) {
    const id = options.id || '';
    const spot = getSpots().find(function (s) { return s.id === id; }) || null;
    if (!spot) {
      wx.showToast({ title: '钓位不存在', icon: 'none' });
      return;
    }
    // 直达链接也要守可见范围：私密/好友可见的钓位，不对无权查看者开放
    if (!util.canView(spot, 'u1', getFriendIds())) {
      wx.showToast({ title: '该钓位仅发布者或好友可见', icon: 'none' });
      setTimeout(function () { wx.navigateBack(); }, 800);
      return;
    }
    const intro = spot.waterType + '钓位，位于' + spot.area + '，水域环境自然，出鱼以' +
      ((spot.reports && spot.reports.length) ? spot.reports[0].fish : '鲫鱼') + '为主，适合台钓、路亚等多种钓法。';
    this.setData({ spot: spot, envIntro: intro });
  },

  onSpotImageTap(e) {
    util.previewImages(e.currentTarget.dataset.src, (this.data.spot && this.data.spot.images) || []);
  },

  onFavTap() {
    const fav = !this.data.fav;
    this.setData({ fav: fav });
    wx.showToast({ title: fav ? '已收藏' : '已取消收藏', icon: 'none' });
  },

  onNavTap() {
    if (this.data.spot && this.data.spot.isBanned) {
      wx.showToast({ title: '禁钓区，请勿前往', icon: 'none' });
      return;
    }
    wx.showToast({ title: '导航演示', icon: 'none' });
  },

  goReports() {
    wx.navigateTo({ url: '/pages/home/reports/reports' });
  },

  goPublish() {
    wx.navigateTo({ url: '/pages/home/publish/publish?type=report' });
  }
});
