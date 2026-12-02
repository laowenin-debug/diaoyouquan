const mock = require('../../../utils/mock.js');
const util = require('../../../utils/util.js');
const api = require('../../../utils/api.js');

// QWeather textDay -> 页面 icon（mock 天气用的同一套 emoji）
const COND_ICONS = [
  { keys: ['晴'], icon: '☀️' },
  { keys: ['多云'], icon: '⛅' },
  { keys: ['阴'], icon: '☁️' },
  { keys: ['雷'], icon: '⛈️' },
  { keys: ['雪'], icon: '❄️' },
  { keys: ['雨'], icon: '🌧️' },
  { keys: ['雾', '霾'], icon: '🌫️' }
];

function condIcon(text) {
  for (var i = 0; i < COND_ICONS.length; i++) {
    for (var j = 0; j < COND_ICONS[i].keys.length; j++) {
      if ((text || '').indexOf(COND_ICONS[i].keys[j]) >= 0) return COND_ICONS[i].icon;
    }
  }
  return '🌤️';
}

// 天气状况 -> 钓鱼指数（QWeather daily 没有钓鱼指数，按经验估算）
function fishingIndex(cond) {
  if (!cond) return 70;
  if (cond.indexOf('晴') >= 0) return 90;
  if (cond.indexOf('多云') >= 0) return 82;
  if (cond.indexOf('阴') >= 0) return 65;
  if (cond.indexOf('雨') >= 0) return 50;
  if (cond.indexOf('雪') >= 0) return 45;
  return 70;
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

// QWeather daily[] -> 页面现有的 week 数据结构
// daily 项：{ fxDate: '2026-12-03', textDay, tempMax, tempMin, windDirDay, windScaleDay }
function adaptQWeatherDaily(daily) {
  return (daily || []).map(function (d) {
    var dt = new Date(d.fxDate + 'T12:00:00');
    var date = d.fxDate.slice(5).replace('-', '月') + '日';
    var cond = d.textDay || '';
    var index = fishingIndex(cond);
    return {
      date: date,
      weekday: WEEKDAYS[dt.getDay()] || '',
      cond: cond,
      icon: condIcon(cond),
      high: Number(d.tempMax),
      low: Number(d.tempMin),
      wind: d.windDirDay || '',
      level: (d.windScaleDay || '') + '级',
      pressure: '',
      index: index,
      indexText: util.fishingIndexText(index)
    };
  });
}

// 经纬度 -> mock 天气城市（落在哪个城市附近就用哪个城市的演示数据兜底）
function cityByLocation(lat, lng) {
  if (lat >= 24.3 && lat <= 24.9 && lng >= 117.9 && lng <= 118.4) return '厦门';
  if (lat >= 22.4 && lat <= 22.9 && lng >= 113.8 && lng <= 114.6) return '深圳';
  if (lat >= 36.0 && lat <= 36.6 && lng >= 120.2 && lng <= 120.7) return '青岛';
  if (lat >= 30.0 && lat <= 30.6 && lng >= 119.9 && lng <= 120.4) return '杭州';
  if (lat >= 30.4 && lat <= 31.0 && lng >= 114.0 && lng <= 114.6) return '武汉';
  return null;
}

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
    bestTimes: ['清晨 05:00–08:00（鱼儿开口高峰）', '傍晚 17:00–19:00（日落前后最活跃）', '阴天全天可钓，雨后水氧足更佳'],
    // 定位天气状态：'定位'（QWeather 实时）/ '演示数据'（mock 兜底）
    weatherSource: '演示数据',
    weatherNote: '',
    locating: false
  },

  onLoad() {
    this.setData({ ports: mock.tides.map(function (t) { return t.port; }) });
    // 先定位再查天气；失败（拒绝授权、503 无 KEY、网络错）时兜底用 mock 演示数据
    this.locateWeather(false);
    this.loadTide(0);
  },

  // 演示数据兜底：能对上定位城市就显示它，对不上默认厦门，并注明“演示数据”
  loadMockWeather(city, note) {
    const days = mock.weather[city].map(function (d) {
      return Object.assign({}, d, { indexText: util.fishingIndexText(d.index) });
    });
    const best = days.filter(function (d) { return d.index >= 75; });
    this.setData({
      city: city,
      week: days,
      bestDays: best,
      weatherSource: '演示数据',
      weatherNote: note || ('演示数据 · ' + city)
    });
  },

  // 天气预报：切换城市（保留原有行为：mock 演示数据）
  loadWeather(city) {
    this.loadMockWeather(city);
  },

  onCityTap(e) {
    this.loadWeather(e.currentTarget.dataset.city);
  },

  // 定位天气：wx.getLocation(gcj02) -> api.getWeatherByLocation(lat, lng)
  // （约定：D 组在 api.js 实现 getWeatherByLocation，即 request('/tools/weather?location=' + lng + ',' + lat)）
  locateWeather(manual) {
    var self = this;
    if (manual) this.setData({ locating: true });
    wx.getLocation({
      type: 'gcj02',
      success: function (res) {
        var lat = res.latitude;
        var lng = res.longitude;
        var matched = cityByLocation(lat, lng);
        if (typeof api.getWeatherByLocation !== 'function') {
          self.setData({ locating: false });
          self.loadMockWeather(matched || '厦门', '演示数据 · ' + (matched || '厦门'));
          return;
        }
        api.getWeatherByLocation(lat, lng).then(function (resp) {
          var daily = (resp && resp.daily) || (resp && resp.data && resp.data.daily);
          if (!daily || !daily.length) throw new Error('QWeather 未返回 daily 数据');
          var days = adaptQWeatherDaily(daily);
          var best = days.filter(function (d) { return d.index >= 75; });
          self.setData({
            city: matched || '厦门',
            week: days,
            bestDays: best,
            weatherSource: '定位',
            weatherNote: '📍 当前位置的实时天气' + (matched ? ' · ' + matched : ''),
            locating: false
          });
          if (manual) wx.showToast({ title: '已定位到当前位置', icon: 'success' });
        }, function () {
          // 503 无 KEY / 网络错等：兜底 mock 演示数据
          self.setData({ locating: false });
          self.loadMockWeather(matched || '厦门', '演示数据 · ' + (matched || '厦门') + '（实时天气暂不可用）');
          if (manual) wx.showToast({ title: '实时天气暂不可用，已显示演示数据', icon: 'none' });
        });
      },
      fail: function (err) {
        // 拒绝授权等：兜底默认厦门演示数据
        self.setData({ locating: false });
        self.loadMockWeather('厦门', '演示数据 · 厦门（未获取到定位）');
        if (manual) {
          if (err && /deny|auth/i.test(err.errMsg || '')) {
            wx.showModal({
              title: '需要定位权限',
              content: '请在设置中开启位置权限，才能使用定位天气。',
              confirmText: '去设置',
              success: function (r) {
                if (r.confirm) wx.openSetting({});
              }
            });
          } else {
            wx.showToast({ title: '定位失败，已显示演示数据', icon: 'none' });
          }
        }
      }
    });
  },

  // “定位”按钮：重新定位并查天气
  onLocateTap() {
    this.locateWeather(true);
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
