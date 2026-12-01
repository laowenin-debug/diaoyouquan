const mock = require('../../../utils/mock.js');
const util = require('../../../utils/util.js');

function getPosts() {
  const app = getApp();
  const g = app.globalData;
  return (g.posts && g.posts.length) ? g.posts : mock.posts;
}

function getSpots() {
  const app = getApp();
  const g = app.globalData;
  return (g.wildSpots && g.wildSpots.length) ? g.wildSpots : mock.wildSpots;
}

function getVenues() {
  const app = getApp();
  const g = app.globalData;
  return (g.venues && g.venues.length) ? g.venues : mock.venues;
}

Page({
  data: {
    cities: ['厦门', '深圳', '青岛', '杭州', '武汉'],
    city: '厦门',
    keyword: '',
    searching: false,
    searchResults: [],
    hotSpots: [],
    todayReports: [],
    feed: [],
    todayWeather: null,
    todayIndexText: ''
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    const app = getApp();
    const myPosts = app.globalData.myPosts || [];
    const friendIds = ((app.globalData.friends && app.globalData.friends.length) ? app.globalData.friends : mock.friends).map(function (f) { return f.id; });
    const approved = getPosts().filter(function (p) { return p.status === 'approved' && util.canView(p, 'u1', friendIds); });
    const feed = myPosts.concat(approved.filter(function (p) {
      return !myPosts.some(function (m) { return m.id === p.id; });
    }));
    // 可见范围过滤后，再取热门钓位和今日鱼情
    const spots = getSpots().filter(function (s) { return util.canView(s, 'u1', friendIds); });
    const sorted = spots.slice().sort(function (a, b) { return b.visits - a.visits; });
    const citySpots = sorted.filter(function (s) { return s.city === this.data.city; }.bind(this));
    const hotSpots = (citySpots.length ? citySpots : sorted).slice(0, 4);
    const today = [];
    spots.forEach(function (s) {
      (s.reports || []).forEach(function (r) {
        if (r.date === '2026-11-28') {
          today.push(Object.assign({}, r, { spotName: s.name, spotId: s.id }));
        }
      });
    });
    const weatherMap = (app.globalData.weather && app.globalData.weather[this.data.city]) || mock.weather[this.data.city];
    const todayWeather = weatherMap ? weatherMap[0] : null;
    this.setData({
      hotSpots: hotSpots,
      todayReports: today.slice(0, 5),
      feed: feed,
      todayWeather: todayWeather,
      todayIndexText: todayWeather ? util.fishingIndexText(todayWeather.index) : ''
    });
  },

  onCityTap(e) {
    this.setData({ city: e.currentTarget.dataset.city });
    this.loadData();
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value });
    if (!e.detail.value.trim()) {
      this.setData({ searching: false, searchResults: [] });
    }
  },

  onSearchConfirm() {
    this.doSearch();
  },

  onSearchTap() {
    this.doSearch();
  },

  doSearch() {
    const kw = this.data.keyword.trim();
    if (!kw) {
      this.setData({ searching: false, searchResults: [] });
      return;
    }
    const app = getApp();
    const friendIds = ((app.globalData.friends && app.globalData.friends.length) ? app.globalData.friends : mock.friends).map(function (f) { return f.id; });
    const results = [];
    getPosts().forEach(function (p) {
      if (((p.text || '') + p.name + (p.fish || '') + (p.venue || '')).indexOf(kw) > -1 && util.canView(p, 'u1', friendIds)) {
        results.push({ kind: '动态', id: p.id, title: p.text.slice(0, 20), sub: p.name + ' · ' + (p.fish || '') });
      }
    });
    getVenues().forEach(function (v) {
      if ((v.name + v.city + v.address).indexOf(kw) > -1) {
        results.push({ kind: '钓场', id: v.id, title: v.name, sub: v.city + ' · ' + v.type + ' · ¥' + v.price + '/天' });
      }
    });
    getSpots().forEach(function (s) {
      if ((s.name + s.area + s.waterType).indexOf(kw) > -1 && util.canView(s, 'u1', friendIds)) {
        results.push({ kind: '野钓钓位', id: s.id, title: s.name, sub: s.area + ' · ' + s.waterType });
      }
    });
    this.setData({ searching: true, searchResults: results });
  },

  onClearSearch() {
    this.setData({ keyword: '', searching: false, searchResults: [] });
  },

  onSearchResultTap(e) {
    const kind = e.currentTarget.dataset.kind;
    const id = e.currentTarget.dataset.id;
    if (kind === '野钓钓位') {
      wx.navigateTo({ url: '/pages/home/spot-detail/spot-detail?id=' + id });
    } else if (kind === '钓场') {
      wx.navigateTo({ url: '/pages/venue/detail/detail?id=' + id });
    } else {
      wx.showToast({ title: '已找到相关动态', icon: 'none' });
    }
  },

  goSpots() {
    wx.switchTab({ url: '/pages/home/spots/spots' });
  },

  goReports() {
    wx.navigateTo({ url: '/pages/home/reports/reports' });
  },

  goTools() {
    wx.navigateTo({ url: '/pages/home/tools/tools' });
  },

  goVenues() {
    wx.switchTab({ url: '/pages/venue/list/list' });
  },

  goSpotDetail(e) {
    wx.navigateTo({ url: '/pages/home/spot-detail/spot-detail?id=' + e.currentTarget.dataset.id });
  },

  goReportSpot(e) {
    wx.navigateTo({ url: '/pages/home/spot-detail/spot-detail?id=' + e.currentTarget.dataset.id });
  },

  goPublish() {
    wx.navigateTo({ url: '/pages/home/publish/publish' });
  },

  onPostLike(e) {
    const id = e.detail.id;
    const feed = this.data.feed.map(function (p) {
      if (p.id === id) {
        const liked = !p.liked;
        return Object.assign({}, p, { liked: liked, likes: p.likes + (liked ? 1 : -1) });
      }
      return p;
    });
    this.setData({ feed: feed });
  },

  onPostComment() {
    wx.showToast({ title: '评论功能演示', icon: 'none' });
  },

  onPostTap() {
    wx.showToast({ title: '动态详情演示', icon: 'none' });
  }
});
