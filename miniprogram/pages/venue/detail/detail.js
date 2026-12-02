const mock = require('../../../utils/mock.js');
const util = require('../../../utils/util.js');

// 按鱼塘类型给出的收费规则文案（本地展示规则，无支付功能）
function chargeRule(type) {
  if (type === '黑坑') {
    return '按场次收费：上午场 / 下午场 / 夜钓场，单场价格见钓位，超时按小时加收。';
  }
  if (type === '竞技') {
    return '按场次收费：平时按天计费，比赛场次按赛事报名费另行计价。';
  }
  if (type === '海钓') {
    return '按天收费：岸钓按天计费，船钓按小时计费，钓具租赁费用另计。';
  }
  if (type === '夜钓') {
    return '按小时收费：夜钓场 18:00 至次日 02:00，按小时计费，不足一小时按一小时计。';
  }
  if (type === '水库' || type === '大物塘') {
    return '按天收费：全天通钓，钓位价格见下方，超时按小时加收。';
  }
  return '按天收费：全天通钓，钓位价格见下方，节假日价格以钓场公示为准。';
}

function statusClass(status) {
  if (status === '空闲') { return 'st-free'; }
  if (status === '已预约') { return 'st-booked'; }
  if (status === '使用中') { return 'st-using'; }
  if (status === '维修中') { return 'st-repair'; }
  return 'st-free';
}

Page({
  data: {
    venueId: '',
    venue: null,
    ponds: [],
    chargeRules: [],
    stockingList: [],
    relatedPosts: [],
    freeCount: 0,
    totalSpots: 0
  },

  onLoad: function (options) {
    var id = (options && options.id) || '';
    this.setData({ venueId: id });
    this.loadVenue(id);
  },

  onShow: function () {
    if (this.data.venueId) {
      this.loadVenue(this.data.venueId);
    }
  },

  loadVenue: function (id) {
    var app = getApp();
    var venues = (app.globalData && app.globalData.venues && app.globalData.venues.length)
      ? app.globalData.venues
      : mock.venues;
    var stocking = (app.globalData && app.globalData.stocking && app.globalData.stocking.length)
      ? app.globalData.stocking
      : mock.stocking;
    var posts = (app.globalData && app.globalData.posts && app.globalData.posts.length)
      ? app.globalData.posts
      : mock.posts;

    var venue = null;
    for (var i = 0; i < venues.length; i++) {
      if (venues[i].id === id) { venue = venues[i]; break; }
    }
    if (!venue) {
      wx.showToast({ title: '未找到该钓场', icon: 'none' });
      this.setData({ venue: null, ponds: [], chargeRules: [], stockingList: [], relatedPosts: [] });
      return;
    }

    var ponds = (venue.ponds || []).map(function (p) {
      var spots = (p.spots || []).map(function (s) {
        return {
          id: s.id,
          no: s.no,
          status: s.status,
          price: s.price,
          statusClass: statusClass(s.status)
        };
      });
      return {
        id: p.id,
        name: p.name,
        type: p.type,
        price: p.price,
        spots: spots,
        freeCount: spots.filter(function (s) { return s.status === '空闲'; }).length
      };
    });

    var totalSpots = 0;
    var freeCount = 0;
    ponds.forEach(function (p) {
      totalSpots += p.spots.length;
      freeCount += p.freeCount;
    });

    var chargeRules = ponds.map(function (p) {
      return { pondId: p.id, pondName: p.name, pondType: p.type, rule: chargeRule(p.type) };
    });

    var stockingList = stocking
      .filter(function (s) { return s.venueId === id; })
      .sort(function (a, b) { return b.date < a.date ? -1 : (b.date > a.date ? 1 : 0); })
      .map(function (s) {
        return {
          id: s.id,
          date: s.date,
          pondName: s.pondName,
          fish: s.fish,
          qty: s.qty,
          weight: s.weight,
          supplier: s.supplier
        };
      });

    var relatedPosts = posts
      .filter(function (p) {
        return p.status === 'approved' && p.venue && p.venue.indexOf(venue.name) >= 0;
      })
      .slice(0, 3)
      .map(function (p) {
        return {
          id: p.id,
          name: p.name,
          emoji: p.emoji,
          avatarColor: p.avatarColor,
          time: p.time,
          text: p.text,
          venue: p.venue,
          fish: p.fish,
          weight: p.weight,
          likes: p.likes
        };
      });

    this.setData({
      venue: {
        id: venue.id,
        name: venue.name,
        city: venue.city,
        type: venue.type,
        address: venue.address,
        phone: venue.phone,
        price: venue.price,
        fish: venue.fish,
        rating: venue.rating,
        emoji: venue.emoji,
        color: venue.color,
        intro: venue.intro,
        images: venue.images || [],
        pondCount: ponds.length
      },
      ponds: ponds,
      chargeRules: chargeRules,
      stockingList: stockingList,
      relatedPosts: relatedPosts,
      freeCount: freeCount,
      totalSpots: totalSpots
    });
  },

  // 点环境图放大：只放大真图（venue.images 全是上传返回的 URL）
  onVenueImageTap: function (e) {
    util.previewImages(e.currentTarget.dataset.src, (this.data.venue && this.data.venue.images) || []);
  },

  onCall: function () {
    var v = this.data.venue;
    if (!v || !v.phone) { return; }
    wx.showToast({ title: '电话演示：' + v.phone, icon: 'none', duration: 2500 });
  },

  onNav: function () {
    wx.showToast({ title: '导航演示', icon: 'none' });
  },

  onSpotTap: function (e) {
    var d = e.currentTarget.dataset;
    if (d.status === '维修中') {
      wx.showToast({ title: d.no + '号钓位维修中，不可预约', icon: 'none' });
      return;
    }
    wx.showToast({ title: d.pond + ' ' + d.no + '号：' + d.status + '，¥' + d.price + '/天', icon: 'none' });
  },

  goBooking: function () {
    wx.navigateTo({ url: '/pages/booking/create/create?venueId=' + this.data.venueId });
  },

  goCompetition: function () {
    wx.navigateTo({ url: '/pages/competition/list/list' });
  }
});
