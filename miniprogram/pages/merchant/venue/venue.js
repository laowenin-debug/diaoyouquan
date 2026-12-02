const mock = require('../../../utils/mock.js');
const api = require('../../../utils/api.js');
const util = require('../../../utils/util.js');
const myVenues = require('../myVenues.js');
const STATUS_ORDER = ['空闲', '已预约', '使用中', '维修中'];

Page({
  data: {
    venues: [],
    uploadingVenueId: '',
    expandedVenueId: '',
    expandedPondId: '',
    showAddVenue: false,
    addPondVenueId: '',
    addSpotPondId: '',
    draftPrices: {},
    newVenue: { name: '', city: '', type: '黑坑', address: '', phone: '', price: '' },
    newPond: { name: '', type: '黑坑', price: '' },
    newSpot: { no: '', price: '' },
    types: ['黑坑', '休闲', '水库', '竞技']
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    const self = this;
    // 商户隔离：只拿自家钓场（接口 GET /merchant/venues，失败回落 mock 按 ownerId 过滤）；
    // 先同步渲染兜底数据，接口返回后再覆盖。
    this.renderVenues(myVenues.filterMockVenues(mock.venues));
    myVenues.loadMyVenues().then(function (venues) {
      self.renderVenues(venues || []);
    });
  },

  renderVenues(venues) {
    venues.forEach(function (v) {
      if (v.open === undefined) { v.open = true; }
      (v.ponds || []).forEach(function (p) {
        (p.spots || []).forEach(function (s) {
          s.statusClass = s.status === '空闲' ? 'free' : s.status === '已预约' ? 'booked' : s.status === '使用中' ? 'using' : 'repair';
        });
        p.totalCount = (p.spots || []).length;
        p.freeCount = (p.spots || []).filter(function (s) { return s.status === '空闲'; }).length;
      });
    });
    this.setData({ venues: venues });
  },

  save() {
    getApp().saveData();
    this.loadData();
  },

  toggleVenue(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({ expandedVenueId: this.data.expandedVenueId === id ? '' : id, expandedPondId: '' });
  },

  togglePond(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({ expandedPondId: this.data.expandedPondId === id ? '' : id });
  },

  toggleOpen(e) {
    const id = e.currentTarget.dataset.id;
    const venues = this.data.venues;
    const v = venues.find(function (x) { return x.id === id; });
    if (!v) { return; }
    v.open = !v.open;
    getApp().saveData();
    this.setData({ venues: venues });
    wx.showToast({ title: v.open ? '已恢复营业' : '已暂停营业', icon: 'none' });
  },

  cycleSpotStatus(e) {
    const ds = e.currentTarget.dataset;
    const venues = this.data.venues;
    const v = venues.find(function (x) { return x.id === ds.venue; });
    if (!v) { return; }
    const p = (v.ponds || []).find(function (x) { return x.id === ds.pond; });
    if (!p) { return; }
    const s = (p.spots || []).find(function (x) { return x.id === ds.spot; });
    if (!s) { return; }
    const idx = STATUS_ORDER.indexOf(s.status);
    s.status = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length];
    getApp().saveData();
    this.loadData();
    wx.showToast({ title: '钓位' + s.no + '：' + s.status, icon: 'none' });
  },

  onSpotPriceInput(e) {
    const id = e.currentTarget.dataset.spot;
    const draft = this.data.draftPrices;
    draft[id] = e.detail.value;
    this.setData({ draftPrices: draft });
  },

  saveSpotPrice(e) {
    const ds = e.currentTarget.dataset;
    const draft = this.data.draftPrices[ds.spot];
    const price = Number(draft);
    if (!draft || isNaN(price) || price <= 0) {
      wx.showToast({ title: '请输入有效价格', icon: 'none' });
      return;
    }
    const venues = this.data.venues;
    const v = venues.find(function (x) { return x.id === ds.venue; });
    const p = v && (v.ponds || []).find(function (x) { return x.id === ds.pond; });
    const s = p && (p.spots || []).find(function (x) { return x.id === ds.spot; });
    if (!s) { return; }
    s.price = price;
    getApp().saveData();
    this.loadData();
    wx.showToast({ title: '价格已保存', icon: 'success' });
  },

  // 上传环境图（v2.3 B 组）：选 1 张 → api.uploadVenuePhoto（上传 + 追加 PATCH）→ 刷新列表。
  // 本页列表只含自家钓场（loadMyVenues），所以只能传自己名下的；服务端 PATCH 还会再校验归属。
  onUploadVenuePhoto(e) {
    const self = this;
    const venueId = e.currentTarget.dataset.id;
    if (!venueId || this.data.uploadingVenueId) { return; }
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: function (res) {
        const filePath = res.tempFilePaths && res.tempFilePaths[0];
        if (!filePath) { return; }
        self.setData({ uploadingVenueId: venueId });
        wx.showLoading({ title: '上传中…' });
        api.uploadVenuePhoto(venueId, filePath).then(function () {
          wx.hideLoading();
          self.setData({ uploadingVenueId: '' });
          wx.showToast({ title: '环境图已上传', icon: 'success' });
          self.loadData();
        }, function (err) {
          wx.hideLoading();
          self.setData({ uploadingVenueId: '' });
          wx.showToast({ title: (err && err.message) || '上传失败', icon: 'none', duration: 2500 });
        });
      }
    });
  },

  // 点钓场环境图放大：只放大真图（images 全是上传返回的 URL），按图片所在钓场取全部图。
  onVenueImageTap(e) {
    const src = e.currentTarget.dataset.src;
    let images = [];
    this.data.venues.forEach(function (v) {
      if ((v.images || []).indexOf(src) >= 0) { images = v.images; }
    });
    util.previewImages(src, images);
  },

  toggleAddVenue() {
    this.setData({ showAddVenue: !this.data.showAddVenue });
  },

  onVenueInput(e) {
    const field = e.currentTarget.dataset.field;
    const nv = this.data.newVenue;
    nv[field] = e.detail.value;
    this.setData({ newVenue: nv });
  },

  onVenueTypeChange(e) {
    const nv = this.data.newVenue;
    nv.type = this.data.types[Number(e.detail.value)];
    this.setData({ newVenue: nv });
  },

  addVenue() {
    const nv = this.data.newVenue;
    if (!nv.name || !nv.city) {
      wx.showToast({ title: '请填写钓场名称和城市', icon: 'none' });
      return;
    }
    const app = getApp();
    const venue = {
      id: 'v' + Date.now(),
      name: nv.name,
      city: nv.city,
      type: nv.type || '黑坑',
      address: nv.address || '',
      phone: nv.phone || '',
      price: Number(nv.price) || 0,
      fish: [],
      rating: 5.0,
      spotCount: 0,
      emoji: '🏞️',
      color: '#0F5F5C',
      ownerId: myVenues.ownerIdForMerchant() || 'u5',
      intro: '',
      open: true,
      ponds: []
    };
    app.globalData.venues.unshift(venue);
    app.saveData();
    this.setData({ showAddVenue: false, newVenue: { name: '', city: '', type: '黑坑', address: '', phone: '', price: '' } });
    this.loadData();
    wx.showToast({ title: '钓场已新增', icon: 'success' });
  },

  toggleAddPond(e) {
    const id = e.currentTarget.dataset.venue;
    this.setData({ addPondVenueId: this.data.addPondVenueId === id ? '' : id, newPond: { name: '', type: '黑坑', price: '' } });
  },

  onPondInput(e) {
    const field = e.currentTarget.dataset.field;
    const np = this.data.newPond;
    np[field] = e.detail.value;
    this.setData({ newPond: np });
  },

  addPond(e) {
    const venueId = e.currentTarget.dataset.venue;
    const np = this.data.newPond;
    if (!np.name) {
      wx.showToast({ title: '请填写鱼塘名称', icon: 'none' });
      return;
    }
    const venues = this.data.venues;
    const v = venues.find(function (x) { return x.id === venueId; });
    if (!v) { return; }
    v.ponds = v.ponds || [];
    v.ponds.push({
      id: venueId + 'p' + Date.now(),
      name: np.name,
      type: np.type || '黑坑',
      price: Number(np.price) || 0,
      spots: []
    });
    getApp().saveData();
    this.setData({ addPondVenueId: '' });
    this.loadData();
    wx.showToast({ title: '鱼塘已新增', icon: 'success' });
  },

  toggleAddSpot(e) {
    const id = e.currentTarget.dataset.pond;
    this.setData({ addSpotPondId: this.data.addSpotPondId === id ? '' : id, newSpot: { no: '', price: '' } });
  },

  onSpotInput(e) {
    const field = e.currentTarget.dataset.field;
    const ns = this.data.newSpot;
    ns[field] = e.detail.value;
    this.setData({ newSpot: ns });
  },

  addSpot(e) {
    const ds = e.currentTarget.dataset;
    const ns = this.data.newSpot;
    if (!ns.no) {
      wx.showToast({ title: '请填写钓位号', icon: 'none' });
      return;
    }
    const venues = this.data.venues;
    const v = venues.find(function (x) { return x.id === ds.venue; });
    const p = v && (v.ponds || []).find(function (x) { return x.id === ds.pond; });
    if (!p) { return; }
    p.spots = p.spots || [];
    p.spots.push({
      id: ds.pond + 's' + Date.now(),
      no: ns.no,
      status: '空闲',
      price: Number(ns.price) || p.price || 0
    });
    getApp().saveData();
    this.setData({ addSpotPondId: '' });
    this.loadData();
    wx.showToast({ title: '钓位已新增', icon: 'success' });
  }
});
