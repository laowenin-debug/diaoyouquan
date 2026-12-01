const mock = require('../../../utils/mock.js');

Page({
  data: {
    clubId: '',
    club: null,
    isLeader: false,
    isMember: false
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
    if (!club) {
      return;
    }
    var isMember = false;
    for (var j = 0; j < club.members.length; j++) {
      if (club.members[j].id === 'u1') {
        isMember = true;
        break;
      }
    }
    this.setData({
      club: club,
      isLeader: club.leaderId === 'u1',
      isMember: isMember
    });
  },

  onJoin: function () {
    var club = this.data.club;
    if (!club) {
      return;
    }
    if (this.data.isMember) {
      wx.showToast({ title: '您已是俱乐部成员', icon: 'none' });
      return;
    }
    club.members.push({ id: 'u1', name: '钓友老陈', role: '会员' });
    club.memberCount = club.memberCount + 1;
    var app = getApp();
    app.saveData();
    this.setData({ club: club, isMember: true });
    wx.showToast({ title: '申请已提交，等待负责人审核（演示）', icon: 'none' });
  },

  onEventTap: function (e) {
    var type = e.currentTarget.dataset.type;
    if (type === '比赛') {
      wx.navigateTo({ url: '/pages/competition/list/list' });
    } else {
      wx.showToast({ title: '活动详情演示', icon: 'none' });
    }
  },

  goManage: function () {
    wx.navigateTo({ url: '/pages/club/manage/manage?id=' + this.data.clubId });
  }
});
