const mock = require('../../../utils/mock.js');
const app = getApp();

// 取每场比赛的第一名：按规则排序后取首位；分区/团体取各组第一中的总重最高者
function topEntry(comp) {
  var entryMap = {};
  (comp.entries || []).forEach(function (e) { entryMap[e.id] = e; });
  var rows = (comp.scores || []).map(function (s) {
    var e = entryMap[s.entryId] || {};
    return { name: e.name || '未知选手', group: e.group || '', weight: s.weight, count: s.count, maxSingle: s.maxSingle };
  });
  if (!rows.length) return null;
  var rule = comp.rule || '';
  if (rule === '最大单尾') {
    rows.sort(function (a, b) { return b.maxSingle - a.maxSingle; });
  } else if (rule === '有效尾数') {
    rows.sort(function (a, b) { return b.count - a.count; });
  } else {
    rows.sort(function (a, b) { return b.weight - a.weight; });
  }
  return rows[0];
}

Page({
  data: {
    items: []
  },

  onLoad() {
    this.loadArchive();
  },

  onShow() {
    this.loadArchive();
  },

  loadArchive() {
    var all = (app.globalData.competitions && app.globalData.competitions.length)
      ? app.globalData.competitions : mock.competitions;
    var items = all
      .filter(function (c) { return c.status === '已结束'; })
      .map(function (c) {
        var winner = topEntry(c);
        return {
          id: c.id,
          name: c.name,
          type: c.type,
          date: c.date,
          weekday: c.weekday || '',
          venueName: c.venueName,
          pondName: c.pondName,
          registered: c.registered,
          fee: c.fee,
          prize: c.prize,
          rule: c.rule,
          appealsCount: (c.appeals || []).length,
          income: c.registered * c.fee,
          winnerName: winner ? winner.name : '暂无成绩',
          winnerWeight: winner ? winner.weight : 0,
          winnerCount: winner ? winner.count : 0,
          winnerMaxSingle: winner ? winner.maxSingle : 0
        };
      });
    this.setData({ items: items });
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/competition/detail/detail?id=' + e.currentTarget.dataset.id });
  },

  goRanking(e) {
    wx.navigateTo({ url: '/pages/competition/ranking/ranking?id=' + e.currentTarget.dataset.id });
  }
});
