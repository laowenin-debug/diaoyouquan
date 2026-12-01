const mock = require('../../../utils/mock.js');

Page({
  data: {
    clubId: '',
    club: null,
    permissionApplied: false
  },

  onLoad: function (options) {
    this.setData({ clubId: options.id || '' });
    this.loadClub();
  },

  onShow: function () {
    if (this.data.clubId) {
      this.loadClub();
    }
  },

  loadClub: function () {
    var app = getApp();
    var clubs = (app.globalData.clubs && app.globalData.clubs.length) ? app.globalData.clubs : mock.clubs;
    var club = null;
    for (var i = 0; i < clubs.length; i++) {
      if (clubs[i].id === this.data.clubId) {
        club = clubs[i];
        break;
      }
    }
    if (club) {
      this.setData({ club: club });
    }
  },

  onRemoveMember: function (e) {
    var club = this.data.club;
    var memberId = e.currentTarget.dataset.id;
    if (!club) {
      return;
    }
    if (memberId === club.leaderId) {
      wx.showToast({ title: '会长不能移除', icon: 'none' });
      return;
    }
    var members = club.members.filter(function (m) {
      return m.id !== memberId;
    });
    if (members.length === club.members.length) {
      return;
    }
    club.members = members;
    club.memberCount = Math.max(0, club.memberCount - 1);
    var app = getApp();
    app.saveData();
    this.setData({ club: club });
    wx.showToast({ title: '已移除该成员', icon: 'none' });
  },

  onApplyPermission: function () {
    var club = this.data.club;
    if (!club) {
      return;
    }
    if (club.status === '已通过') {
      wx.showToast({ title: '已获得赛事组织权限', icon: 'none' });
      return;
    }
    this.setData({ permissionApplied: true });
    wx.showToast({ title: '已提交赛事组织权限申请（演示）', icon: 'none' });
  },

  onPublishActivity: function () {
    var club = this.data.club;
    if (!club) {
      return;
    }
    if (club.status !== '已通过') {
      wx.showToast({ title: '请先通过平台审核', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/competition/create/create' });
  },

  onEventTap: function (e) {
    var type = e.currentTarget.dataset.type;
    if (type === '比赛') {
      wx.navigateTo({ url: '/pages/competition/list/list' });
    } else {
      wx.showToast({ title: '活动详情演示', icon: 'none' });
    }
  },

  goDetail: function () {
    wx.navigateTo({ url: '/pages/club/detail/detail?id=' + this.data.clubId });
  }
});
