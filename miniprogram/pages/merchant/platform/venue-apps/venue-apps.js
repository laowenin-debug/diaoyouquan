// 平台管理子页：新钓场申请审核（仅管理员）。
// 列表调 publish_api.listVenueApplications（GET /venue-applications/，
// 后端仅管理员可见）；通过/拒绝调平台审批接口
// POST /platform/venue-applications/{id}/approve|reject。
// 通过后后端建一条 Venue 进钓场列表，不改提交人 role、不建商户。
// 本页由协调员在 platform.wxml 加导航入口进入；不改 platform.js/wxml。
const publishApi = require('../../../../utils/publish_api.js');
const api = require('../../../../utils/api.js');

Page({
  data: {
    apps: [],
    loading: true,
    error: ''
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    const self = this;
    this.setData({ loading: true, error: '' });
    if (!api.USE_API) {
      this.setData({ loading: false, error: '当前为演示模式，请联网后查看' });
      return;
    }
    publishApi.listVenueApplications().then(function (list) {
      self.setData({ apps: list || [], loading: false });
    }, function (err) {
      console.warn('[api] 新钓场申请列表拉取失败', err);
      self.setData({
        loading: false,
        error: (err && err.statusCode === 403)
          ? '仅平台管理员可查看新钓场申请'
          : '加载失败，请稍后重试'
      });
    });
  },

  approveApp(e) {
    this.setAppStatus(e.currentTarget.dataset.id, true);
  },

  rejectApp(e) {
    const self = this;
    wx.showModal({
      title: '拒绝申请',
      content: '确定拒绝这条新钓场申请吗？拒绝后不会创建钓场。',
      success: function (r) {
        if (r.confirm) self.setAppStatus(e.currentTarget.dataset.id, false);
      }
    });
  },

  setAppStatus(id, approve) {
    const self = this;
    const call = approve
      ? publishApi.approveVenueApplication(id)
      : publishApi.rejectVenueApplication(id);
    call.then(function () {
      wx.showToast({
        title: approve ? '已通过，钓场已进列表' : '已拒绝该申请',
        icon: 'success'
      });
      self.loadData();
    }, function (err) {
      console.warn('[api] 审核新钓场申请失败', err);
      wx.showToast({ title: '操作失败，请重试', icon: 'none' });
    });
  }
});
