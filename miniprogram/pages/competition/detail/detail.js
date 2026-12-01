const mock = require('../../../utils/mock.js');
const api = require('../../../utils/api.js');
const app = getApp();

Page({
  data: {
    id: '',
    comp: null,
    grouped: [],
    appealText: '',
    hasSigned: false,
    canSignup: false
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
    var hasSigned = false;
    (comp.entries || []).forEach(function (e) {
      if (e.name === '钓友老陈') hasSigned = true;
    });
    var canSignup = comp.status === '报名中' && comp.registered < comp.capacity && !hasSigned;
    var grouped = [];
    (comp.groups || []).forEach(function (g) {
      var members = (comp.entries || []).filter(function (e) { return e.group === g; });
      grouped.push({ group: g, members: members });
    });
    this.setData({ comp: comp, grouped: grouped, hasSigned: hasSigned, canSignup: canSignup });
  },

  onSignup() {
    var that = this;
    var comp = this.data.comp;
    if (!comp || !this.data.canSignup) return;
    var groups = comp.groups || [];
    var group = groups.length ? groups[comp.registered % groups.length] : '';
    // 先调服务端，成功用服务端报名（含服务端参赛号）；失败回落本地保存。
    // 注意：服务端报名暂无分组（分组抽签接口未接），新选手在“分组抽签结果”里
    // 不显示，等裁判抽签后才有分组；但报名本身已生效，计分页能选到他。
    function saveLocal(serverEntry) {
      var entry = serverEntry || {
        id: 'e' + Date.now(),
        name: '钓友老陈',
        phone: '13800000000',
        no: String(comp.registered + 1).padStart(2, '0'),
        group: group,
        checkedIn: false
      };
      comp.entries = comp.entries || [];
      comp.entries.push(entry);
      comp.registered = comp.registered + 1;
      app.saveData();
      that.loadComp();
    }
    if (!api.USE_API) {
      saveLocal(null);
      wx.showToast({ title: '报名成功', icon: 'success' });
      return;
    }
    api.signupCompetition(comp.id, '钓友老陈', '13800000000').then(function (entry) {
      saveLocal(entry);
      wx.showToast({ title: '报名已同步到服务器', icon: 'success' });
    }, function () {
      saveLocal(null);
      wx.showToast({ title: '报名成功（仅本地，未同步）', icon: 'success' });
    });
  },

  onAppealInput(e) {
    this.setData({ appealText: e.detail.value });
  },

  onSubmitAppeal() {
    var comp = this.data.comp;
    var text = (this.data.appealText || '').trim();
    if (!comp) return;
    if (!text) {
      wx.showToast({ title: '请先填写申诉内容', icon: 'none' });
      return;
    }
    comp.appeals = comp.appeals || [];
    comp.appeals.unshift({
      id: 'ap' + Date.now(),
      entryId: '',
      reason: text,
      status: '待处理'
    });
    app.saveData();
    this.setData({ appealText: '' });
    this.loadComp();
    wx.showToast({ title: '申诉已提交', icon: 'success' });
  },

  goScore() {
    wx.navigateTo({ url: '/pages/competition/score/score?id=' + this.data.id });
  },

  goRanking() {
    wx.navigateTo({ url: '/pages/competition/ranking/ranking?id=' + this.data.id });
  }
});
