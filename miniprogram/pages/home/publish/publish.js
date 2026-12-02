// 钓友圈 v2.3 发布页：三分流——发动态 / 发布新钓位 / 发布新钓场。
// 先选类型，再进对应表单；三路提交互不干扰。
// - 发动态：可关联已有钓点，不强制选（第一项“不关联钓点”）；保留可见度、
//   文字、最多 3 张本地图。真图上传是 B 组负责的 api.uploadImages，
//   publish_api.submitPost 里只在它存在时调用，不存在时只提交文字。
// - 发布新钓位：进页即 wx.getLocation（gcj02）取当前定位，经纬度显示在页面
//   上请用户确认；不选已有钓场。提交调后端 POST /wild-spots/ 创建野钓点，
//   成功后该钓位进 globalData.wildSpots，钓点页列表和地图（spots.js 的
//   getSpots / buildMarkers）直接读它，无需改钓点页。
//   定位说明：开发者工具里是模拟位置，真机才是真 GPS；代码不做假定位。
// - 发布新钓场：填表提交走平台审核，通过后才进钓场列表；提交人不因此变成
//   塘主（成为塘主仍走“申请成为塘主”流程）。
const mock = require('../../../utils/mock.js');
const api = require('../../../utils/api.js');
const publishApi = require('../../../utils/publish_api.js');

Page({
  data: {
    modes: ['发动态', '发布新钓位', '发布新钓场'],
    modeIndex: 0,
    // --- 发动态 ---
    text: '',
    spotNames: ['不关联钓点'],
    spotIndex: 0,
    fishes: ['鲫鱼', '鲤鱼', '草鱼', '鲈鱼', '黑鱼', '其他'],
    fishIndex: 0,
    weight: '',
    visibilities: ['公开', '好友可见', '仅自己可见'],
    visValues: ['public', 'friends', 'private'],
    visIndex: 0,
    images: [],
    // --- 发布新钓位 ---
    spotName: '',
    waterTypes: ['河流', '水库', '湖泊', '野塘'],
    waterIndex: 1,
    spotCity: '厦门',
    spotArea: '',
    spotFishes: ['暂不填写', '鲫鱼', '鲤鱼', '草鱼', '鲈鱼', '黑鱼', '其他'],
    spotFishIndex: 0,
    spotWeight: '',
    latitude: null,
    longitude: null,
    locating: false,
    locFailed: false,
    locError: '',
    // --- 发布新钓场 ---
    venueTypes: ['黑坑', '休闲塘', '水库', '竞技塘', '海钓'],
    venueTypeIndex: 1,
    venueName: '',
    venueCity: '',
    venueAddress: '',
    venuePhone: '',
    venuePrice: '',
    venueIntro: '',
    submitting: false
  },

  onLoad(options) {
    const app = getApp();
    const spots = (app.globalData.wildSpots && app.globalData.wildSpots.length) ? app.globalData.wildSpots : mock.wildSpots;
    const venues = (app.globalData.venues && app.globalData.venues.length) ? app.globalData.venues : mock.venues;
    // 发动态关联钓点是可选的：第一项“不关联钓点”，不再强制选钓点/钓场。
    const spotNames = ['不关联钓点'].concat(
      spots.map(function (s) { return s.name; }),
      venues.map(function (v) { return v.name; })
    );
    const city = (app.globalData.userInfo && app.globalData.userInfo.city) || '厦门';
    let modeIndex = 0;
    if (options.type === 'spot') modeIndex = 1;
    if (options.type === 'venue') modeIndex = 2;
    this.setData({ spotNames: spotNames, spotCity: city, modeIndex: modeIndex });
    if (modeIndex === 1) this.locate();
  },

  // ---------- 类型切换 ----------
  onModeTap(e) {
    const modeIndex = Number(e.currentTarget.dataset.index);
    this.setData({ modeIndex: modeIndex });
    if (modeIndex === 1 && this.data.latitude == null && !this.data.locating) {
      this.locate();
    }
  },

  // ---------- 定位（仅发布新钓位用） ----------
  locate() {
    if (this.data.locating) return;
    const self = this;
    this.setData({ locating: true, locFailed: false, locError: '' });
    wx.getLocation({
      type: 'gcj02',
      success: function (res) {
        self.setData({
          latitude: res.latitude,
          longitude: res.longitude,
          locating: false,
          locFailed: false
        });
      },
      fail: function (err) {
        const msg = (err && err.errMsg) || '定位失败';
        self.setData({ locating: false, locFailed: true, locError: msg });
        if (/deny|auth/i.test(msg)) {
          wx.showModal({
            title: '需要定位权限',
            content: '发布新钓位需要当前位置来标定钓位，请在设置中开启位置权限。',
            confirmText: '去设置',
            success: function (r) {
              if (r.confirm) wx.openSetting({});
            }
          });
        } else {
          wx.showToast({ title: '定位失败，请点重新定位', icon: 'none' });
        }
      }
    });
  },

  onLocateTap() {
    this.locate();
  },

  // ---------- 发动态：输入 ----------
  onTextInput(e) {
    this.setData({ text: e.detail.value });
  },

  onSpotChange(e) {
    this.setData({ spotIndex: Number(e.detail.value) });
  },

  onFishChange(e) {
    this.setData({ fishIndex: Number(e.detail.value) });
  },

  onWeightInput(e) {
    this.setData({ weight: e.detail.value });
  },

  onVisChange(e) {
    this.setData({ visIndex: Number(e.detail.value) });
  },

  onChooseImage() {
    const self = this;
    const left = 3 - this.data.images.length;
    if (left <= 0) {
      wx.showToast({ title: '最多上传3张图片', icon: 'none' });
      return;
    }
    wx.chooseImage({
      count: left,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: function (res) {
        self.setData({ images: self.data.images.concat(res.tempFilePaths) });
      }
    });
  },

  onRemoveImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.images.slice();
    images.splice(index, 1);
    this.setData({ images: images });
  },

  // ---------- 发布新钓位：输入 ----------
  onSpotNameInput(e) {
    this.setData({ spotName: e.detail.value });
  },

  onWaterChange(e) {
    this.setData({ waterIndex: Number(e.detail.value) });
  },

  onSpotCityInput(e) {
    this.setData({ spotCity: e.detail.value });
  },

  onSpotAreaInput(e) {
    this.setData({ spotArea: e.detail.value });
  },

  onSpotFishChange(e) {
    this.setData({ spotFishIndex: Number(e.detail.value) });
  },

  onSpotWeightInput(e) {
    this.setData({ spotWeight: e.detail.value });
  },

  // ---------- 发布新钓场：输入 ----------
  onVenueTypeChange(e) {
    this.setData({ venueTypeIndex: Number(e.detail.value) });
  },

  onVenueNameInput(e) {
    this.setData({ venueName: e.detail.value });
  },

  onVenueCityInput(e) {
    this.setData({ venueCity: e.detail.value });
  },

  onVenueAddressInput(e) {
    this.setData({ venueAddress: e.detail.value });
  },

  onVenuePhoneInput(e) {
    this.setData({ venuePhone: e.detail.value });
  },

  onVenuePriceInput(e) {
    this.setData({ venuePrice: e.detail.value });
  },

  onVenueIntroInput(e) {
    this.setData({ venueIntro: e.detail.value });
  },

  // ---------- 提交入口：按类型分流 ----------
  onSubmit() {
    if (this.data.modeIndex === 1) {
      this.onSubmitSpot();
    } else if (this.data.modeIndex === 2) {
      this.onSubmitVenue();
    } else {
      this.onSubmitPost();
    }
  },

  // ---------- 1. 发动态 ----------
  onSubmitPost() {
    const text = this.data.text.trim();
    if (!text) {
      wx.showToast({ title: '请先写点内容', icon: 'none' });
      return;
    }
    if (this.data.submitting) return;
    this.setData({ submitting: true });
    const app = getApp();
    const vis = this.data.visValues[this.data.visIndex];
    const images = this.data.images.length
      ? this.data.images.map(function (f) { return { type: 'file', value: f }; })
      : [{ type: 'emoji', value: '🎣' }];
    // 关联钓点可选：spotIndex 为 0（不关联钓点）时 venue 传空。
    const venue = this.data.spotIndex > 0 ? this.data.spotNames[this.data.spotIndex] : '';
    const self = this;
    var finish = function (serverPost) {
      const post = {
        id: (serverPost && serverPost.id) || ('p' + Date.now()),
        userId: 'u1',
        name: '钓友老陈',
        avatarColor: '#0F5F5C',
        emoji: '🎣',
        time: '刚刚',
        status: 'approved',
        visibility: vis,
        text: text,
        images: images,
        venue: venue,
        fish: self.data.fishes[self.data.fishIndex],
        weight: self.data.weight ? self.data.weight + '斤' : '',
        likes: 0,
        liked: false,
        comments: []
      };
      app.globalData.myPosts.unshift(post);
      app.globalData.posts.unshift(post);
      app.saveData();
      self.setData({ submitting: false });
      wx.showToast({ title: serverPost ? '发布成功，已同步到服务器' : '发布成功（仅本地，未同步）', icon: 'success' });
      setTimeout(function () {
        wx.switchTab({ url: '/pages/home/index/index' });
      }, 800);
    };
    if (!api.USE_API) { finish(null); return; }
    publishApi.submitPost({
      text: text,
      venue: venue,
      fish: this.data.fishes[this.data.fishIndex],
      weight: this.data.weight ? this.data.weight + '斤' : '',
      visibility: vis,
      images: this.data.images.slice()
    }).then(function (serverPost) {
      finish(serverPost);
    }, function (err) {
      console.warn('[api] submitPost 失败，动态仅本地保存', err);
      finish(null);
    });
  },

  // ---------- 2. 发布新钓位 ----------
  onSubmitSpot() {
    const name = this.data.spotName.trim();
    if (!name) {
      wx.showToast({ title: '请填写钓位名称', icon: 'none' });
      return;
    }
    if (this.data.latitude == null || this.data.longitude == null) {
      wx.showToast({ title: '还没定位成功，请点重新定位', icon: 'none' });
      return;
    }
    if (this.data.submitting) return;
    this.setData({ submitting: true });
    const app = getApp();
    const vis = this.data.visValues[this.data.visIndex];
    const city = this.data.spotCity.trim() || '厦门';
    // 简介/大致区域：WildSpot 表没有 intro 列，简介存在 area（大致区域）里，
    // 钓位详情页正是把 area 当介绍展示；不填则默认“城市附近”。
    const area = this.data.spotArea.trim() || (city + '附近');
    const fish = this.data.spotFishIndex > 0
      ? this.data.spotFishes[this.data.spotFishIndex] : '';
    const weight = this.data.spotWeight.trim();
    const self = this;
    var finish = function (serverSpot) {
      const spot = {
        id: (serverSpot && serverSpot.id) || ('w' + Date.now()),
        userId: 'u1',
        name: name,
        waterType: self.data.waterTypes[self.data.waterIndex],
        city: city,
        area: area,
        visibility: vis,
        // 公开只显示大致区域；好友可见/仅自己可见时，授权查看者可见精确位置
        exactVisible: vis !== 'public',
        exactLocation: null,
        latitude: self.data.latitude,
        longitude: self.data.longitude,
        isBanned: false,
        isPrivate: false,
        likes: 0,
        visits: 0,
        reports: []
      };
      if (serverSpot && serverSpot.id) {
        // 鱼种和重量都填了，才给新钓位补一条鱼情报告；失败不影响钓位已发布。
        if (fish && weight) {
          publishApi.createFishReport(serverSpot.id, {
            fish: fish,
            weight: weight + '斤'
          }).then(function (report) {
            spot.reports = [{
              id: report.id,
              user: '钓友老陈',
              date: report.date,
              fish: report.fish,
              weight: report.weight
            }];
            app.saveData();
          }, function (err) {
            console.warn('[api] 鱼情报告提交失败，钓位已发布', err);
          });
        }
      }
      app.globalData.wildSpots.unshift(spot);
      app.saveData();
      self.setData({ submitting: false });
      wx.showToast({ title: serverSpot ? '钓位发布成功，已同步到服务器' : '钓位发布成功（仅本地，未同步）', icon: 'success' });
      setTimeout(function () {
        // 去钓点页：新钓位已在列表和地图数据里，直接能看到。
        wx.switchTab({ url: '/pages/home/spots/spots' });
      }, 800);
    };
    if (!api.USE_API) { finish(null); return; }
    publishApi.createWildSpot({
      name: name,
      waterType: this.data.waterTypes[this.data.waterIndex],
      city: city,
      area: area,
      latitude: this.data.latitude,
      longitude: this.data.longitude,
      visibility: vis,
      exactVisible: vis !== 'public'
    }).then(function (serverSpot) {
      finish(serverSpot);
    }, function (err) {
      console.warn('[api] createWildSpot 失败，钓位仅本地保存', err);
      finish(null);
    });
  },

  // ---------- 3. 发布新钓场（提交审核，不建塘主） ----------
  onSubmitVenue() {
    const name = this.data.venueName.trim();
    const city = this.data.venueCity.trim();
    const address = this.data.venueAddress.trim();
    const phone = this.data.venuePhone.trim();
    if (!name) {
      wx.showToast({ title: '请填写钓场名称', icon: 'none' });
      return;
    }
    if (!city) {
      wx.showToast({ title: '请填写所在城市', icon: 'none' });
      return;
    }
    if (!address) {
      wx.showToast({ title: '请填写钓场地址', icon: 'none' });
      return;
    }
    if (!phone) {
      wx.showToast({ title: '请填写联系电话', icon: 'none' });
      return;
    }
    const priceText = this.data.venuePrice.trim();
    if (priceText !== '' && isNaN(Number(priceText))) {
      wx.showToast({ title: '收费价格请填写数字', icon: 'none' });
      return;
    }
    if (this.data.submitting) return;
    this.setData({ submitting: true });
    const self = this;
    if (!api.USE_API) {
      this.setData({ submitting: false });
      wx.showToast({ title: '当前为演示模式，无法提交', icon: 'none' });
      return;
    }
    publishApi.submitVenueApplication({
      name: name,
      type: this.data.venueTypes[this.data.venueTypeIndex],
      city: city,
      address: address,
      phone: phone,
      price: priceText,
      intro: this.data.venueIntro.trim()
    }).then(function () {
      self.setData({ submitting: false });
      wx.showToast({ title: '已提交，等待平台审核', icon: 'success' });
      setTimeout(function () {
        wx.navigateBack({
          delta: 1,
          fail: function () {
            wx.switchTab({ url: '/pages/home/index/index' });
          }
        });
      }, 800);
    }, function (err) {
      console.warn('[api] submitVenueApplication 失败', err);
      self.setData({ submitting: false });
      wx.showToast({ title: '提交失败，请重试', icon: 'none' });
    });
  }
});
