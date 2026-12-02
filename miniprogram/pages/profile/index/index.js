const app = getApp();
const mock = require('../../../utils/mock.js');
const api = require('../../../utils/api.js');

// 后端 UserOut 是 snake_case（nickname / avatar_color / join_date），
// 前端 userInfo 沿用 app.js 的 camelCase（name / avatarColor / joinDate），登录成功后做一次映射。
function adaptUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.nickname || u.name || '微信用户',
    avatarColor: u.avatar_color || u.avatarColor || '#0F5F5C',
    emoji: u.emoji || '🎣',
    level: u.level || '',
    city: u.city || '',
    motto: u.motto || '',
    joinDate: u.join_date || u.joinDate || ''
  };
}

const TAB_PAGES = ['pages/home/index/index', 'pages/home/spots/spots', 'pages/venue/list/list', 'pages/competition/list/list', 'pages/profile/index/index'];

Page({
  data: {
    userInfo: null,
    // 登录态：api.getToken() 有值 且 globalData.userInfo 有昵称（见 refresh）
    isLoggedIn: false,
    role: '钓友',
    roles: ['钓友', '商户', '平台管理员'],
    isAdmin: false,
    postCount: 0,
    friendCount: 0,
    favCount: 12,
    showMyPosts: false,
    myPosts: []
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    var g = app.globalData;
    var posts = (g.posts && g.posts.length ? g.posts : mock.posts) || [];
    var myPosts = g.myPosts || [];
    var mine = posts.filter(function (p) { return p.userId === 'u1'; });
    var merged = myPosts.concat(mine.filter(function (p) {
      return !myPosts.some(function (m) { return m.id === p.id; });
    }));
    this.setData({
      userInfo: g.userInfo,
      // 已登录 = token 存在 且 userInfo 有昵称；只满足其一不算登录
      isLoggedIn: !!api.getToken() && !!(g.userInfo && (g.userInfo.name || g.userInfo.nickname)),
      role: g.role || '钓友',
      isAdmin: !!g.isAdmin,
      postCount: merged.length,
      friendCount: (g.friends && g.friends.length ? g.friends : mock.friends).length,
      myPosts: merged.map(function (p) {
        return { id: p.id, text: p.text, time: p.time || '刚刚', fish: p.fish || '', venue: p.venue || '', likes: p.likes || 0, source: myPosts.some(function (m) { return m.id === p.id; }) ? 'mine' : 'posts' };
      })
    });
  },

  // 登录：调现成的 api.login()（wx.login → POST /auth/wechat-login，VPS 通道才兜底 dev-login），
  // 不另起一套登录。api.login() 永不 reject，失败时 resolve(null)。
  onLoginTap() {
    var self = this;
    wx.showLoading({ title: '登录中' });
    api.login().then(function (res) {
      wx.hideLoading();
      if (res && res.access_token) {
        // 成功：后端返回的 res.user（snake_case）映射后存进 globalData.userInfo，刷新界面
        var u = adaptUser(res.user);
        if (u) app.globalData.userInfo = u;
        self.refresh();
        wx.showToast({ title: '登录成功', icon: 'none' });
      } else {
        wx.showToast({ title: '登录失败，请稍后重试', icon: 'none' });
      }
    }, function () {
      wx.hideLoading();
      wx.showToast({ title: '登录失败，请稍后重试', icon: 'none' });
    });
  },

  // 退出登录：调 api.logout()（约定由 D 组在 api.js 实现：清掉 TOKEN_KEY 存储），
  // 再清 globalData.userInfo，回到未登录态。
  onLogoutTap() {
    try {
      if (typeof api.logout === 'function') { api.logout(); }
    } catch (e) {}
    app.globalData.userInfo = null;
    this.refresh();
    wx.showToast({ title: '已退出登录', icon: 'none' });
  },

  goTo(e) {
    var url = e.currentTarget.dataset.url;
    if (!url) return;
    if (TAB_PAGES.indexOf(url) >= 0) {
      wx.switchTab({ url: '/' + url });
    } else {
      wx.navigateTo({ url: '/' + url });
    }
  },

  switchRole(e) {
    var role = e.currentTarget.dataset.role;
    app.globalData.role = role;
    try { app.saveData(); } catch (err) {}
    this.setData({ role: role });
    wx.showToast({ title: '已切换为' + role + '（演示）', icon: 'none' });
  },

  toggleMyPosts() {
    this.setData({ showMyPosts: !this.data.showMyPosts });
  },

  deleteMyPost(e) {
    var id = e.currentTarget.dataset.id;
    var source = e.currentTarget.dataset.source;
    var g = app.globalData;
    if (source === 'mine') {
      g.myPosts = (g.myPosts || []).filter(function (p) { return p.id !== id; });
    } else {
      g.posts = (g.posts || []).filter(function (p) { return p.id !== id; });
    }
    try { app.saveData(); } catch (err) {}
    this.refresh();
    wx.showToast({ title: '已删除', icon: 'none' });
  },

  clearCache() {
    try { wx.removeStorageSync('diaoyouquan_data'); } catch (err) {}
    wx.showToast({ title: '已清除本地缓存，下次打开恢复示例数据', icon: 'none', duration: 2500 });
  },

  about() {
    wx.showToast({ title: '钓友圈 v2（演示版）', icon: 'none' });
  }
});
