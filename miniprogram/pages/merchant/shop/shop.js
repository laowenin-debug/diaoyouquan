const mock = require('../../../utils/mock.js');
const myVenues = require('../myVenues.js');
const util = require('../../../utils/util.js');

const CATEGORIES = ['全部', '鱼竿', '鱼线', '鱼饵', '钓箱', '配件'];
const FORM_CATS = ['鱼竿', '鱼线', '鱼饵', '钓箱', '配件'];
const CAT_EMOJI = { '鱼竿': '🎣', '鱼线': '🧵', '鱼饵': '🐛', '钓箱': '🧰', '配件': '🎯' };
const CAT_COLOR = { '鱼竿': '#8E44AD', '鱼线': '#2E86C1', '鱼饵': '#C96A2B', '钓箱': '#117864', '配件': '#1A5276' };

Page({
  data: {
    products: [],
    orders: [],
    filtered: [],
    categories: CATEGORIES,
    formCats: FORM_CATS,
    activeCat: '全部',
    venues: [],
    venueNames: [],
    showForm: false,
    formName: '',
    formCatIdx: 0,
    formPrice: '',
    formStock: '',
    formVenueIdx: 0,
    editingId: '',
    editName: '',
    editPrice: '',
    editStock: ''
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
    // 商品与钓场都按商户隔离：先按 mock 兜底（ownerId 过滤）同步渲染，
    // 再用接口的自家钓场覆盖；接口失败时 loadMyVenues 内部已回落 mock。
    this.renderData(myVenues.filterMockVenues(mock.venues));
    myVenues.loadMyVenues().then(function (venues) {
      self.renderData(venues || []);
    });
  },

  renderData(venues) {
    var ctx = this.getCtx();
    var products = (ctx.g.products && ctx.g.products.length ? ctx.g.products : mock.products).slice();
    // 只显示自己商户的商品：按商品 venueId 落在自家钓场内过滤；后端商户接口
    // 已隔离返回的商品不带 venueId，直接保留。
    products = myVenues.filterByMyVenues(products, venues);
    var orders = (ctx.g.orders && ctx.g.orders.length ? ctx.g.orders : mock.orders).slice();
    var venueMap = {};
    venues.forEach(function (v) { venueMap[v.id] = v.name; });
    products.forEach(function (p) {
      if (typeof p.onSale === 'undefined') { p.onSale = true; }
      p.venueName = venueMap[p.venueId] || p.venueName || '';
    });
    this.setData({
      products: products,
      orders: orders,
      venues: venues,
      venueNames: venues.map(function (v) { return v.name; })
    });
    this.applyFilter();
  },

  // 商品图片点开放大（B 组 util.previewImages）：有真实图片地址才预览，
  // 只有 emoji 占位图的商品静默返回，不弹错。
  previewProduct(e) {
    var idx = Number(e.currentTarget.dataset.index);
    var p = this.data.filtered[idx];
    if (!p) { return; }
    var urls = [];
    if (p.image) { urls.push(p.image); }
    (p.images || []).forEach(function (u) {
      if (typeof u === 'string' && u) { urls.push(u); }
    });
    util.previewImages(urls[0] || '', urls);
  },

  applyFilter() {
    var cat = this.data.activeCat;
    var filtered = this.data.products.filter(function (p) {
      return cat === '全部' || p.category === cat;
    });
    this.setData({ filtered: filtered });
  },

  saveProducts() {
    var ctx = this.getCtx();
    ctx.g.products = this.data.products;
    if (ctx.app && ctx.app.saveData) { ctx.app.saveData(); }
  },

  saveOrders() {
    var ctx = this.getCtx();
    ctx.g.orders = this.data.orders;
    if (ctx.app && ctx.app.saveData) { ctx.app.saveData(); }
  },

  setCategory(e) {
    this.setData({ activeCat: e.currentTarget.dataset.cat });
    this.applyFilter();
  },

  toggleForm() {
    this.setData({ showForm: !this.data.showForm });
  },

  onFormNameInput(e) {
    this.setData({ formName: e.detail.value });
  },

  onFormPriceInput(e) {
    this.setData({ formPrice: e.detail.value });
  },

  onFormStockInput(e) {
    this.setData({ formStock: e.detail.value });
  },

  onFormCatChange(e) {
    this.setData({ formCatIdx: Number(e.detail.value) });
  },

  onFormVenueChange(e) {
    this.setData({ formVenueIdx: Number(e.detail.value) });
  },

  addProduct() {
    var name = (this.data.formName || '').trim();
    var price = Number(this.data.formPrice);
    var stock = Number(this.data.formStock);
    if (!name) {
      wx.showToast({ title: '请填写商品名称', icon: 'none' });
      return;
    }
    if (isNaN(price) || price <= 0) {
      wx.showToast({ title: '请填写正确的价格', icon: 'none' });
      return;
    }
    if (isNaN(stock) || stock < 0) {
      wx.showToast({ title: '请填写正确的库存', icon: 'none' });
      return;
    }
    var cat = FORM_CATS[this.data.formCatIdx];
    var venue = this.data.venues[this.data.formVenueIdx] || this.data.venues[0];
    var products = this.data.products.slice();
    products.unshift({
      id: 'g' + Date.now(),
      name: name,
      category: cat,
      price: price,
      origin: price,
      sales: 0,
      rating: 4.8,
      color: CAT_COLOR[cat] || '#0F5F5C',
      emoji: CAT_EMOJI[cat] || '🎣',
      stock: Math.floor(stock),
      venueId: venue ? venue.id : '',
      venueName: venue ? venue.name : '',
      desc: '商户新上架商品，到店自提。',
      specs: [],
      onSale: true
    });
    this.setData({
      products: products,
      showForm: false,
      formName: '',
      formPrice: '',
      formStock: '',
      formCatIdx: 0,
      formVenueIdx: 0
    });
    this.saveProducts();
    this.applyFilter();
    wx.showToast({ title: '商品已上架', icon: 'success' });
  },

  startEdit(e) {
    var idx = Number(e.currentTarget.dataset.index);
    var p = this.data.filtered[idx];
    if (!p) { return; }
    this.setData({
      editingId: p.id,
      editName: p.name,
      editPrice: String(p.price),
      editStock: String(p.stock)
    });
  },

  cancelEdit() {
    this.setData({ editingId: '', editName: '', editPrice: '', editStock: '' });
  },

  onEditNameInput(e) {
    this.setData({ editName: e.detail.value });
  },

  onEditPriceInput(e) {
    this.setData({ editPrice: e.detail.value });
  },

  onEditStockInput(e) {
    this.setData({ editStock: e.detail.value });
  },

  saveEdit(e) {
    var id = e.currentTarget.dataset.id;
    var name = (this.data.editName || '').trim();
    var price = Number(this.data.editPrice);
    var stock = Number(this.data.editStock);
    var products = this.data.products.slice();
    products.forEach(function (p) {
      if (p.id === id) {
        if (name) { p.name = name; }
        if (!isNaN(price) && price >= 0) { p.price = price; }
        if (!isNaN(stock) && stock >= 0) { p.stock = Math.floor(stock); }
      }
    });
    this.setData({ products: products, editingId: '', editName: '', editPrice: '', editStock: '' });
    this.saveProducts();
    this.applyFilter();
    wx.showToast({ title: '已保存', icon: 'success' });
  },

  toggleSale(e) {
    var id = e.currentTarget.dataset.id;
    var label = '';
    var products = this.data.products.slice();
    products.forEach(function (p) {
      if (p.id === id) {
        p.onSale = !p.onSale;
        label = p.onSale ? '已上架' : '已下架';
      }
    });
    this.setData({ products: products });
    this.saveProducts();
    this.applyFilter();
    wx.showToast({ title: label, icon: 'success' });
  },

  removeProduct(e) {
    var id = e.currentTarget.dataset.id;
    var products = this.data.products.filter(function (p) { return p.id !== id; });
    this.setData({ products: products });
    this.saveProducts();
    this.applyFilter();
    wx.showToast({ title: '已删除', icon: 'success' });
  },

  verifyOrder(e) {
    var id = e.currentTarget.dataset.id;
    var orders = this.data.orders.slice();
    orders.forEach(function (o) {
      if (o.id === id) { o.status = '已完成'; }
    });
    this.setData({ orders: orders });
    this.saveOrders();
    wx.showToast({ title: '已核销，自提完成', icon: 'success' });
  },

  confirmPay(e) {
    var id = e.currentTarget.dataset.id;
    var orders = this.data.orders.slice();
    orders.forEach(function (o) {
      if (o.id === id) { o.status = '线下已付款'; }
    });
    this.setData({ orders: orders });
    this.saveOrders();
    wx.showToast({ title: '已登记线下收款', icon: 'success' });
  }
});
