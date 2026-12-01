const mock = require('../../../utils/mock.js');

Page({
  data: {
    name: '',
    intro: '',
    cities: ['厦门', '深圳', '青岛', '杭州', '武汉'],
    cityIndex: 0,
    leader: '',
    phone: '',
    proofUploaded: false
  },

  onNameInput: function (e) {
    this.setData({ name: e.detail.value });
  },

  onIntroInput: function (e) {
    this.setData({ intro: e.detail.value });
  },

  onCityChange: function (e) {
    this.setData({ cityIndex: Number(e.detail.value) });
  },

  onLeaderInput: function (e) {
    this.setData({ leader: e.detail.value });
  },

  onPhoneInput: function (e) {
    this.setData({ phone: e.detail.value });
  },

  onChooseProof: function () {
    var that = this;
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: function () {
        that.setData({ proofUploaded: true });
        wx.showToast({ title: '证明已上传（演示）', icon: 'none' });
      },
      fail: function () {
        wx.showToast({ title: '未选择证明图片', icon: 'none' });
      }
    });
  },

  onSubmit: function () {
    var name = this.data.name.trim();
    var leader = this.data.leader.trim();
    var phone = this.data.phone.trim();
    if (!name) {
      wx.showToast({ title: '请填写俱乐部名称', icon: 'none' });
      return;
    }
    if (!leader) {
      wx.showToast({ title: '请填写负责人姓名', icon: 'none' });
      return;
    }
    if (!phone) {
      wx.showToast({ title: '请填写负责人电话', icon: 'none' });
      return;
    }
    if (phone.length < 11) {
      wx.showToast({ title: '请输入正确的负责人电话', icon: 'none' });
      return;
    }
    var app = getApp();
    var clubs = (app.globalData.clubs && app.globalData.clubs.length) ? app.globalData.clubs : mock.clubs;
    clubs.unshift({
      id: 'cl' + Date.now(),
      name: name,
      city: this.data.cities[this.data.cityIndex],
      leader: leader,
      leaderId: 'u1',
      memberCount: 1,
      status: '待审核',
      intro: this.data.intro.trim() || '欢迎钓友加入本俱乐部，一起交流钓技、相约出钓。',
      members: [{ id: 'u1', name: '钓友老陈', role: '会长' }],
      events: []
    });
    app.globalData.clubs = clubs;
    app.saveData();
    wx.showToast({ title: '申请已提交，等待平台审核', icon: 'none' });
    setTimeout(function () {
      wx.navigateTo({ url: '/pages/club/list/list' });
    }, 800);
  },

  goBack: function () {
    wx.navigateBack();
  }
});
