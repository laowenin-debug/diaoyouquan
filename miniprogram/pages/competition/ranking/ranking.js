const mock = require('../../../utils/mock.js');
const api = require('../../../utils/api.js');
const app = getApp();

// 按比赛规则计算排名：
// 总重量→总重降序；最大单尾→单尾降序；有效尾数→尾数降序；
// 分区/团体→按组分组，各组内按总重降序；无规则的活动不设排名
function computeRanking(comp) {
  var entryMap = {};
  (comp.entries || []).forEach(function (e) { entryMap[e.id] = e; });
  var rows = (comp.scores || []).map(function (s) {
    var e = entryMap[s.entryId] || {};
    return {
      entryId: s.entryId,
      no: e.no || '--',
      name: e.name || '未知选手',
      group: e.group || '',
      weight: s.weight,
      count: s.count,
      maxSingle: s.maxSingle,
      by: s.by,
      time: s.time
    };
  });
  var rule = comp.rule || '';
  if (!rule) return { grouped: false, rows: [], groupRows: [] };
  if (rule === '最大单尾') {
    rows.sort(function (a, b) { return b.maxSingle - a.maxSingle; });
  } else if (rule === '有效尾数') {
    rows.sort(function (a, b) { return b.count - a.count; });
  } else if (rule === '分区' || rule === '团体') {
    var groupRows = [];
    (comp.groups || []).forEach(function (g) {
      var gRows = rows.filter(function (r) { return r.group === g; });
      gRows.sort(function (a, b) { return b.weight - a.weight; });
      gRows.forEach(function (r, i) { r.rank = i + 1; });
      if (gRows.length) groupRows.push({ group: g, rows: gRows });
    });
    return { grouped: true, rows: [], groupRows: groupRows };
  } else {
    rows.sort(function (a, b) { return b.weight - a.weight; });
  }
  rows.forEach(function (r, i) { r.rank = i + 1; });
  return { grouped: false, rows: rows, groupRows: [] };
}

Page({
  data: {
    id: '',
    comp: null,
    ranking: [],
    groupRows: [],
    grouped: false,
    locked: false,
    canLock: false,
    entryNames: [],
    appealEntryIndex: 0,
    appealReason: ''
  },

  onLoad(options) {
    this.setData({ id: options.id || '' });
    this.loadComp();
  },

  onShow() {
    this.loadComp();
  },

  loadComp() {
    var all = (app.globalData.competitions && app.globalData.competitions.length)
      ? app.globalData.competitions : mock.competitions;
    var comp = null;
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === this.data.id) { comp = all[i]; break; }
    }
    if (!comp) return;
    var result = computeRanking(comp);
    var entryNames = (comp.entries || []).map(function (e) { return e.no + '号 ' + e.name; });
    var locked = comp.status === '已结束' || !!comp.scoresLocked;
    this.setData({
      comp: comp,
      ranking: result.rows,
      groupRows: result.groupRows,
      grouped: result.grouped,
      locked: locked,
      canLock: comp.status === '进行中' || comp.status === '报名中',
      entryNames: entryNames
    });
  },

  onAppealEntryChange(e) {
    this.setData({ appealEntryIndex: Number(e.detail.value) });
  },

  onAppealReasonInput(e) {
    this.setData({ appealReason: e.detail.value });
  },

  onSubmitAppeal() {
    var that = this;
    var comp = this.data.comp;
    if (!comp) return;
    var reason = (this.data.appealReason || '').trim();
    if (!reason) {
      wx.showToast({ title: '请填写申诉理由', icon: 'none' });
      return;
    }
    var entries = comp.entries || [];
    var entry = entries[this.data.appealEntryIndex];
    // 先调服务端（entry 必须是服务端已有的报名）；失败或没选到选手时回落本地保存。
    function saveLocal(serverAppeal) {
      comp.appeals = comp.appeals || [];
      comp.appeals.unshift(serverAppeal || {
        id: 'ap' + Date.now(),
        entryId: entry ? entry.id : '',
        reason: reason,
        status: '待处理'
      });
      app.saveData();
      that.setData({ appealReason: '' });
      that.loadComp();
    }
    if (!api.USE_API || !entry) {
      saveLocal(null);
      wx.showToast({ title: '申诉已提交', icon: 'success' });
      return;
    }
    api.submitAppeal(comp.id, entry.id, reason).then(function (serverAppeal) {
      saveLocal(serverAppeal);
      wx.showToast({ title: '申诉已同步到服务器', icon: 'success' });
    }, function () {
      saveLocal(null);
      wx.showToast({ title: '申诉已提交（仅本地，未同步）', icon: 'success' });
    });
  },

  onLock() {
    var that = this;
    var comp = this.data.comp;
    if (!comp || !this.data.canLock) return;
    // 先调服务端锁定（只置 scores_locked，不改 status）；失败不改本地状态并提示重试。
    // 锁定是单向的，没有解锁接口。
    function lockLocal(toastTitle) {
      comp.status = '已结束';
      comp.scoresLocked = true;
      app.saveData();
      that.loadComp();
      wx.showToast({ title: toastTitle, icon: 'success' });
    }
    if (!api.USE_API) {
      lockLocal('成绩已锁定，生成赛事档案');
      return;
    }
    api.lockCompetition(comp.id).then(function () {
      lockLocal('成绩已锁定并同步到服务器');
    }, function () {
      wx.showToast({ title: '锁定失败，请重试', icon: 'none' });
    });
  },

  goArchive() {
    wx.navigateTo({ url: '/pages/competition/archive/archive' });
  }
});
