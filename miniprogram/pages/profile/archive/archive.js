const app = getApp();
const mock = require('../../../utils/mock.js');

Page({
  data: {
    trips: 86,
    avgCost: 86,
    fishList: [],
    fishKinds: 0,
    maxSingle: { weight: '5.6斤', fish: '草鱼' },
    spotCount: 0,
    topSpots: [],
    album: [],
    summary: '2026年：出钓86次，钓获5种鱼，最大单尾5.6斤，最常去青龙湖钓场'
  },

  onShow() {
    var g = app.globalData;
    var posts = (g.posts && g.posts.length ? g.posts : mock.posts) || [];
    var wildSpots = (g.wildSpots && g.wildSpots.length ? g.wildSpots : mock.wildSpots) || [];

    // 钓获鱼种统计
    var fishMap = {};
    posts.forEach(function (p) {
      if (!p.fish) return;
      if (!fishMap[p.fish]) fishMap[p.fish] = { fish: p.fish, count: 0, maxWeight: 0 };
      fishMap[p.fish].count += 1;
      var w = parseFloat(p.weight) || 0;
      if (w > fishMap[p.fish].maxWeight) fishMap[p.fish].maxWeight = w;
    });
    var fishList = Object.keys(fishMap).map(function (k) { return fishMap[k]; });
    fishList.sort(function (a, b) { return b.count - a.count; });

    // 最大单尾（取全部动态中重量最大的）
    var maxSingle = { weight: '5.6斤', fish: '草鱼' };
    var maxW = 0;
    posts.forEach(function (p) {
      var w = parseFloat(p.weight) || 0;
      if (w > maxW) { maxW = w; maxSingle = { weight: p.weight, fish: p.fish || '' }; }
    });

    // 去过钓点：动态中提到的钓场 + 我报过鱼情的野钓钓位
    var venueMap = {};
    posts.forEach(function (p) {
      if (!p.venue) return;
      var name = p.venue.split('·')[0].trim();
      if (!venueMap[name]) venueMap[name] = { name: name, type: '钓场', count: 0 };
      venueMap[name].count += 1;
    });
    wildSpots.forEach(function (s) {
      var mine = (s.reports || []).some(function (r) { return r.user === '钓友老陈'; });
      if (mine && !venueMap[s.name]) {
        venueMap[s.name] = { name: s.name, type: '野钓', count: 1 };
      }
    });
    var spots = Object.keys(venueMap).map(function (k) { return venueMap[k]; });
    spots.sort(function (a, b) { return b.count - a.count; });
    var topSpots = spots.slice(0, 5);

    // 最常去的钓点
    var favSpot = topSpots.length ? topSpots[0].name : '青龙湖钓场';

    // 渔获相册：动态图片里的 emoji 去重
    var seen = {};
    var album = [];
    posts.forEach(function (p) {
      (p.images || []).forEach(function (img) {
        if (img.type === 'emoji' && img.value && !seen[img.value]) {
          seen[img.value] = true;
          album.push({ emoji: img.value, fish: p.fish || '', venue: p.venue || '' });
        }
      });
    });

    this.setData({
      fishList: fishList,
      fishKinds: fishList.length,
      maxSingle: maxSingle,
      spotCount: spots.length,
      topSpots: topSpots,
      album: album,
      summary: '2026年：出钓86次，钓获' + fishList.length + '种鱼，最大单尾' + maxSingle.weight + '，最常去' + favSpot
    });
  },

  goTo(e) {
    var url = e.currentTarget.dataset.url;
    if (!url) return;
    var tabPages = ['pages/home/index/index', 'pages/home/spots/spots', 'pages/venue/list/list', 'pages/competition/list/list', 'pages/profile/index/index'];
    if (tabPages.indexOf(url) >= 0) {
      wx.switchTab({ url: '/' + url });
    } else {
      wx.navigateTo({ url: '/' + url });
    }
  }
});
