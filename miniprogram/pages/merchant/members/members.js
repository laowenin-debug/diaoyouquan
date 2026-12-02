const mock = require('../../../utils/mock.js');
const myVenues = require('../myVenues.js');
const LEVELS = ['普通', '银卡', '金卡', '钻石'];

Page({
  data: {
    customers: [],
    filtered: [],
    keyword: '',
    tags: ['全部', '常客', '新客', '久未到店'],
    activeTag: '全部',
    expandedId: '',
    history: [],
    showAdd: false,
    levels: LEVELS,
    newCustomer: { name: '', phone: '', level: '普通' }
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    const app = getApp();
    const g = app.globalData;
    const customers = (g.customers && g.customers.length) ? g.customers : mock.customers;
    this.setData({ customers: customers });
    this.applyFilter();
  },

  applyFilter() {
    const kw = (this.data.keyword || '').trim();
    const tag = this.data.activeTag;
    const list = this.data.customers.filter(function (c) {
      const matchKw = !kw || c.name.indexOf(kw) !== -1 || (c.phone && c.phone.indexOf(kw) !== -1);
      const matchTag = tag === '全部' || (c.tags || []).indexOf(tag) !== -1;
      return matchKw && matchTag;
    });
    this.setData({ filtered: list });
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value });
    this.applyFilter();
  },

  setTag(e) {
    this.setData({ activeTag: e.currentTarget.dataset.tag });
    this.applyFilter();
  },

  toggleDetail(e) {
    const id = e.currentTarget.dataset.id;
    if (this.data.expandedId === id) {
      this.setData({ expandedId: '', history: [] });
      return;
    }
    const c = this.data.customers.find(function (x) { return x.id === id; });
    const app = getApp();
    const bookings = (app.globalData.bookings && app.globalData.bookings.length) ? app.globalData.bookings : myVenues.filterByMyVenues(mock.bookings, myVenues.filterMockVenues(mock.venues));
    const history = bookings.filter(function (b) { return b.customer === (c && c.name); });
    this.setData({ expandedId: id, history: history });
  },

  changeLevel(e) {
    const ds = e.currentTarget.dataset;
    const customers = this.data.customers;
    const c = customers.find(function (x) { return x.id === ds.id; });
    if (!c) { return; }
    c.level = ds.level;
    getApp().saveData();
    this.setData({ customers: customers });
    this.applyFilter();
    wx.showToast({ title: '已调整为' + ds.level, icon: 'success' });
  },

  toggleAdd() {
    this.setData({ showAdd: !this.data.showAdd });
  },

  onNewInput(e) {
    const field = e.currentTarget.dataset.field;
    const nc = this.data.newCustomer;
    nc[field] = e.detail.value;
    this.setData({ newCustomer: nc });
  },

  onLevelChange(e) {
    const nc = this.data.newCustomer;
    nc.level = this.data.levels[Number(e.detail.value)];
    this.setData({ newCustomer: nc });
  },

  addCustomer() {
    const nc = this.data.newCustomer;
    if (!nc.name || !nc.phone) {
      wx.showToast({ title: '请填写姓名和电话', icon: 'none' });
      return;
    }
    const app = getApp();
    app.globalData.customers.unshift({
      id: 'cu' + Date.now(),
      name: nc.name,
      phone: nc.phone,
      level: nc.level || '普通',
      totalSpent: 0,
      visits: 0,
      lastVisit: '2026-11-28',
      tags: ['新客']
    });
    app.saveData();
    this.setData({ showAdd: false, newCustomer: { name: '', phone: '', level: '普通' }, keyword: '', activeTag: '全部' });
    this.loadData();
    wx.showToast({ title: '客户已新增', icon: 'success' });
  }
});
