const mock = require('../../../utils/mock.js');

Page({
  data: {
    searchKeyword: '',
    cityFilter: '全部',
    typeFilter: '全部',
    fishFilter: '全部',
    sortIndex: 0,
    sortOptions: ['默认排序', '价格从低到高', '评分最高'],
    cities: ['全部', '厦门', '深圳', '青岛', '杭州', '武汉'],
    types: ['全部', '黑坑', '休闲', '水库', '竞技'],
    fishes: ['全部', '鲫鱼', '鲤鱼', '草鱼', '鲈鱼', '黑鱼'],
    venues: [],
    filteredVenues: []
  },

  onLoad: function () {
    this.loadVenues();
  },

  onShow: function () {
    this.loadVenues();
  },

  loadVenues: function () {
    var app = getApp();
    var venues = (app.globalData && app.globalData.venues && app.globalData.venues.length)
      ? app.globalData.venues
      : mock.venues;
    var list = venues.map(function (v) {
      var pondCount = v.ponds ? v.ponds.length : 0;
      var spotCount = v.spotCount || 0;
      if (!spotCount && v.ponds) {
        v.ponds.forEach(function (p) {
          spotCount += p.spots ? p.spots.length : 0;
        });
      }
      var freeCount = 0;
      if (v.ponds) {
        v.ponds.forEach(function (p) {
          (p.spots || []).forEach(function (s) {
            if (s.status === '空闲') { freeCount += 1; }
          });
        });
      }
      return {
        id: v.id,
        name: v.name,
        city: v.city,
        type: v.type,
        address: v.address,
        phone: v.phone,
        price: v.price,
        fish: v.fish,
        rating: v.rating,
        emoji: v.emoji,
        color: v.color,
        pondCount: pondCount,
        spotCount: spotCount,
        freeCount: freeCount
      };
    });
    this.setData({ venues: list });
    this.applyFilter();
  },

  applyFilter: function () {
    var d = this.data;
    var keyword = (d.searchKeyword || '').trim();
    var result = d.venues.filter(function (v) {
      if (keyword && v.name.indexOf(keyword) < 0 && v.city.indexOf(keyword) < 0) {
        return false;
      }
      if (d.cityFilter !== '全部' && v.city !== d.cityFilter) { return false; }
      if (d.typeFilter !== '全部' && v.type !== d.typeFilter) { return false; }
      if (d.fishFilter !== '全部' && (!v.fish || v.fish.indexOf(d.fishFilter) < 0)) { return false; }
      return true;
    });
    if (d.sortIndex === 1) {
      result.sort(function (a, b) { return a.price - b.price; });
    } else if (d.sortIndex === 2) {
      result.sort(function (a, b) { return b.rating - a.rating; });
    }
    this.setData({ filteredVenues: result });
  },

  onSearchInput: function (e) {
    this.setData({ searchKeyword: e.detail.value });
    this.applyFilter();
  },

  onClearSearch: function () {
    this.setData({ searchKeyword: '' });
    this.applyFilter();
  },

  onCityTap: function (e) {
    this.setData({ cityFilter: e.currentTarget.dataset.city });
    this.applyFilter();
  },

  onTypeTap: function (e) {
    this.setData({ typeFilter: e.currentTarget.dataset.type });
    this.applyFilter();
  },

  onFishTap: function (e) {
    this.setData({ fishFilter: e.currentTarget.dataset.fish });
    this.applyFilter();
  },

  onSortChange: function (e) {
    this.setData({ sortIndex: Number(e.detail.value) });
    this.applyFilter();
  },

  goDetail: function (e) {
    var id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/venue/detail/detail?id=' + id });
  },

  goApply: function () {
    wx.navigateTo({ url: '/pages/merchant/apply/apply' });
  }
});
