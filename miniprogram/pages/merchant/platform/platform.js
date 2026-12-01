const mock = require('../../../utils/mock.js');
const api = require('../../../utils/api.js');

const DEFAULT_APPS = [
  { name: '星河湾夜钓场', applicant: '王老板', phone: '13112345678', date: '2026-11-28', status: '待审核' },
  { name: '望月湖垂钓基地', applicant: '陈老板', phone: '13212345678', date: '2026-11-27', status: '待审核' }
];

Page({
  data: {
    applications: [],
    clubs: [],
    pendingClubs: [],
    passedClubCount: 0,
    appeals: [],
    users: []
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    this.loadData();
  },

  getCtx() {
    var app = getApp();
    return { app: app, g: (app && app.globalData) || {} };
  },

  loadData() {
    var ctx = this.getCtx();
    var self = this;
    var apps = DEFAULT_APPS.slice();
    try {
      var saved = wx.getStorageSync('diaoyouquan_applications');
      if (saved && saved.length) { apps = saved; }
    } catch (e) {}
    // 接线后：平台审核列表以服务端为准（申请页提交的就在里面）；
    // 服务端拉取成功后，本地那两条演示申请不再显示，只保留未同步到服务端的本地申请。
    // 拉取失败则沿用本地数据，不报错打扰。
    var finish = function (serverApps) {
      if (serverApps) {
        var merged = serverApps.slice();
        apps.forEach(function (a) {
          if (!a.mine || a.serverId) { return; }
          var dup = merged.some(function (s) { return s.name === a.name && s.phone === a.phone; });
          if (!dup) { merged.push(a); }
        });
        apps = merged;
      }
      self.renderLists(ctx, apps);
    };
    if (api.USE_API) {
      api.listMerchantApplications().then(function (list) {
        finish(list || []);
      }, function (err) {
        console.warn('[api] 平台申请列表拉取失败，仅显示本地', err);
        finish(null);
      });
    } else {
      finish(null);
    }
  },

  renderLists(ctx, apps) {
    var clubs = (ctx.g.clubs && ctx.g.clubs.length ? ctx.g.clubs : mock.clubs).slice();
    var comps = (ctx.g.competitions && ctx.g.competitions.length ? ctx.g.competitions : mock.competitions);
    var users = (ctx.g.users && ctx.g.users.length ? ctx.g.users : mock.users).slice();
    var pendingClubs = clubs.filter(function (c) { return c.status === '待审核'; });
    var passedClubCount = 0;
    clubs.forEach(function (c) {
      if (c.status === '已通过') { passedClubCount += 1; }
    });
    var appeals = [];
    comps.forEach(function (c) {
      (c.appeals || []).forEach(function (a) {
        var entryName = '';
        (c.entries || []).forEach(function (en) {
          if (en.id === a.entryId) { entryName = en.name; }
        });
        appeals.push({
          compId: c.id,
          compName: c.name,
          appealId: a.id,
          entryId: a.entryId,
          entryName: entryName,
          reason: a.reason,
          status: a.status
        });
      });
    });
    this.setData({
      applications: apps,
      clubs: clubs,
      pendingClubs: pendingClubs,
      passedClubCount: passedClubCount,
      appeals: appeals,
      users: users
    });
  },

  saveAll() {
    var ctx = this.getCtx();
    ctx.g.clubs = this.data.clubs;
    ctx.g.users = this.data.users;
    if (ctx.app && ctx.app.saveData) { ctx.app.saveData(); }
    try {
      wx.setStorageSync('diaoyouquan_applications', this.data.applications);
    } catch (e) {}
  },

  approveApp(e) {
    this.setAppStatus(Number(e.currentTarget.dataset.index), '已通过', '已通过入驻审核');
  },

  rejectApp(e) {
    this.setAppStatus(Number(e.currentTarget.dataset.index), '已拒绝', '已拒绝入驻申请');
  },

  setAppStatus(idx, status, toast) {
    var apps = this.data.applications.slice();
    if (!apps[idx]) { return; }
    var self = this;
    // 服务端申请：先调平台审核接口（通过还会给申请人建商户），成功才改状态；
    // 失败不改本地状态，提示重试。本地申请沿用原来的本地改法。
    if (api.USE_API && apps[idx].serverId) {
      var call = status === '已通过'
        ? api.approveMerchantApplication(apps[idx].serverId)
        : api.rejectMerchantApplication(apps[idx].serverId);
      call.then(function (updated) {
        apps[idx].status = updated.status || status;
        self.setData({ applications: apps });
        self.saveAll();
        wx.showToast({ title: toast + '（已同步到服务器）', icon: 'success' });
      }, function (err) {
        console.warn('[api] 审核申请失败', err);
        wx.showToast({ title: '同步失败，请重试', icon: 'none' });
      });
      return;
    }
    apps[idx].status = status;
    this.setData({ applications: apps });
    this.saveAll();
    wx.showToast({ title: toast, icon: 'success' });
  },

  approveClub(e) {
    this.setClubStatus(e.currentTarget.dataset.id, '已通过', '已通过审核，俱乐部可发布活动');
  },

  rejectClub(e) {
    this.setClubStatus(e.currentTarget.dataset.id, '已拒绝', '已拒绝该俱乐部申请');
  },

  setClubStatus(id, status, toast) {
    var clubs = this.data.clubs.slice();
    clubs.forEach(function (c) {
      if (c.id === id) { c.status = status; }
    });
    this.setData({ clubs: clubs });
    this.saveAll();
    this.loadData();
    wx.showToast({ title: toast, icon: 'success' });
  },

  handleAppeal(e) {
    var compId = e.currentTarget.dataset.comp;
    var appealId = e.currentTarget.dataset.appeal;
    var ctx = this.getCtx();
    var comps = ctx.g.competitions || mock.competitions;
    comps.forEach(function (c) {
      if (c.id === compId) {
        (c.appeals || []).forEach(function (a) {
          if (a.id === appealId) { a.status = '已处理'; }
        });
      }
    });
    this.saveAll();
    this.loadData();
    wx.showToast({ title: '申诉已处理', icon: 'success' });
  },

  toggleMute(e) {
    var id = e.currentTarget.dataset.id;
    var label = '';
    var users = this.data.users.slice();
    users.forEach(function (u) {
      if (u.id === id) {
        u.muted = !u.muted;
        label = u.muted ? '已禁言' : '已取消禁言';
      }
    });
    this.setData({ users: users });
    this.saveAll();
    wx.showToast({ title: label, icon: 'success' });
  },

  toggleBan(e) {
    var id = e.currentTarget.dataset.id;
    var label = '';
    var users = this.data.users.slice();
    users.forEach(function (u) {
      if (u.id === id) {
        u.banned = !u.banned;
        label = u.banned ? '已拉黑' : '已取消拉黑';
      }
    });
    this.setData({ users: users });
    this.saveAll();
    wx.showToast({ title: label, icon: 'success' });
  }
});
