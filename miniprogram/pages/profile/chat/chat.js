const app = getApp();
const mock = require('../../../utils/mock.js');

Page({
  data: {
    userId: '',
    friendName: '',
    friend: null,
    messages: [],
    inputText: '',
    scrollTo: ''
  },

  onLoad(options) {
    var userId = options.userId || '';
    var name = options.name ? decodeURIComponent(options.name) : '';
    var allFriends = (app.globalData.friends && app.globalData.friends.length ? app.globalData.friends : mock.friends) || [];
    var friend = allFriends.find(function (f) { return f.id === userId; }) || null;
    this.setData({
      userId: userId,
      friendName: name || (friend ? friend.name : '好友'),
      friend: friend
    });
    this.loadMessages();
  },

  onShow() {
    this.loadMessages();
  },

  loadMessages() {
    var userId = this.data.userId;
    var thread = null;
    var g = app.globalData;
    if (g.chatData && g.chatData[userId]) {
      thread = g.chatData[userId];
    } else if (mock.chatData && mock.chatData[userId]) {
      thread = mock.chatData[userId];
    } else {
      thread = [];
    }
    var messages = thread.map(function (m, i) {
      return { from: m.from, text: m.text, ts: m.ts, time: formatTime(m.ts) };
    });
    this.setData({ messages: messages });
    if (messages.length) {
      this.setData({ scrollTo: 'msg-' + (messages.length - 1) });
    }
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value });
  },

  sendMessage() {
    var text = (this.data.inputText || '').trim();
    if (!text) {
      wx.showToast({ title: '请输入内容', icon: 'none' });
      return;
    }
    var userId = this.data.userId;
    var g = app.globalData;
    if (!g.chatData) g.chatData = {};
    if (!g.chatData[userId]) g.chatData[userId] = [];
    g.chatData[userId].push({ from: 'me', text: text, ts: Date.now() });
    try { app.saveData(); } catch (err) {}
    this.setData({ inputText: '' });
    this.loadMessages();
    var that = this;
    setTimeout(function () {
      var replies = mock.autoReplies || ['哈哈，收到！'];
      var reply = replies[Math.floor(Math.random() * replies.length)];
      if (!g.chatData[userId]) g.chatData[userId] = [];
      g.chatData[userId].push({ from: 'friend', text: reply, ts: Date.now() });
      try { app.saveData(); } catch (err2) {}
      that.loadMessages();
    }, 900);
  }
});

function formatTime(ts) {
  if (!ts) return '';
  var d = new Date(ts);
  var h = d.getHours();
  var m = d.getMinutes();
  return (h < 10 ? '0' + h : h) + ':' + (m < 10 ? '0' + m : m);
}
