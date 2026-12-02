const mock = require('../../../utils/mock.js');
const myVenues = require('../myVenues.js');

Page({
  data: {
    date: '2026-11-28',
    dayIncome: 0,
    dayExpense: 0,
    dayBalance: 0,
    dayBookings: 0,
    dayArrived: 0,
    stockingCost: 0,
    monthIncome: 0,
    monthExpense: 0,
    monthBalance: 0,
    monthDays: []
  },

  onLoad() {
    this.compute();
  },

  onShow() {
    this.compute();
  },

  getLists() {
    var app = getApp();
    var g = (app && app.globalData) || {};
    // mock 兜底时预约/放鱼只留自家钓场的（API 模式下 g.bookings / g.stocking
    // 已是商户接口隔离后的数据；账本 mock 无钓场归属字段，无法按钓场过滤）
    var ownVenues = myVenues.filterMockVenues(mock.venues);
    return {
      ledger: (g.ledger && g.ledger.length ? g.ledger : mock.ledger),
      bookings: (g.bookings && g.bookings.length ? g.bookings : myVenues.filterByMyVenues(mock.bookings, ownVenues)),
      stocking: (g.stocking && g.stocking.length ? g.stocking : myVenues.filterByMyVenues(mock.stocking, ownVenues))
    };
  },

  compute(date) {
    var d = date || this.data.date;
    var lists = this.getLists();
    var month = d.slice(0, 7);

    var dayIncome = 0;
    var dayExpense = 0;
    lists.ledger.forEach(function (l) {
      if (l.date === d) {
        if (l.kind === '收入') { dayIncome += Number(l.amount) || 0; }
        if (l.kind === '支出') { dayExpense += Number(l.amount) || 0; }
      }
    });

    var dayBookings = 0;
    var dayArrived = 0;
    lists.bookings.forEach(function (b) {
      if (b.date === d) {
        dayBookings += 1;
        if (b.status === '已完成') { dayArrived += 1; }
      }
    });

    var stockingCost = 0;
    lists.stocking.forEach(function (s) {
      if (s.date === d) { stockingCost += Number(s.cost) || 0; }
    });

    var monthIncome = 0;
    var monthExpense = 0;
    var byDay = {};
    lists.ledger.forEach(function (l) {
      if (l.date && l.date.slice(0, 7) === month) {
        if (!byDay[l.date]) { byDay[l.date] = { date: l.date, income: 0, expense: 0 }; }
        if (l.kind === '收入') {
          byDay[l.date].income += Number(l.amount) || 0;
          monthIncome += Number(l.amount) || 0;
        }
        if (l.kind === '支出') {
          byDay[l.date].expense += Number(l.amount) || 0;
          monthExpense += Number(l.amount) || 0;
        }
      }
    });
    var monthDays = Object.keys(byDay).sort().map(function (key) {
      return {
        date: key,
        label: key.slice(5),
        income: byDay[key].income,
        expense: byDay[key].expense,
        width: 0
      };
    });
    var maxIncome = 0;
    monthDays.forEach(function (item) {
      if (item.income > maxIncome) { maxIncome = item.income; }
    });
    monthDays.forEach(function (item) {
      item.width = maxIncome ? Math.round(item.income / maxIncome * 100) : 0;
    });

    this.setData({
      date: d,
      dayIncome: dayIncome,
      dayExpense: dayExpense,
      dayBalance: dayIncome - dayExpense,
      dayBookings: dayBookings,
      dayArrived: dayArrived,
      stockingCost: stockingCost,
      monthIncome: monthIncome,
      monthExpense: monthExpense,
      monthBalance: monthIncome - monthExpense,
      monthDays: monthDays
    });
  },

  onDateChange(e) {
    this.compute(e.detail.value);
  },

  goLedger() {
    wx.navigateTo({ url: '/pages/merchant/ledger/ledger' });
  }
});
