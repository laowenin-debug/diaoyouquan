const app = getApp();
const mock = require('../../../utils/mock.js');

const TAB_PAGES = ['pages/home/index/index', 'pages/home/spots/spots', 'pages/venue/list/list', 'pages/competition/list/list', 'pages/profile/index/index'];

Page({
  data: {
    userInfo: null,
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
      role: g.role || '钓友',
      isAdmin: !!g.isAdmin,
      postCount: merged.length,
      friendCount: (g.friends && g.friends.length ? g.friends : mock.friends).length,
      myPosts: merged.map(function (p) {
        return { id: p.id, text: p.text, time: p.time || '刚刚', fish: p.fish || '', venue: p.venue || '', likes: p.likes || 0, source: myPosts.some(function (m) { return m.id === p.id; }) ? 'mine' : 'posts' };
      })
    });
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
