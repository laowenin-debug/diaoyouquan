const mock = require('../../../utils/mock.js');
const util = require('../../../utils/util.js');
const api = require('../../../utils/api.js');
const tide = require('../../../utils/tide.js');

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
    // v2.4 潮汐：选中站 + 选中日 + 派生展示数据
    dayIndex: 0,
    day: null,
    tideDays: [],
    segments: [],
    extremaList: [],
    bestWindows: [],
    fishingMode: false,
    tideSource: '演示数据',
    tideNote: '',
    nowTide: null,
    isToday: false,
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
    // 默认站：东莞金泰花园（mock.tides 第 0 个）；默认日：今天（在列表里就选中它）
    this.loadTidePort(0);
  },

  onReady() {
    // 画布布局完成后补画一次（onLoad 时画布可能还没量好宽）
    var self = this;
    setTimeout(function () { self.drawTide(); }, 300);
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

  // ---------- 潮汐（v2.4）：24 小时曲线 + 7 天条 + 涨退潮表 ----------
  // 切换港口：默认选中今天（在列表里），否则第 0 天
  loadTidePort(index) {
    var port = mock.tides[index];
    var today = tide.todayFullDate();
    var dayIndex = 0;
    for (var i = 0; i < port.days.length; i++) {
      if (port.days[i].fullDate === today) { dayIndex = i; break; }
    }
    this.setData({
      portIndex: index, port: port,
      tideDays: port.days.map(function (d, j) {
        return { index: j, date: d.date, fullDate: d.fullDate || '', weekday: d.weekday || '',
          lunar: d.lunar || '', tideType: d.tideType || '' };
      })
    });
    this.selectTideDay(dayIndex, true);
  },

  onPortTap(e) {
    this.loadTidePort(Number(e.currentTarget.dataset.index));
  },

  // 选中某天：算分段表、钓鱼窗口、当前潮况，画曲线；station 配好就试真数据
  selectTideDay(dayIndex, keepPort) {
    var port = this.data.port;
    var day = port.days[dayIndex];
    var now = new Date();
    var isToday = day.fullDate === tide.todayFullDate();
    var nowMin = now.getHours() * 60 + now.getMinutes();
    this.setData({
      dayIndex: dayIndex, day: day,
      segments: tide.tideSegments(day),
      extremaList: tide.extrema(day).map(function (e) {
        return { type: e.type, label: tide.minToTime(e.min) };
      }),
      bestWindows: tide.bestWindows(day),
      nowTide: isToday ? tide.nowInfo(day, nowMin) : null,
      isToday: isToday,
      tideSource: '演示数据',
      tideNote: port.station
        ? '演示数据 · 和风 KEY 未配置，配好 KEY 并填潮汐站 ID 后自动变真数据'
        : '演示数据 · 和风 KEY 未配置，配好 KEY 后自动变真数据'
    });
    var self = this;
    setTimeout(function () { self.drawTide(); }, 60);
    this.tryRealTide(port, day);
  },

  onTideDayTap(e) {
    this.selectTideDay(Number(e.currentTarget.dataset.index));
  },

  onTidePrev() {
    if (this.data.dayIndex > 0) this.selectTideDay(this.data.dayIndex - 1);
  },

  onTideNext() {
    if (this.data.dayIndex < this.data.port.days.length - 1) {
      this.selectTideDay(this.data.dayIndex + 1);
    }
  },

  // 钓鱼模式开关：高亮满潮前后 / 干潮后的窗口（画布重画 + 列表展示）
  onFishingToggle(e) {
    var on = !!(e.detail && e.detail.value);
    this.setData({ fishingMode: on });
    this.drawTide();
  },

  // 真潮汐：station 为空不请求；成功则用和风拐点 + 逐小时潮高替换演示日
  // （农历、潮汛、实况天气和风不给，保留演示日的字段），失败静默留演示数据。
  tryRealTide(port, demoDay) {
    var self = this;
    if (!port.station || typeof api.getTide !== 'function') return;
    api.getTide(port.station, demoDay.fullDate).then(function (resp) {
      var real = tide.adaptQWeatherTide(resp, demoDay.fullDate);
      if (!real) return;
      real.date = demoDay.date;
      real.weekday = demoDay.weekday;
      real.lunar = demoDay.lunar || '';
      real.tideType = demoDay.tideType || '';
      real.weather = demoDay.weather || null;
      var now = new Date();
      var isToday = real.fullDate === tide.todayFullDate();
      var nowMin = now.getHours() * 60 + now.getMinutes();
      self.setData({
        day: real,
        segments: tide.tideSegments(real),
        extremaList: tide.extrema(real).map(function (e) {
          return { type: e.type, label: tide.minToTime(e.min) };
        }),
        bestWindows: tide.bestWindows(real),
        nowTide: isToday ? tide.nowInfo(real, nowMin) : null,
        isToday: isToday,
        tideSource: '实时潮汐',
        tideNote: '和风实时潮汐 · ' + port.port
      });
      self.drawTide();
    }, function () { /* 503 无 KEY / 网络错：留演示数据，不打扰 */ });
  },

  // 24 小时潮高曲线（canvas）：白天/晚上底色 + 潮高曲线 + 满/干潮钉 + 流速红线
  // + 当前时刻线；钓鱼模式开时叠加金色窗口。画布量不到宽时跳过，等 onReady 补画。
  drawTide() {
    var self = this;
    var day = this.data.day;
    if (!day) return;
    var query = wx.createSelectorQuery();
    query.select('#tideCanvas').boundingClientRect(function (rect) {
      if (!rect || !rect.width) return;
      try {
        var ctx = wx.createCanvasContext('tideCanvas');
        var W = rect.width, H = rect.height;
        var padL = 40, padR = 10, padT = 30, padB = 26;
        var plotW = W - padL - padR, plotH = H - padT - padB;
        var series = tide.curveSeries(day, 10);
        var maxH = 0;
        series.forEach(function (p) { if (p.height > maxH) maxH = p.height; });
        var yMax = Math.ceil((maxH + 0.3) * 2) / 2;
        var X = function (min) { return padL + plotW * min / 1440; };
        var Y = function (h) { return padT + plotH * (1 - h / yMax); };
        // 底色：整块深海蓝；白天 6:00–18:00 稍亮
        ctx.setFillStyle('#0E2A33');
        ctx.fillRect(0, 0, W, H);
        ctx.setFillStyle('rgba(79, 209, 197, 0.12)');
        ctx.fillRect(X(360), padT, X(1080) - X(360), plotH);
        // 网格 + Y 轴刻度
        ctx.setStrokeStyle('rgba(255,255,255,0.14)');
        ctx.setLineWidth(1);
        ctx.setFontSize(20);
        ctx.setFillStyle('rgba(255,255,255,0.75)');
        ctx.setTextAlign('right');
        for (var g = 0; g <= yMax + 0.001; g += 0.5) {
          ctx.beginPath();
          ctx.moveTo(padL, Y(g));
          ctx.lineTo(W - padR, Y(g));
          ctx.stroke();
          ctx.fillText(g.toFixed(1), padL - 6, Y(g) + 7);
        }
        // X 轴：每 3 小时
        ctx.setTextAlign('center');
        for (var hh = 0; hh <= 24; hh += 3) {
          ctx.fillText(hh + ':00', X(hh * 60), H - 6);
        }
        // 钓鱼模式：金色窗口
        if (self.data.fishingMode) {
          ctx.setFillStyle('rgba(255, 193, 7, 0.20)');
          self.data.bestWindows.forEach(function (w) {
            ctx.fillRect(X(w.from), padT, X(w.to) - X(w.from), plotH);
          });
        }
        // 流速红线（相对流速，画在底部 16% 的带子里）
        var flowBase = padT + plotH;
        var flowH = plotH * 0.16;
        ctx.beginPath();
        ctx.setStrokeStyle('#FF5252');
        ctx.setLineWidth(2);
        series.forEach(function (p, i) {
          var x = X(p.min), y = flowBase - p.flow * flowH;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
        // 潮高曲线 + 填充
        ctx.beginPath();
        series.forEach(function (p, i) {
          var x = X(p.min), y = Y(p.height);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.setStrokeStyle('#4FD1C5');
        ctx.setLineWidth(3);
        ctx.stroke();
        ctx.lineTo(X(1440), padT + plotH);
        ctx.lineTo(X(0), padT + plotH);
        ctx.closePath();
        ctx.setFillStyle('rgba(79, 209, 197, 0.25)');
        ctx.fill();
        // 满/干潮钉：红=满潮，紫=干潮，时间标在点上方
        ctx.setTextAlign('center');
        ctx.setFontSize(22);
        tide.extrema(day).forEach(function (e) {
          var x = X(e.min), y = Y(e.height);
          ctx.beginPath();
          ctx.arc(x, y, 7, 0, Math.PI * 2);
          ctx.setFillStyle(e.type === 'H' ? '#FF6B6B' : '#B39DDB');
          ctx.fill();
          ctx.setFillStyle(e.type === 'H' ? '#FF8A80' : '#D1C4E9');
          ctx.fillText(tide.minToTime(e.min), x, y - 14);
        });
        // 当前时刻线（仅当天）
        if (self.data.isToday && self.data.nowTide) {
          var now = new Date();
          var nm = now.getHours() * 60 + now.getMinutes();
          var nh = tide.heightAt(day, nm);
          ctx.setStrokeStyle('rgba(255,255,255,0.65)');
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(X(nm), padT);
          ctx.lineTo(X(nm), padT + plotH);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(X(nm), Y(nh), 6, 0, Math.PI * 2);
          ctx.setFillStyle('#FFFFFF');
          ctx.fill();
        }
        ctx.draw();
      } catch (err) { /* 画布不可用时静默，列表数据不受影响 */ }
    }).exec();
  }
});
