// 钓友圈 v2.4 —— 潮汐曲线纯函数（不依赖 wx，可用 node 直接测）。
// 数据口径：一天 = { date, fullDate:'2026-12-03', weekday, lunar:'廿五',
//   tideType:'小潮(死汛)', high:[{time:'7:00',height:2.3}], low:[...],
//   startHeight:1.7, endHeight:2.0, weather:{...}, hourly:[{min,height}] }
//   - high/low 是当天的满潮/干潮拐点；startHeight/endHeight 是 0:00 / 24:00 的潮高
//     （没给时用相邻两拐点的中值估算，只影响演示数据，实时数据走 hourly）。
//   - hourly 是和风 tideHourly 的逐小时潮高（有它时曲线直接用它插值，不用余弦拟合）。
// 流速说明：和风潮汐只给潮高，不给流速；红线是“相对流速”= |潮高变化率|
//   归一化到当天最大值，仅表示涨落快慢，不能当绝对米/秒用。

function timeToMin(t) {
  var p = String(t).split(':');
  return (+p[0]) * 60 + (+p[1] || 0);
}

function minToTime(m) {
  m = Math.max(0, Math.min(1439, Math.round(m)));
  var h = Math.floor(m / 60);
  var mm = m % 60;
  return h + ':' + (mm < 10 ? '0' + mm : '' + mm);
}

function pad2(n) { return (n < 10 ? '0' + n : '' + n); }

function dateToCompact(fullDate) {
  // '2026-12-03' -> '20261203'（和风 /v7/ocean/tide 的 date 参数格式）
  return String(fullDate || '').replace(/-/g, '');
}

function todayFullDate() {
  var d = new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

// 当天全部拐点，按时间排序：{ min, height, type:'H' 满潮 | 'L' 干潮 }
function extrema(day) {
  var list = [];
  (day.high || []).forEach(function (t) {
    list.push({ min: timeToMin(t.time), height: +t.height, type: 'H' });
  });
  (day.low || []).forEach(function (t) {
    list.push({ min: timeToMin(t.time), height: +t.height, type: 'L' });
  });
  list.sort(function (a, b) { return a.min - b.min; });
  return list;
}

// 曲线锚点：0:00 -> 各拐点 -> 24:00。缺 start/end 时用相邻两拐点中值估算。
function buildPoints(day) {
  var ex = extrema(day);
  if (!ex.length) return [];
  var startH = day.startHeight != null ? +day.startHeight
    : (ex.length > 1 ? (ex[0].height + ex[1].height) / 2 : ex[0].height);
  var endH = day.endHeight != null ? +day.endHeight
    : (ex.length > 1 ? (ex[ex.length - 2].height + ex[ex.length - 1].height) / 2
      : ex[ex.length - 1].height);
  var pts = [{ min: 0, height: startH }];
  ex.forEach(function (e) { pts.push({ min: e.min, height: e.height }); });
  pts.push({ min: 1440, height: endH });
  return pts;
}

// 余弦插值：两拐点之间潮高按余弦过渡（半日潮的标准近似；
// 12-03 实测：7:00 满潮 2.3 -> 15:00 干潮 1.2，14:30 算得 1.21 米，
// 截图同一时刻标 1.2 米，吻合）。
function cosineAt(pts, min) {
  if (min <= pts[0].min) return pts[0].height;
  for (var i = 1; i < pts.length; i++) {
    if (min <= pts[i].min) {
      var a = pts[i - 1], b = pts[i];
      var span = b.min - a.min;
      if (span <= 0) return b.height;
      var f = (1 - Math.cos(Math.PI * (min - a.min) / span)) / 2;
      return a.height + (b.height - a.height) * f;
    }
  }
  return pts[pts.length - 1].height;
}

function hourlyAt(hourly, min) {
  if (!hourly || !hourly.length) return null;
  var pts = hourly.slice().sort(function (a, b) { return a.min - b.min; });
  if (min <= pts[0].min) return pts[0].height;
  for (var i = 1; i < pts.length; i++) {
    if (min <= pts[i].min) {
      var a = pts[i - 1], b = pts[i];
      var span = b.min - a.min;
      if (span <= 0) return b.height;
      return a.height + (b.height - a.height) * (min - a.min) / span;
    }
  }
  return pts[pts.length - 1].height;
}

// 任意时刻潮高：有逐小时实测就用它，否则余弦拟合。
function heightAt(day, min) {
  if (day.hourly && day.hourly.length) {
    var h = hourlyAt(day.hourly, min);
    if (h != null) return h;
  }
  return cosineAt(buildPoints(day), min);
}

// 每 10 分钟一个点（截图标题“潮汐刻度：10分钟”），附相对流速 0~1。
function curveSeries(day, stepMin) {
  stepMin = stepMin || 10;
  var pts = buildPoints(day);
  var raw = [];
  var maxSlope = 0;
  for (var m = 0; m <= 1440; m += stepMin) {
    var h = heightAt(day, m);
    var h2 = heightAt(day, Math.min(1440, m + stepMin));
    var slope = Math.abs(h2 - h) / stepMin; // 米/分钟
    raw.push({ min: m, height: h, slope: slope });
    if (slope > maxSlope) maxSlope = slope;
  }
  return raw.map(function (p) {
    return { min: p.min, height: p.height, flow: maxSlope > 0 ? p.slope / maxSlope : 0 };
  });
}

// 涨潮-退潮分段表（截图底部“涨潮-退潮时间”）：每段起止、方向、潮高变化。
function tideSegments(day) {
  var pts = buildPoints(day);
  var segs = [];
  for (var i = 1; i < pts.length; i++) {
    var a = pts[i - 1], b = pts[i];
    var diff = Math.abs(b.height - a.height);
    segs.push({
      from: minToTime(a.min), to: minToTime(b.min === 1440 ? 1439 : b.min),
      toLabel: b.min === 1440 ? '23:59' : minToTime(b.min),
      dir: b.height > a.height ? '涨潮' : '退潮',
      fromH: +a.height.toFixed(1), toH: +b.height.toFixed(1),
      diff: +diff.toFixed(1)
    });
  }
  return segs;
}

// 当前潮况：时刻、涨/落、潮高、相对流速（0~1，当天最大涨落速度为 1）。
function nowInfo(day, nowMin) {
  var h = heightAt(day, nowMin);
  var hBefore = heightAt(day, Math.max(0, nowMin - 30));
  var hAfter = heightAt(day, Math.min(1440, nowMin + 30));
  var dh = hAfter - hBefore;
  var dir = Math.abs(dh) < 0.01 ? '平潮' : (dh > 0 ? '涨潮' : '退潮');
  var maxDh = 0;
  for (var m = 0; m < 1440; m += 30) {
    var d = Math.abs(heightAt(day, Math.min(1440, m + 20)) - heightAt(day, m));
    if (d > maxDh) maxDh = d;
  }
  return {
    time: minToTime(nowMin), height: +h.toFixed(1), dir: dir,
    rising: dh > 0, flow: maxDh > 0 ? +(Math.abs(dh) / maxDh).toFixed(2) : 0
  };
}

// 钓鱼模式窗口：满潮前后 1 小时鱼口好；干潮后 1.5 小时赶海宜。
function bestWindows(day) {
  var wins = [];
  extrema(day).forEach(function (e) {
    if (e.type === 'H') {
      wins.push({ from: Math.max(0, e.min - 60), to: Math.min(1440, e.min + 60),
        label: '满潮 ' + minToTime(e.min) + ' 前后 1 小时 · 鱼口好' });
    } else {
      wins.push({ from: e.min, to: Math.min(1440, e.min + 90),
        label: '干潮 ' + minToTime(e.min) + ' 后 1.5 小时 · 赶海宜' });
    }
  });
  wins.sort(function (a, b) { return a.from - b.from; });
  return wins.map(function (w) {
    return { from: w.from, to: w.to, label: w.label,
      range: minToTime(w.from) + '–' + minToTime(w.to) };
  });
}

// 和风 /v7/ocean/tide 原样透传结果 -> 当天数据模型。
// tideTable: [{ fxTime:'2026-12-03T07:00+08:00', height:'2.3', type:'H'|'L' }]
// tideHourly: [{ fxTime, height }]（逐小时潮高，有它时曲线用它）
// 注意：和风不给农历、潮汛类型和流速，这些字段留空，页面隐藏对应行。
function adaptQWeatherTide(resp, fullDate) {
  if (!resp || resp.code !== '200') return null;
  var day = {
    date: '', fullDate: fullDate || '', weekday: '', lunar: '', tideType: '',
    high: [], low: [], hourly: [], startHeight: null, endHeight: null, weather: null
  };
  (resp.tideTable || []).forEach(function (t) {
    var hm = String(t.fxTime || '').slice(11, 16);
    var item = { time: hm, height: parseFloat(t.height) };
    if (t.type === 'H') day.high.push(item);
    else if (t.type === 'L') day.low.push(item);
  });
  (resp.tideHourly || []).forEach(function (t) {
    var hm = String(t.fxTime || '').slice(11, 16);
    day.hourly.push({ min: timeToMin(hm), height: parseFloat(t.height) });
  });
  if (!day.high.length && !day.low.length) return null;
  if (day.hourly.length) {
    day.startHeight = day.hourly[0].height;
    day.endHeight = day.hourly[day.hourly.length - 1].height;
  }
  return day;
}

module.exports = {
  timeToMin: timeToMin,
  minToTime: minToTime,
  dateToCompact: dateToCompact,
  todayFullDate: todayFullDate,
  extrema: extrema,
  buildPoints: buildPoints,
  heightAt: heightAt,
  curveSeries: curveSeries,
  tideSegments: tideSegments,
  nowInfo: nowInfo,
  bestWindows: bestWindows,
  adaptQWeatherTide: adaptQWeatherTide
};
