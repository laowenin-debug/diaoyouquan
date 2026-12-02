const mock = require('../../../utils/mock.js');
const api = require('../../../utils/api.js');
// v2.3 C 组：管理员数据管理端调用（钓场/野钓点/动态/商品的改删）。
// 入口门禁按现有方式保持：在「我的」页只有 role === '平台管理员' ||
// isAdmin 时才显示平台管理入口；写操作一律由服务端按 token 的 role 校验。
const admin = require('../../../utils/admin.js');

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
    users: [],
    // v2.3 C 组：数据管理（管理员可查看/修改/删除全部数据）
    adminTabs: [
      { key: 'venues', label: '钓场' },
      { key: 'wildSpots', label: '野钓点' },
      { key: 'posts', label: '动态' },
      { key: 'products', label: '商品' }
    ],
    adminTab: 'venues',
    adminVenues: [],
    adminWildSpots: [],
    adminPosts: [],
    adminProducts: [],
    adminCurrentList: [],
    adminLoading: false,
    adminError: '',
    editing: null,
    editFields: [],
    editForm: {},
    // v2.3：平台设置——小程序内标题（管理员可改）
    appNameSetting: '钓友圈',
    appNameSaving: false
  },

  onLoad() {
    this.loadData();
    this.loadAppName();
  },

  onShow() {
    this.loadData();
    this.loadAppName();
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
    this.loadAdminData();
  },

  // ---- v2.3 C 组：数据管理 ----
  // 服务端列表成功则用服务端数据；拉取失败（未登录/非管理员/网络问题）
  // 记一条 adminError，并回落到本地 mock 数据仅作展示，改删仍走服务端
  // 校验，失败会弹 toast，不会静默改本地假数据。
  loadAdminData() {
    var ctx = this.getCtx();
    var self = this;
    this.setData({ adminLoading: true, adminError: '' });
    var applyLists = function (lists) {
      var venues = self._withAdminDisplay(lists.venues || [], 'venues');
      var wildSpots = self._withAdminDisplay(lists.wildSpots || [], 'wildSpots');
      var posts = self._withAdminDisplay(lists.posts || [], 'posts');
      var products = self._withAdminDisplay(lists.products || [], 'products');
      self.setData({
        adminVenues: venues,
        adminWildSpots: wildSpots,
        adminPosts: posts,
        adminProducts: products,
        adminCurrentList: self._adminListByTab(self.data.adminTab, {
          venues: venues, wildSpots: wildSpots, posts: posts, products: products
        }),
        adminLoading: false
      });
    };
    if (!api.USE_API) {
      applyLists(this._adminFallbackLists(ctx));
      return;
    }
    Promise.all([
      admin.listVenues().catch(function () { return null; }),
      admin.listWildSpots().catch(function () { return null; }),
      admin.listPosts().catch(function () { return null; }),
      admin.listProducts().catch(function () { return null; })
    ]).then(function (results) {
      var failed = results.filter(function (r) { return r === null; }).length;
      if (failed === 4) {
        self.setData({ adminError: '数据管理列表拉取失败（请检查登录与管理员权限），暂显示本地数据' });
        applyLists(self._adminFallbackLists(ctx));
        return;
      }
      if (failed > 0) {
        self.setData({ adminError: '部分数据列表拉取失败，失败的分类暂显示本地数据' });
      }
      var fallback = self._adminFallbackLists(ctx);
      applyLists({
        venues: results[0] || fallback.venues,
        wildSpots: results[1] || fallback.wildSpots,
        posts: results[2] || fallback.posts,
        products: results[3] || fallback.products
      });
    });
  },

  _adminFallbackLists(ctx) {
    var g = ctx.g || {};
    return {
      venues: (g.venues && g.venues.length ? g.venues : mock.venues).slice(),
      wildSpots: (g.wildSpots && g.wildSpots.length ? g.wildSpots : mock.wildSpots).slice(),
      posts: (g.posts && g.posts.length ? g.posts : mock.posts).slice(),
      products: (g.products && g.products.length ? g.products : mock.products).slice()
    };
  },

  _adminListByTab(tab, lists) {
    lists = lists || {
      venues: this.data.adminVenues,
      wildSpots: this.data.adminWildSpots,
      posts: this.data.adminPosts,
      products: this.data.adminProducts
    };
    return lists[tab] || [];
  },

  // 服务端返回 snake_case、本地 mock 是 camelCase，展示字段做兼容；
  // _title/_sub 只供本页列表展示，不写回服务端。
  _withAdminDisplay(list, kind) {
    return list.map(function (item) {
      var title = item.name || item.text || item.id || '';
      var sub = '';
      if (kind === 'venues') {
        sub = (item.city || '') + ' · ' + (item.type || '') + ' · ¥' + (item.price == null ? '-' : item.price);
      } else if (kind === 'wildSpots') {
        sub = (item.city || '') + ' · ' + (item.area || '') + ' · ' + (item.water_type || item.waterType || '');
      } else if (kind === 'posts') {
        sub = (item.name || '') + ' · ' + (item.status || '') + ' · ' + (item.visibility || '');
      } else if (kind === 'products') {
        sub = (item.category || '') + ' · ¥' + (item.price == null ? '-' : item.price) + ' · 库存 ' + (item.stock == null ? '-' : item.stock);
      }
      item._title = title;
      item._sub = sub;
      return item;
    });
  },

  _adminErrText(err) {
    if (err && err.data && err.data.detail) { return err.data.detail; }
    if (err && err.message) { return err.message; }
    return '操作失败，请重试';
  },

  switchAdminTab(e) {
    var tab = e.currentTarget.dataset.tab;
    this.setData({
      adminTab: tab,
      adminCurrentList: this._adminListByTab(tab),
      editing: null,
      editFields: [],
      editForm: {}
    });
  },

  _findAdminItem(kind, id) {
    var list = this._adminListByTab(kind === 'wildSpots' ? 'wildSpots' : kind);
    var found = null;
    (list || []).forEach(function (item) {
      if (String(item.id) === String(id)) { found = item; }
    });
    return found;
  },

  viewAdminItem(e) {
    var kind = e.currentTarget.dataset.kind;
    var item = this._findAdminItem(kind, e.currentTarget.dataset.id);
    if (!item) { return; }
    if (kind === 'venues') {
      wx.navigateTo({ url: '/pages/venue/detail/detail?id=' + item.id });
      return;
    }
    if (kind === 'wildSpots') {
      wx.navigateTo({ url: '/pages/home/spot-detail/spot-detail?id=' + item.id });
      return;
    }
    // 动态/商品暂无独立详情页，弹窗展示关键字段
    var lines = [];
    if (kind === 'posts') {
      lines.push('作者：' + (item.name || ''));
      lines.push('状态：' + (item.status || '') + ' · ' + (item.visibility || ''));
      lines.push('内容：' + (item.text || ''));
    } else {
      lines.push('分类：' + (item.category || ''));
      lines.push('价格：¥' + (item.price == null ? '-' : item.price) + ' · 库存 ' + (item.stock == null ? '-' : item.stock));
      lines.push('描述：' + (item.desc || ''));
    }
    wx.showModal({ title: item.name || item.id, content: lines.join('\n'), showCancel: false });
  },

  startEditAdmin(e) {
    var kind = e.currentTarget.dataset.kind;
    var item = this._findAdminItem(kind, e.currentTarget.dataset.id);
    if (!item) { return; }
    var fields = [];
    var form = {};
    if (kind === 'venues') {
      fields = [
        { key: 'name', label: '名称' },
        { key: 'city', label: '城市' },
        { key: 'price', label: '价格', type: 'number' },
        { key: 'intro', label: '简介' }
      ];
      form = { name: item.name || '', city: item.city || '', price: item.price == null ? '' : String(item.price), intro: item.intro || '' };
    } else if (kind === 'wildSpots') {
      fields = [
        { key: 'name', label: '名称' },
        { key: 'city', label: '城市' },
        { key: 'area', label: '区域' },
        { key: 'visibility', label: '可见性（public/friends/private）' }
      ];
      form = { name: item.name || '', city: item.city || '', area: item.area || '', visibility: item.visibility || 'public' };
    } else if (kind === 'posts') {
      fields = [
        { key: 'text', label: '内容' },
        { key: 'status', label: '状态（approved/pending）' },
        { key: 'visibility', label: '可见性（public/friends/private）' }
      ];
      form = { text: item.text || '', status: item.status || '', visibility: item.visibility || 'public' };
    } else {
      fields = [
        { key: 'name', label: '名称' },
        { key: 'price', label: '价格', type: 'number' },
        { key: 'stock', label: '库存', type: 'number' }
      ];
      form = { name: item.name || '', price: item.price == null ? '' : String(item.price), stock: item.stock == null ? '' : String(item.stock) };
    }
    this.setData({ editing: { kind: kind, id: item.id, title: item._title || item.name || item.id }, editFields: fields, editForm: form });
  },

  cancelEditAdmin() {
    this.setData({ editing: null, editFields: [], editForm: {} });
  },

  onEditInput(e) {
    var field = e.currentTarget.dataset.field;
    var form = this.data.editForm || {};
    form[field] = e.detail.value;
    this.setData({ editForm: form });
  },

  saveAdminEdit() {
    var editing = this.data.editing;
    if (!editing) { return; }
    var self = this;
    var payload = {};
    Object.keys(this.data.editForm || {}).forEach(function (key) {
      var value = self.data.editForm[key];
      if (value === '' || value == null) { return; }
      if (key === 'price' || key === 'stock') {
        var num = Number(value);
        if (!isNaN(num)) { payload[key] = num; }
        return;
      }
      payload[key] = value;
    });
    if (!Object.keys(payload).length) {
      wx.showToast({ title: '没有可保存的修改', icon: 'none' });
      return;
    }
    if (!api.USE_API) {
      this._applyLocalAdminEdit(editing.kind, editing.id, payload);
      this.cancelEditAdmin();
      this.loadAdminData();
      wx.showToast({ title: '已保存（本地演示）', icon: 'success' });
      return;
    }
    var call;
    if (editing.kind === 'venues') { call = admin.updateVenue(editing.id, payload); }
    else if (editing.kind === 'wildSpots') { call = admin.updateWildSpot(editing.id, payload); }
    else if (editing.kind === 'posts') { call = admin.updatePost(editing.id, payload); }
    else { call = admin.updateProduct(editing.id, payload); }
    call.then(function () {
      self.cancelEditAdmin();
      self.loadAdminData();
      wx.showToast({ title: '已保存', icon: 'success' });
    }, function (err) {
      wx.showToast({ title: self._adminErrText(err), icon: 'none' });
    });
  },

  deleteAdminItem(e) {
    var kind = e.currentTarget.dataset.kind;
    var id = e.currentTarget.dataset.id;
    var item = this._findAdminItem(kind, id);
    var self = this;
    var label = { venues: '钓场', wildSpots: '野钓点', posts: '动态', products: '商品' }[kind] || '内容';
    wx.showModal({
      title: '删除确认',
      content: '确定删除该' + label + '「' + (item ? (item._title || item.name || id) : id) + '」吗？删除后无法恢复。',
      confirmText: '删除',
      confirmColor: '#B03A2E',
      success: function (res) {
        if (!res.confirm) { return; }
        if (!api.USE_API) {
          self._removeLocalAdminItem(kind, id);
          self.loadAdminData();
          wx.showToast({ title: '已删除（本地演示）', icon: 'success' });
          return;
        }
        var call;
        if (kind === 'venues') { call = admin.deleteVenue(id); }
        else if (kind === 'wildSpots') { call = admin.deleteWildSpot(id); }
        else if (kind === 'posts') { call = admin.deletePost(id); }
        else { call = admin.deleteProduct(id); }
        call.then(function () {
          self.loadAdminData();
          wx.showToast({ title: '已删除', icon: 'success' });
        }, function (err) {
          wx.showToast({ title: self._adminErrText(err), icon: 'none' });
        });
      }
    });
  },

  _applyLocalAdminEdit(kind, id, payload) {
    var ctx = this.getCtx();
    var key = kind === 'wildSpots' ? 'wildSpots' : kind;
    var list = (ctx.g && ctx.g[key]) || [];
    list.forEach(function (item) {
      if (String(item.id) === String(id)) {
        Object.keys(payload).forEach(function (k) { item[k] = payload[k]; });
      }
    });
    if (ctx.app && ctx.app.saveData) { ctx.app.saveData(); }
  },

  _removeLocalAdminItem(kind, id) {
    var ctx = this.getCtx();
    var key = kind === 'wildSpots' ? 'wildSpots' : kind;
    var list = (ctx.g && ctx.g[key]) || [];
    ctx.g[key] = list.filter(function (item) { return String(item.id) !== String(id); });
    if (ctx.app && ctx.app.saveData) { ctx.app.saveData(); }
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
  },

  // v2.3：平台设置——读当前小程序内标题
  loadAppName() {
    var self = this;
    if (typeof api.getAppName !== 'function') return;
    api.getAppName().then(function (name) {
      if (name) self.setData({ appNameSetting: name });
    });
  },

  onAppNameInput(e) {
    this.setData({ appNameSetting: e.detail.value });
  },

  // v2.3：平台设置——保存小程序内标题（仅管理员；服务端校验角色）
  saveAppName() {
    var self = this;
    var name = (this.data.appNameSetting || '').trim();
    if (!name) {
      wx.showToast({ title: '小程序名称不能为空', icon: 'none' });
      return;
    }
    if (name.length > 20) {
      wx.showToast({ title: '小程序名称最多 20 个字', icon: 'none' });
      return;
    }
    if (typeof api.updateAppName !== 'function') {
      wx.showToast({ title: '当前版本不支持改名', icon: 'none' });
      return;
    }
    this.setData({ appNameSaving: true });
    api.updateAppName(name).then(function (saved) {
      var app = getApp();
      if (app && app.globalData) app.globalData.appName = saved;
      try { wx.setNavigationBarTitle({ title: saved }); } catch (e) {}
      self.setData({ appNameSetting: saved, appNameSaving: false });
      wx.showToast({ title: '已保存，重启小程序后全站生效', icon: 'success' });
    }, function (err) {
      self.setData({ appNameSaving: false });
      var msg = (err && err.message) || '保存失败';
      wx.showToast({ title: msg.indexOf('403') >= 0 || msg.indexOf('权限') >= 0 ? '仅管理员可改名' : msg, icon: 'none' });
    });
  }
});
