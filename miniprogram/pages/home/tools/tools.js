const mock = require('../../../utils/mock.js');
const util = require('../../../utils/util.js');

Page({
  data: {
    cities: mock.weatherCities,
    city: '厦门',
    week: [],
    bestDays: [],
    ports: [],
    portIndex: 0,
    port: null,
    tideDays: [],
    bestTimes: ['清晨 05:00–08:00（鱼儿开口高峰）', '傍晚 17:00–19:00（日落前后最活跃）', '阴天全天可钓，雨后水氧足更佳']
  },

  onLoad() {
    this.setData({ ports: mock.tides.map(function (t) { return t.port; }) });
    this.loadWeather('厦门');
    this.loadTide(0);
  },

  // 天气预报：切换城市
  loadWeather(city) {
    const days = mock.weather[city].map(function (d) {
      return Object.assign({}, d, { indexText: util.fishingIndexText(d.index) });
    });
    const best = days.filter(function (d) { return d.index >= 75; });
    this.setData({ city: city, week: days, bestDays: best });
  },

  onCityTap(e) {
    this.loadWeather(e.currentTarget.dataset.city);
  },

  // 潮汐表：切换港口，算出每条潮汐的高度条宽度
  loadTide(index) {
    const port = mock.tides[index];
    const days = port.days.map(function (day) {
      const all = day.high.concat(day.low);
      const max = Math.max.apply(null, all.map(function (t) { return t.height; }));
      const fmt = function (list, type) {
        return list.map(function (t) {
          return Object.assign({}, t, { type: type, bar: Math.round(t.height / max * 100) });
        });
      };
      const tides = fmt(day.high, '涨潮').concat(fmt(day.low, '退潮'));
      tides.sort(function (a, b) { return a.time.localeCompare(b.time); });
      return Object.assign({}, day, { tides: tides });
    });
    this.setData({ portIndex: index, port: port, tideDays: days });
  },

  onPortTap(e) {
    this.loadTide(Number(e.currentTarget.dataset.index));
  }
});
