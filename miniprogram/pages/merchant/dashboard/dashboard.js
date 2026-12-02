const mock = require('../../../utils/mock.js');
const myVenues = require('../myVenues.js');
const TODAY = '2026-11-28';
const MONTH = '2026-11';

Page({
  data: {
    today: TODAY,
    todayBookings: 0,
    freeSpots: 0,
    todayIncome: 0,
    notArrived: 0,
    pendingOrders: 0,
    todayStockingCount: 0,
    todayStockingWeight: 0,
    monthIncome: 0,
    monthExpense: 0,
    monthBalance: 0,
    venueCount: 0,
    customerCount: 0,
    todayBookingList: [],
    tools: [
      { icon: '🏞️', label: '钓场管理', url: '/pages/merchant/venue/venue' },
      { icon: '📋', label: '预约订单', url: '/pages/merchant/booking/booking' },
      { icon: '👥', label: '会员管理', url: '/pages/merchant/members/members' },
      { icon: '🐟', label: '放鱼记录', url: '/pages/merchant/stocking/stocking' },
      { icon: '💰', label: '经营账本', url: '/pages/merchant/ledger/ledger' },
      { icon: '🧑‍💼', label: '员工管理', url: '/pages/merchant/staff/staff' },
      { icon: '📊', label: '经营报表', url: '/pages/merchant/report/report' },
      { icon: '🛒', label: '商品管理', url: '/pages/merchant/shop/shop' },
      { icon: '🎉', label: '活动管理', url: '/pages/merchant/activity/activity' }
    ]
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    const self = this;
    // 先按 mock 兜底（ownerId 过滤）同步渲染，再用接口的自家钓场覆盖重算；
    // 接口失败时 loadMyVenues 内部已回落 mock，不会留空。
    this.renderStats(myVenues.filterMockVenues(mock.venues));
    myVenues.loadMyVenues().then(function (venues) {
      self.renderStats(venues || []);
    });
  },

  // 全部统计只按自家钓场算：钓场数、空闲钓位数来自 venues；预约/放鱼在
  // mock 兜底时也按自家钓场过滤（API 模式下 g.bookings / g.stocking 已是
  // 商户接口隔离后的数据，直接用）。
  renderStats(venues) {
    const app = getApp();
    const g = app.globalData;
    const ownVenues = myVenues.filterMockVenues(mock.venues);
    const bookings = (g.bookings && g.bookings.length) ? g.bookings : myVenues.filterByMyVenues(mock.bookings, ownVenues);
    const ledger = (g.ledger && g.ledger.length) ? g.ledger : mock.ledger;
    const stocking = (g.stocking && g.stocking.length) ? g.stocking : myVenues.filterByMyVenues(mock.stocking, ownVenues);
    const customers = (g.customers && g.customers.length) ? g.customers : mock.customers;

    const todayBookings = bookings.filter(function (b) { return b.date === TODAY; });
    let freeSpots = 0;
    venues.forEach(function (v) {
      (v.ponds || []).forEach(function (p) {
        (p.spots || []).forEach(function (s) { if (s.status === '空闲') { freeSpots++; } });
      });
    });
    let todayIncome = 0;
    let monthIncome = 0;
    let monthExpense = 0;
    ledger.forEach(function (r) {
      if (r.date === TODAY && r.kind === '收入') { todayIncome += Number(r.amount) || 0; }
      if (r.date && r.date.indexOf(MONTH) === 0) {
        if (r.kind === '收入') { monthIncome += Number(r.amount) || 0; }
        if (r.kind === '支出') { monthExpense += Number(r.amount) || 0; }
      }
    });
    const notArrived = todayBookings.filter(function (b) { return b.status === '线下已付款'; }).length;
    const pendingOrders = bookings.filter(function (b) { return b.status === '待付款' || b.status === '待核销'; }).length;
    const todayStocking = stocking.filter(function (s) { return s.date === TODAY; });
    const todayStockingWeight = todayStocking.reduce(function (sum, s) { return sum + (Number(s.weight) || 0); }, 0);

    this.setData({
      todayBookings: todayBookings.length,
      freeSpots: freeSpots,
      todayIncome: todayIncome,
      notArrived: notArrived,
      pendingOrders: pendingOrders,
      todayStockingCount: todayStocking.length,
      todayStockingWeight: todayStockingWeight,
      monthIncome: monthIncome,
      monthExpense: monthExpense,
      monthBalance: monthIncome - monthExpense,
      venueCount: venues.length,
      customerCount: customers.length,
      todayBookingList: todayBookings
    });
  },

  goTool(e) {
    const url = e.currentTarget.dataset.url;
    if (url) { wx.navigateTo({ url: url }); }
  },

  goBookingDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/booking/detail/detail?id=' + id });
  },

  goBooking() {
    wx.navigateTo({ url: '/pages/merchant/booking/booking' });
  },

  goLedger() {
    wx.navigateTo({ url: '/pages/merchant/ledger/ledger' });
  },

  goReport() {
    wx.navigateTo({ url: '/pages/merchant/report/report' });
  }
});
