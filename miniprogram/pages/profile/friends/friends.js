const app = getApp();
const mock = require('../../../utils/mock.js');

Page({
  data: {
    keyword: '',
    friends: [],
    filtered: [],
    requests: [
      { id: 'u10', name: '草鱼终结者', avatarColor: '#117864', emoji: '🐋', note: '在金鳞湖认识的，想加你好友' },
      { id: 'u9', name: '城市夜钓客', avatarColor: '#1A5276', emoji: '🌃', note: '夜钓群里的，想组队夜钓' }
    ],
    sentRequests: [],
    addName: ''
  },

  onShow() {
    var list = (app.globalData.friends && app.globalData.friends.length ? app.globalData.friends : mock.friends) || [];
    this.setData({ friends: list });
    this.applyFilter();
  },

  applyFilter() {
    var kw = (this.data.keyword || '').trim();
    var list = this.data.friends;
    if (kw) {
      list = list.filter(function (f) { return f.name.indexOf(kw) >= 0; });
    }
    this.setData({ filtered: list });
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value });
    this.applyFilter();
  },

  onAddInput(e) {
    this.setData({ addName: e.detail.value });
  },

  sendAddRequest() {
    var name = (this.data.addName || '').trim();
    if (!name) {
      wx.showToast({ title: '请输入好友昵称', icon: 'none' });
      return;
    }
    var sent = this.data.sentRequests.slice();
    sent.unshift({ name: name, time: '刚刚' });
    this.setData({ sentRequests: sent, addName: '' });
    wx.showToast({ title: '好友申请已发送（演示）', icon: 'none' });
  },

  acceptRequest(e) {
    var id = e.currentTarget.dataset.id;
    var idx = e.currentTarget.dataset.index;
    var req = this.data.requests[idx];
    if (!req) return;
    var g = app.globalData;
    var list = (g.friends && g.friends.length ? g.friends : mock.friends.slice()) || [];
    if (!list.some(function (f) { return f.id === id; })) {
      list.push({ id: req.id, name: req.name, avatarColor: req.avatarColor, emoji: req.emoji, online: true, lastMsg: '我们已经是好友了，快来聊天吧', unread: 0 });
      g.friends = list;
      try { app.saveData(); } catch (err) {}
    }
    var requests = this.data.requests.slice();
    requests.splice(idx, 1);
    this.setData({ requests: requests, friends: list });
    this.applyFilter();
    wx.showToast({ title: '已添加' + req.name + '为好友', icon: 'none' });
  },

  rejectRequest(e) {
    var idx = e.currentTarget.dataset.index;
    var requests = this.data.requests.slice();
    var name = requests[idx] ? requests[idx].name : '';
    requests.splice(idx, 1);
    this.setData({ requests: requests });
    wx.showToast({ title: '已拒绝' + name + '的好友申请', icon: 'none' });
  },

  openChat(e) {
    var id = e.currentTarget.dataset.id;
    var name = e.currentTarget.dataset.name;
    wx.navigateTo({ url: '/pages/profile/chat/chat?userId=' + id + '&name=' + encodeURIComponent(name) });
  }
});
