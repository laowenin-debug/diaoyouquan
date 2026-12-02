const mock = require('../../../utils/mock.js');
const util = require('../../../utils/util.js');

// 地图默认中心：厦门（用户默认城市）；定位成功后移到用户位置。
const DEFAULT_LAT = 24.55;
const DEFAULT_LNG = 118.09;

// mock 坐标兜底：接口返回的钓场/野钓点没有坐标时，用 mock 里同 id 的坐标补。
function mockCoord(list, id) {
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === id) return list[i];
  }
  return null;
}

function coordOf(item, mockList) {
  var lat = (item.latitude != null ? item.latitude : item.lat);
  var lng = (item.longitude != null ? item.longitude : item.lng);
  if (lat == null || lng == null) {
    var m = mockCoord(mockList, item.id);
    if (m) {
      if (lat == null) lat = (m.latitude != null ? m.latitude : m.lat);
      if (lng == null) lng = (m.longitude != null ? m.longitude : m.lng);
    }
  }
  return { latitude: lat, longitude: lng };
}

function getSpots() {
  const app = getApp();
  const g = app.globalData;
  return (g.wildSpots && g.wildSpots.length) ? g.wildSpots : mock.wildSpots;
}

function getVenues() {
  const app = getApp();
  const g = app.globalData;
  return (g.venues && g.venues.length) ? g.venues : mock.venues;
}

function getFriendIds() {
  const app = getApp();
  const g = app.globalData;
  const friends = (g.friends && g.friends.length) ? g.friends : mock.friends;
  return friends.map(function (f) { return f.id; });
}

Page({
  data: {
    waterTypes: ['全部', '河流', '水库', '湖泊', '野塘'],
    waterType: '全部',
    cities: ['全部', '厦门', '深圳', '青岛', '杭州', '武汉'],
    city: '全部',
    all: [],
    list: [],
    // 地图
    latitude: DEFAULT_LAT,
    longitude: DEFAULT_LNG,
    scale: 11,
    markers: []
  },

  // markerId（数字）-> { kind: 'wild' | 'venue', id }，点标记进详情页用
  markerTargets: [],
  mapCtx: null,

  onLoad() {
    this.loadData();
    // 进页先试一次定位（静默失败，不弹提示；用户也可点“回到我的位置”）
    this.tryLocate(false);
  },

  onReady() {
    this.mapCtx = wx.createMapContext('spotsMap', this);
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    this.setData({ all: getSpots() }, function () {
      this.applyFilter();
    }.bind(this));
  },

  applyFilter() {
    const waterType = this.data.waterType;
    const city = this.data.city;
    const friendIds = getFriendIds();
    const list = this.data.all.filter(function (s) {
      const waterOk = waterType === '全部' || s.waterType === waterType;
      const cityOk = city === '全部' || s.city === city;
      // 可见范围：私密钓位仅主人可见，好友可见仅主人和好友可见，公开人人可见
      const visOk = util.canView(s, 'u1', friendIds);
      return waterOk && cityOk && visOk;
    });
    this.setData({ list: list }, function () {
      this.buildMarkers();
    }.bind(this));
  },

  // 地图标记：野钓点（当前筛选结果）+ 钓场（同城市筛选）；无坐标的用 mock 同 id 坐标兜底
  buildMarkers() {
    const city = this.data.city;
    const markers = [];
    const targets = [];
    var self = this;

    this.data.list.forEach(function (s) {
      const c = coordOf(s, mock.wildSpots);
      if (c.latitude == null || c.longitude == null) return;
      var title = '🎣 ' + s.name;
      var callout = s.name + ' · ' + s.waterType + ' · ' + s.city;
      var display = 'BYCLICK';
      if (s.isBanned) {
        title = '🚫 ' + s.name;
        callout = '禁钓区，请勿前往';
        display = 'ALWAYS';
      } else if (s.isPrivate) {
        title = '🔒 ' + s.name;
        callout = '私人水域，需经主人同意';
        display = 'ALWAYS';
      }
      targets.push({ kind: 'wild', id: s.id });
      markers.push({
        id: targets.length,
        latitude: c.latitude,
        longitude: c.longitude,
        title: title,
        callout: {
          content: callout,
          color: s.isBanned ? '#E64340' : '#1F2A2A',
          fontSize: 13,
          bgColor: '#FFFFFF',
          padding: 8,
          display: display,
          textAlign: 'center'
        }
      });
    });

    getVenues().forEach(function (v) {
      if (city !== '全部' && v.city !== city) return;
      const c = coordOf(v, mock.venues);
      if (c.latitude == null || c.longitude == null) return;
      targets.push({ kind: 'venue', id: v.id });
      markers.push({
        id: targets.length,
        latitude: c.latitude,
        longitude: c.longitude,
        title: '🏞️ ' + v.name,
        callout: {
          content: v.name + ' · 钓场 · ¥' + v.price + '/天',
          color: '#0F5F5C',
          fontSize: 13,
          bgColor: '#FFFFFF',
          padding: 8,
          display: 'BYCLICK',
          textAlign: 'center'
        }
      });
    });

    this.markerTargets = targets;
    this.setData({ markers: markers });
  },

  onMarkerTap(e) {
    const t = this.markerTargets[(e.markerId || 0) - 1];
    if (!t) return;
    if (t.kind === 'venue') {
      wx.navigateTo({ url: '/pages/venue/detail/detail?id=' + t.id });
    } else {
      wx.navigateTo({ url: '/pages/home/spot-detail/spot-detail?id=' + t.id });
    }
  },

  // 定位：gcj02；成功后地图移到用户位置，失败静默（按钮入口会弹提示）
  tryLocate(showToast) {
    var self = this;
    wx.getLocation({
      type: 'gcj02',
      success: function (res) {
        self.setData({ latitude: res.latitude, longitude: res.longitude });
        if (self.mapCtx) self.mapCtx.moveToLocation();
        if (showToast) wx.showToast({ title: '已定位到当前位置', icon: 'success' });
      },
      fail: function (err) {
        if (!showToast) return;
        if (err && /deny|auth/i.test(err.errMsg || '')) {
          wx.showModal({
            title: '需要定位权限',
            content: '请在设置中开启位置权限，才能显示附近钓点和定位天气。',
            confirmText: '去设置',
            success: function (r) {
              if (r.confirm) wx.openSetting({});
            }
          });
        } else {
          wx.showToast({ title: '定位失败，请稍后重试', icon: 'none' });
        }
      }
    });
  },

  // “回到我的位置”按钮
  onLocateTap() {
    if (!this.mapCtx) this.mapCtx = wx.createMapContext('spotsMap', this);
    this.tryLocate(true);
  },

  onWaterTap(e) {
    this.setData({ waterType: e.currentTarget.dataset.type }, function () {
      this.applyFilter();
    }.bind(this));
  },

  onCityTap(e) {
    this.setData({ city: e.currentTarget.dataset.city }, function () {
      this.applyFilter();
    }.bind(this));
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/home/spot-detail/spot-detail?id=' + e.currentTarget.dataset.id });
  },

  goPublish() {
    wx.navigateTo({ url: '/pages/home/publish/publish?type=spot' });
  }
});
