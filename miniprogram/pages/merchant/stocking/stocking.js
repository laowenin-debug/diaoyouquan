const mock = require('../../../utils/mock.js');
const myVenues = require('../myVenues.js');

Page({
  data: {
    records: [],
    filtered: [],
    groups: [],
    pondOptions: [],
    pondLabels: [],
    formPondLabels: [],
    filterPondId: 'all',
    filterPondIndex: 0,
    showAdd: false,
    formPondIndex: 0,
    form: { date: '2026-11-28', fish: '', qty: '', weight: '', unitPrice: '', supplier: '' },
    cost: 0
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    var self = this;
    // 鱼塘选择器只列自家钓场的鱼塘（接口 GET /merchant/venues，失败回落 mock 按 ownerId 过滤）
    this.renderData(myVenues.filterMockVenues(mock.venues));
    myVenues.loadMyVenues().then(function (venues) {
      self.renderData(venues || []);
    });
  },

  renderData(venues) {
    const app = getApp();
    const g = app.globalData;
    // mock 兜底时放鱼记录也只留自家钓场的（API 模式下 g.stocking 已是商户接口隔离后的数据）
    const stocking = (g.stocking && g.stocking.length) ? g.stocking : myVenues.filterByMyVenues(mock.stocking, venues);
    const sorted = stocking.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    const pondOptions = [];
    venues.forEach(function (v) {
      (v.ponds || []).forEach(function (p) {
        pondOptions.push({ id: p.id, venueId: v.id, venueName: v.name, pondName: p.name, label: v.name + ' · ' + p.name });
      });
    });
    const labels = ['全部鱼塘'].concat(pondOptions.map(function (o) { return o.label; }));
    const formLabels = pondOptions.map(function (o) { return o.label; });
    // 按鱼塘分组
    const map = {};
    sorted.forEach(function (r) {
      const key = r.pondName;
      if (!map[key]) { map[key] = { pondName: r.pondName, venueName: r.venueName, records: [], totalWeight: 0, totalCost: 0 }; }
      map[key].records.push(r);
      map[key].totalWeight += Number(r.weight) || 0;
      map[key].totalCost += Number(r.cost) || 0;
    });
    const groups = Object.keys(map).map(function (k) { return map[k]; });
    this.setData({ records: sorted, pondOptions: pondOptions, pondLabels: labels, formPondLabels: formLabels, groups: groups });
    this.applyFilter();
  },

  applyFilter() {
    const fid = this.data.filterPondId;
    const list = fid === 'all' ? this.data.records : this.data.records.filter(function (r) { return r.pondId === fid; });
    this.setData({ filtered: list });
  },

  onFilterPondChange(e) {
    const idx = Number(e.detail.value);
    const fid = idx === 0 ? 'all' : this.data.pondOptions[idx - 1].id;
    this.setData({ filterPondIndex: idx, filterPondId: fid });
    this.applyFilter();
  },

  toggleAdd() {
    this.setData({ showAdd: !this.data.showAdd });
  },

  onFormPondChange(e) {
    this.setData({ formPondIndex: Number(e.detail.value) });
  },

  onFormDateChange(e) {
    const form = this.data.form;
    form.date = e.detail.value;
    this.setData({ form: form });
  },

  onFormInput(e) {
    const field = e.currentTarget.dataset.field;
    const form = this.data.form;
    form[field] = e.detail.value;
    this.setData({ form: form });
    this.recalcCost();
  },

  recalcCost() {
    const form = this.data.form;
    const cost = (Number(form.weight) || 0) * (Number(form.unitPrice) || 0);
    this.setData({ cost: Math.round(cost * 100) / 100 });
  },

  saveRecord() {
    const form = this.data.form;
    const pond = this.data.pondOptions[this.data.formPondIndex];
    if (!pond) {
      wx.showToast({ title: '请先选择鱼塘', icon: 'none' });
      return;
    }
    if (!form.fish || !form.qty || !form.weight || !form.unitPrice) {
      wx.showToast({ title: '请填写鱼种、数量、重量和单价', icon: 'none' });
      return;
    }
    const app = getApp();
    app.globalData.stocking.unshift({
      id: 'st' + Date.now(),
      venueId: pond.venueId,
      venueName: pond.venueName,
      pondId: pond.id,
      pondName: pond.pondName,
      date: form.date || '2026-11-28',
      fish: form.fish,
      qty: Number(form.qty),
      weight: Number(form.weight),
      unitPrice: Number(form.unitPrice),
      cost: Math.round((Number(form.weight) || 0) * (Number(form.unitPrice) || 0) * 100) / 100,
      supplier: form.supplier || ''
    });
    app.saveData();
    this.setData({
      showAdd: false,
      form: { date: '2026-11-28', fish: '', qty: '', weight: '', unitPrice: '', supplier: '' },
      cost: 0
    });
    this.loadData();
    wx.showToast({ title: '放鱼记录已保存', icon: 'success' });
  },

  publishNotice(e) {
    const id = e.currentTarget.dataset.id;
    const r = this.data.records.find(function (x) { return x.id === id; });
    wx.showToast({ title: '放鱼公告已发布，钓友端可见（演示）', icon: 'none', duration: 2000 });
  }
});
