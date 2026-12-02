const mock = require('../../../utils/mock.js');
const myVenues = require('../myVenues.js');
const TODAY = '2026-11-28';
const MONTH = '2026-11';
const IN_CATS = ['钓位收入', '会员消费', '餐饮收入', '渔具销售', '其他收入'];
const OUT_CATS = ['放鱼成本', '饲料鱼药', '员工工资', '水电费用', '餐饮采购', '维修支出'];

Page({
  data: {
    records: [],
    pondIncome: [],
    kinds: ['收入', '支出'],
    categories: IN_CATS,
    todayIncome: 0,
    todayExpense: 0,
    todayBalance: 0,
    monthIncome: 0,
    monthExpense: 0,
    monthBalance: 0,
    form: { date: TODAY, kind: '收入', category: '钓位收入', amount: '', note: '' },
    kindIndex: 0,
    catIndex: 0
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    const app = getApp();
    const g = app.globalData;
    const ledger = (g.ledger && g.ledger.length) ? g.ledger : mock.ledger;
    const bookings = (g.bookings && g.bookings.length) ? g.bookings : myVenues.filterByMyVenues(mock.bookings, myVenues.filterMockVenues(mock.venues));
    const sorted = ledger.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    let todayIncome = 0;
    let todayExpense = 0;
    let monthIncome = 0;
    let monthExpense = 0;
    ledger.forEach(function (r) {
      const amt = Number(r.amount) || 0;
      if (r.date === TODAY) {
        if (r.kind === '收入') { todayIncome += amt; }
        if (r.kind === '支出') { todayExpense += amt; }
      }
      if (r.date && r.date.indexOf(MONTH) === 0) {
        if (r.kind === '收入') { monthIncome += amt; }
        if (r.kind === '支出') { monthExpense += amt; }
      }
    });
    // 各鱼塘收入：按预约订单价格汇总（已取消除外）
    const map = {};
    bookings.forEach(function (b) {
      if (b.status === '已取消') { return; }
      const key = b.pondName;
      if (!map[key]) { map[key] = { pondName: b.pondName, venueName: b.venueName, total: 0, count: 0 }; }
      map[key].total += Number(b.price) || 0;
      map[key].count += 1;
    });
    const pondIncome = Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return b.total - a.total; });
    this.setData({
      records: sorted,
      pondIncome: pondIncome,
      todayIncome: todayIncome,
      todayExpense: todayExpense,
      todayBalance: todayIncome - todayExpense,
      monthIncome: monthIncome,
      monthExpense: monthExpense,
      monthBalance: monthIncome - monthExpense
    });
  },

  onDateChange(e) {
    const form = this.data.form;
    form.date = e.detail.value;
    this.setData({ form: form });
  },

  onKindChange(e) {
    const kindIndex = Number(e.detail.value);
    const kind = this.data.kinds[kindIndex];
    const categories = kind === '收入' ? IN_CATS : OUT_CATS;
    const form = this.data.form;
    form.kind = kind;
    form.category = categories[0];
    this.setData({ kindIndex: kindIndex, catIndex: 0, categories: categories, form: form });
  },

  onCatChange(e) {
    const catIndex = Number(e.detail.value);
    const form = this.data.form;
    form.category = this.data.categories[catIndex];
    this.setData({ catIndex: catIndex, form: form });
  },

  onFormInput(e) {
    const field = e.currentTarget.dataset.field;
    const form = this.data.form;
    form[field] = e.detail.value;
    this.setData({ form: form });
  },

  saveRecord() {
    const form = this.data.form;
    const amount = Number(form.amount);
    if (!form.amount || isNaN(amount) || amount <= 0) {
      wx.showToast({ title: '请输入有效金额', icon: 'none' });
      return;
    }
    const app = getApp();
    app.globalData.ledger.unshift({
      id: 'le' + Date.now(),
      date: form.date || TODAY,
      kind: form.kind,
      category: form.category,
      amount: amount,
      note: form.note || ''
    });
    app.saveData();
    this.setData({ form: { date: TODAY, kind: '收入', category: '钓位收入', amount: '', note: '' }, kindIndex: 0, catIndex: 0, categories: IN_CATS });
    this.loadData();
    wx.showToast({ title: '账目已记入', icon: 'success' });
  },

  goReport() {
    wx.navigateTo({ url: '/pages/merchant/report/report' });
  }
});
