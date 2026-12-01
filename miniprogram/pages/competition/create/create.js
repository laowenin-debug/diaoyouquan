const mock = require('../../../utils/mock.js');
const app = getApp();
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

Page({
  data: {
    name: '',
    typeList: ['比赛', '放鱼活动', '夜钓', '会员专场', '交流', '教学'],
    typeIndex: 0,
    ruleList: ['总重量', '最大单尾', '有效尾数', '分区', '团体'],
    ruleIndex: 0,
    ruleEmpty: false,
    venueNames: [],
    venueIndex: 0,
    pondNames: [],
    pondIndex: 0,
    date: '',
    time: '',
    fee: '',
    capacity: '',
    prize: '',
    desc: ''
  },

  onLoad() {
    var venues = (app.globalData.venues && app.globalData.venues.length)
      ? app.globalData.venues : mock.venues;
    var venueNames = venues.map(function (v) { return v.name; });
    var pondNames = (venues[0] && venues[0].ponds) ? venues[0].ponds.map(function (p) { return p.name; }) : [];
    this.setData({ venueNames: venueNames, pondNames: pondNames });
  },

  onNameInput(e) { this.setData({ name: e.detail.value }); },
  onTimeInput(e) { this.setData({ time: e.detail.value }); },
  onFeeInput(e) { this.setData({ fee: e.detail.value }); },
  onCapacityInput(e) { this.setData({ capacity: e.detail.value }); },
  onPrizeInput(e) { this.setData({ prize: e.detail.value }); },
  onDescInput(e) { this.setData({ desc: e.detail.value }); },

  onTypeChange(e) {
    var idx = Number(e.detail.value);
    // 放鱼活动等非比赛类型可不设计分规则
    var isRace = this.data.typeList[idx] === '比赛';
    this.setData({ typeIndex: idx, ruleEmpty: !isRace });
  },

  onRuleChange(e) {
    this.setData({ ruleIndex: Number(e.detail.value), ruleEmpty: false });
  },

  onRuleEmptyChange(e) {
    this.setData({ ruleEmpty: e.detail.value.length > 0 });
  },

  onVenueChange(e) {
    var venues = (app.globalData.venues && app.globalData.venues.length)
      ? app.globalData.venues : mock.venues;
    var idx = Number(e.detail.value);
    var pondNames = (venues[idx] && venues[idx].ponds) ? venues[idx].ponds.map(function (p) { return p.name; }) : [];
    this.setData({ venueIndex: idx, pondNames: pondNames, pondIndex: 0 });
  },

  onPondChange(e) {
    this.setData({ pondIndex: Number(e.detail.value) });
  },

  onDateChange(e) {
    this.setData({ date: e.detail.value });
  },

  onSubmit() {
    var name = (this.data.name || '').trim();
    if (!name) {
      wx.showToast({ title: '请填写活动名称', icon: 'none' });
      return;
    }
    if (!this.data.venueNames.length) {
      wx.showToast({ title: '请选择钓场', icon: 'none' });
      return;
    }
    if (!this.data.date) {
      wx.showToast({ title: '请选择活动日期', icon: 'none' });
      return;
    }
    var venues = (app.globalData.venues && app.globalData.venues.length)
      ? app.globalData.venues : mock.venues;
    var venue = venues[this.data.venueIndex];
    var pond = venue.ponds && venue.ponds[this.data.pondIndex];
    var d = new Date(this.data.date + 'T00:00:00');
    var weekday = WEEKDAYS[d.getDay()];
    var comp = {
      id: 'c' + Date.now(),
      name: name,
      type: this.data.typeList[this.data.typeIndex],
      venueId: venue.id,
      venueName: venue.name,
      pondId: pond ? pond.id : '',
      pondName: pond ? pond.name : '',
      date: this.data.date,
      weekday: weekday,
      time: this.data.time || '08:00-12:00',
      fee: Number(this.data.fee) || 0,
      rule: this.data.ruleEmpty ? '' : this.data.ruleList[this.data.ruleIndex],
      status: '报名中',
      prize: this.data.prize || '参与奖',
      capacity: Number(this.data.capacity) || 50,
      registered: 0,
      desc: this.data.desc || '',
      rules: [],
      schedule: [],
      prizes: [],
      groups: ['A组', 'B组'],
      entries: [],
      scores: [],
      appeals: []
    };
    var list = app.globalData.competitions && app.globalData.competitions.length
      ? app.globalData.competitions : mock.competitions;
    list.unshift(comp);
    app.globalData.competitions = list;
    app.saveData();
    wx.showToast({ title: '发布成功', icon: 'success' });
    setTimeout(function () {
      wx.switchTab({ url: '/pages/competition/list/list' });
    }, 800);
  }
});
