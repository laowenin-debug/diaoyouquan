const mock = require('../../../utils/mock.js');

Page({
  data: {
    keyword: '',
    city: '全部',
    cities: ['全部', '厦门', '深圳', '青岛', '杭州', '武汉'],
    clubs: [],
    filteredClubs: []
  },

  onLoad: function () {
    this.loadClubs();
  },

  onShow: function () {
    this.loadClubs();
  },

  loadClubs: function () {
    var app = getApp();
    var clubs = (app.globalData.clubs && app.globalData.clubs.length) ? app.globalData.clubs : mock.clubs;
    this.setData({ clubs: clubs });
    this.applyFilter();
  },

  applyFilter: function () {
    var keyword = this.data.keyword.trim();
    var city = this.data.city;
    var list = this.data.clubs.filter(function (c) {
      var byCity = city === '全部' || c.city === city;
      var byKeyword = !keyword || c.name.indexOf(keyword) !== -1 || c.leader.indexOf(keyword) !== -1 || (c.intro && c.intro.indexOf(keyword) !== -1);
      return byCity && byKeyword;
    });
    this.setData({ filteredClubs: list });
  },

  onSearchInput: function (e) {
    this.setData({ keyword: e.detail.value });
    this.applyFilter();
  },

  onCityTap: function (e) {
    this.setData({ city: e.currentTarget.dataset.city });
    this.applyFilter();
  },

  onClubTap: function (e) {
    wx.navigateTo({ url: '/pages/club/detail/detail?id=' + e.currentTarget.dataset.id });
  },

  goApply: function () {
    wx.navigateTo({ url: '/pages/club/apply/apply' });
  }
});
