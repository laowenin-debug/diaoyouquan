const mock = require('../../../utils/mock.js');
const myVenues = require('../myVenues.js');

Page({
  data: {
    bookings: [],
    filtered: [],
    filters: ['全部', '待付款', '线下已付款', '待核销', '已完成', '已取消'],
    activeFilter: '全部',
    counts: {}
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    const app = getApp();
    const g = app.globalData;
    const bookings = (g.bookings && g.bookings.length) ? g.bookings : myVenues.filterByMyVenues(mock.bookings, myVenues.filterMockVenues(mock.venues));
    const counts = { '全部': bookings.length };
    this.data.filters.forEach(function (f) {
      if (f !== '全部') {
        counts[f] = bookings.filter(function (b) { return b.status === f; }).length;
      }
    });
    this.setData({ bookings: bookings, counts: counts });
    this.applyFilter();
  },

  applyFilter() {
    const f = this.data.activeFilter;
    const list = f === '全部' ? this.data.bookings : this.data.bookings.filter(function (b) { return b.status === f; });
    this.setData({ filtered: list });
  },

  setFilter(e) {
    this.setData({ activeFilter: e.currentTarget.dataset.filter });
    this.applyFilter();
  },

  updateStatus(id, status, toastText, payMethod) {
    const bookings = this.data.bookings;
    const b = bookings.find(function (x) { return x.id === id; });
    if (!b) { return; }
    b.status = status;
    if (payMethod) { b.payMethod = payMethod; }
    getApp().saveData();
    this.loadData();
    wx.showToast({ title: toastText, icon: 'success' });
  },

  confirmPayment(e) {
    this.updateStatus(e.currentTarget.dataset.id, '线下已付款', '已登记线下收款', '线下微信');
  },

  verifyBooking(e) {
    this.updateStatus(e.currentTarget.dataset.id, '已完成', '已核销');
  },

  rejectBooking(e) {
    this.updateStatus(e.currentTarget.dataset.id, '已取消', '订单已取消');
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/booking/detail/detail?id=' + id });
  }
});
