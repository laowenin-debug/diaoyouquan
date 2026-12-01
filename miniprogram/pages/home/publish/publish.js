const mock = require('../../../utils/mock.js');
const api = require('../../../utils/api.js');

Page({
  data: {
    types: ['动态', '鱼情', '钓位'],
    typeIndex: 0,
    text: '',
    spotNames: [],
    spotIndex: 0,
    fishes: ['鲫鱼', '鲤鱼', '草鱼', '鲈鱼', '黑鱼', '其他'],
    fishIndex: 0,
    weight: '',
    waterTypes: ['河流', '水库', '湖泊', '野塘'],
    waterIndex: 1,
    visibilities: ['公开', '好友可见', '仅自己可见'],
    visValues: ['public', 'friends', 'private'],
    visIndex: 0,
    images: []
  },

  onLoad(options) {
    const app = getApp();
    const spots = (app.globalData.wildSpots && app.globalData.wildSpots.length) ? app.globalData.wildSpots : mock.wildSpots;
    const venues = (app.globalData.venues && app.globalData.venues.length) ? app.globalData.venues : mock.venues;
    const spotNames = spots.map(function (s) { return s.name; }).concat(venues.map(function (v) { return v.name; }));
    let typeIndex = 0;
    if (options.type === 'spot') typeIndex = 2;
    if (options.type === 'report') typeIndex = 1;
    this.setData({ spotNames: spotNames, typeIndex: typeIndex });
  },

  onTypeChange(e) {
    this.setData({ typeIndex: Number(e.detail.value) });
  },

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

  onWaterChange(e) {
    this.setData({ waterIndex: Number(e.detail.value) });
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

  onSubmit() {
    const text = this.data.text.trim();
    if (!text) {
      wx.showToast({ title: '请先写点内容', icon: 'none' });
      return;
    }
    const app = getApp();
    const vis = this.data.visValues[this.data.visIndex];
    const images = this.data.images.length
      ? this.data.images.map(function (f) { return { type: 'file', value: f }; })
      : [{ type: 'emoji', value: '🎣' }];
    const self = this;
    // 接线：先调后端建动态（成功则用服务端返回的 id；失败仍本地发布，不挡用户）。
    // 发钓位时再调后端建野钓位；两处都失败也不影响本地发布。
    var finish = function (serverPost, serverSpot) {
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
        venue: self.data.spotNames[self.data.spotIndex] || '',
        fish: self.data.fishes[self.data.fishIndex],
        weight: self.data.weight ? self.data.weight + '斤' : '',
        likes: 0,
        liked: false,
        comments: []
      };
      app.globalData.myPosts.unshift(post);
      app.globalData.posts.unshift(post);
      if (self.data.typeIndex === 2) {
        const city = (app.globalData.userInfo && app.globalData.userInfo.city) || '厦门';
        const spot = {
          id: (serverSpot && serverSpot.id) || ('w' + Date.now()),
          userId: 'u1',
          name: text.slice(0, 8) || '新钓位',
          waterType: self.data.waterTypes[self.data.waterIndex],
          city: city,
          area: city + '附近',
          visibility: vis,
          // 公开只显示大致区域；好友可见/仅自己可见时，授权查看者可见精确位置
          exactVisible: vis !== 'public',
          isBanned: false,
          isPrivate: false,
          likes: 0,
          visits: 0,
          reports: []
        };
        app.globalData.wildSpots.unshift(spot);
      }
      app.saveData();
      wx.showToast({ title: serverPost ? '发布成功，已同步到服务器' : '发布成功（仅本地，未同步）', icon: 'success' });
      setTimeout(function () {
        wx.switchTab({ url: '/pages/home/index/index' });
      }, 800);
    };
    if (!api.USE_API) { finish(null, null); return; }
    api.createPost({
      text: text,
      venue: this.data.spotNames[this.data.spotIndex] || '',
      fish: this.data.fishes[this.data.fishIndex],
      weight: this.data.weight ? this.data.weight + '斤' : '',
      visibility: vis
    }).then(function (serverPost) {
      if (self.data.typeIndex !== 2) { finish(serverPost, null); return; }
      const city = (app.globalData.userInfo && app.globalData.userInfo.city) || '厦门';
      api.createWildSpot({
        name: text.slice(0, 8) || '新钓位',
        waterType: self.data.waterTypes[self.data.waterIndex],
        city: city,
        area: city + '附近',
        visibility: vis,
        exactVisible: vis !== 'public'
      }).then(function (serverSpot) {
        finish(serverPost, serverSpot);
      }, function (err) {
        console.warn('[api] createWildSpot 失败，钓位仅本地保存', err);
        finish(serverPost, null);
      });
    }, function (err) {
      console.warn('[api] createPost 失败，动态仅本地保存', err);
      finish(null, null);
    });
  }
});
