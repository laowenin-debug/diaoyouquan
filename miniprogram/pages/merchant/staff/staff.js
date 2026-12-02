const mock = require('../../../utils/mock.js');
const myVenues = require('../myVenues.js');

const ROLES = ['收银员', '管理员', '普通员工'];

Page({
  data: {
    staff: [],
    venues: [],
    venueNames: [],
    roles: ROLES,
    showForm: false,
    formName: '',
    formPhone: '',
    formRoleIdx: 0,
    formVenueIdx: 0,
    logs: [
      '阿明 登记收款 ¥80（11-28 09:12）',
      '小芳 修改了一号塘钓位价格（11-27 18:40）',
      '老张 核销预约 BK2026112803（11-27 10:05）',
      '阿明 登记放鱼记录（11-25 14:20）'
    ]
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
    var self = this;
    // 员工归属钓场选择器只列自家钓场（接口 GET /merchant/venues，失败回落 mock 按 ownerId 过滤）
    this.renderData(myVenues.filterMockVenues(mock.venues));
    myVenues.loadMyVenues().then(function (venues) {
      self.renderData(venues || []);
    });
  },

  renderData(venues) {
    var ctx = this.getCtx();
    var staff = (ctx.g.staff && ctx.g.staff.length ? ctx.g.staff : mock.staff).slice();
    staff.forEach(function (s) {
      s.roleIdx = ROLES.indexOf(s.role);
      if (s.roleIdx < 0) { s.roleIdx = 2; }
    });
    this.setData({
      staff: staff,
      venues: venues,
      venueNames: venues.map(function (v) { return v.name; })
    });
  },

  saveStaff() {
    var ctx = this.getCtx();
    ctx.g.staff = this.data.staff;
    if (ctx.app && ctx.app.saveData) { ctx.app.saveData(); }
  },

  toggleForm() {
    this.setData({ showForm: !this.data.showForm });
  },

  onNameInput(e) {
    this.setData({ formName: e.detail.value });
  },

  onPhoneInput(e) {
    this.setData({ formPhone: e.detail.value });
  },

  onFormRoleChange(e) {
    this.setData({ formRoleIdx: Number(e.detail.value) });
  },

  onFormVenueChange(e) {
    this.setData({ formVenueIdx: Number(e.detail.value) });
  },

  addStaff() {
    var name = (this.data.formName || '').trim();
    var phone = (this.data.formPhone || '').trim();
    if (!name) {
      wx.showToast({ title: '请填写员工姓名', icon: 'none' });
      return;
    }
    if (!phone) {
      wx.showToast({ title: '请填写手机号', icon: 'none' });
      return;
    }
    var venue = this.data.venues[this.data.formVenueIdx] || this.data.venues[0];
    var staff = this.data.staff.slice();
    staff.unshift({
      id: 'sf' + Date.now(),
      name: name,
      role: ROLES[this.data.formRoleIdx],
      roleIdx: this.data.formRoleIdx,
      phone: phone,
      venueId: venue ? venue.id : '',
      venueName: venue ? venue.name : ''
    });
    this.setData({
      staff: staff,
      showForm: false,
      formName: '',
      formPhone: '',
      formRoleIdx: 0,
      formVenueIdx: 0
    });
    this.saveStaff();
    wx.showToast({ title: '员工已添加', icon: 'success' });
  },

  onStaffRoleChange(e) {
    var idx = Number(e.currentTarget.dataset.index);
    var roleIdx = Number(e.detail.value);
    var staff = this.data.staff.slice();
    if (!staff[idx]) { return; }
    staff[idx].role = ROLES[roleIdx];
    staff[idx].roleIdx = roleIdx;
    this.setData({ staff: staff });
    this.saveStaff();
    wx.showToast({ title: '角色已更新', icon: 'success' });
  },

  removeStaff(e) {
    var idx = Number(e.currentTarget.dataset.index);
    var staff = this.data.staff.slice();
    staff.splice(idx, 1);
    this.setData({ staff: staff });
    this.saveStaff();
    wx.showToast({ title: '已删除', icon: 'success' });
  }
});
