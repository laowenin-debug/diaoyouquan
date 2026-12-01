// 塘主（商户）入驻申请：钓场老板提交入驻申请，平台审核通过后获得商户工作台权限
// 申请先提交到后端 POST /merchants/applications（失败时回落本地存储）；
// “我的申请”从后端 GET /merchants/applications/me 拉取，本地未同步的申请一并显示。
// 平台管理页读取同一份后端数据做审核（GET /platform/merchant-applications）。

const api = require('../../../utils/api.js');

const DEFAULT_APPS = [
  { name: '星河湾夜钓场', applicant: '王老板', phone: '13112345678', date: '2026-11-28', status: '待审核' },
  { name: '望月湖垂钓基地', applicant: '陈老板', phone: '13212345678', date: '2026-11-27', status: '待审核' }
];

function todayStr() {
  var d = new Date();
  var m = d.getMonth() + 1;
  var day = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
}

function loadApps() {
  try {
    var saved = wx.getStorageSync('diaoyouquan_applications');
    if (saved && saved.length) { return saved; }
  } catch (e) {}
  return DEFAULT_APPS.slice();
}

Page({
  data: {
    name: '',
    types: ['黑坑', '休闲塘', '水库', '竞技塘'],
    typeIndex: 0,
    cities: ['厦门', '深圳', '青岛', '杭州', '武汉'],
    cityIndex: 0,
    address: '',
    contact: '',
    phone: '',
    spotCount: '',
    intro: '',
    proofUploaded: false,
    myApps: []
  },

  onLoad() {
    this.loadMyApps();
  },

  onShow() {
    this.loadMyApps();
  },

  loadMyApps() {
    var self = this;
    var localMine = loadApps().filter(function (a) { return a.mine; });
    if (!api.USE_API) {
      this.setData({ myApps: localMine });
      return;
    }
    // 服务端是权威状态（审核通过后这里才会变“已通过”，本地改的状态会被覆盖掉）；
    // 拉取失败则只显示本地，不报错打扰用户。
    api.listMyApplications().then(function (serverMine) {
      var merged = (serverMine || []).slice();
      localMine.forEach(function (a) {
        var dup = merged.some(function (s) {
          return (a.serverId && s.serverId === a.serverId) ||
            (s.name === a.name && s.phone === a.phone);
        });
        if (!dup) { merged.push(a); }
      });
      self.setData({ myApps: merged });
    }, function (err) {
      console.warn('[api] 我的申请拉取失败，仅显示本地', err);
      self.setData({ myApps: localMine });
    });
  },

  onNameInput(e) {
    this.setData({ name: e.detail.value });
  },

  onTypeChange(e) {
    this.setData({ typeIndex: Number(e.detail.value) });
  },

  onCityChange(e) {
    this.setData({ cityIndex: Number(e.detail.value) });
  },

  onAddressInput(e) {
    this.setData({ address: e.detail.value });
  },

  onContactInput(e) {
    this.setData({ contact: e.detail.value });
  },

  onPhoneInput(e) {
    this.setData({ phone: e.detail.value });
  },

  onSpotCountInput(e) {
    this.setData({ spotCount: e.detail.value });
  },

  onIntroInput(e) {
    this.setData({ intro: e.detail.value });
  },

  onChooseProof() {
    var self = this;
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: function () {
        self.setData({ proofUploaded: true });
        wx.showToast({ title: '证明已上传（演示）', icon: 'none' });
      },
      fail: function () {
        wx.showToast({ title: '未选择证明图片', icon: 'none' });
      }
    });
  },

  onSubmit() {
    var name = this.data.name.trim();
    var contact = this.data.contact.trim();
    var phone = this.data.phone.trim();
    var address = this.data.address.trim();
    if (!name) {
      wx.showToast({ title: '请填写钓场名称', icon: 'none' });
      return;
    }
    if (!contact) {
      wx.showToast({ title: '请填写负责人姓名', icon: 'none' });
      return;
    }
    if (!phone) {
      wx.showToast({ title: '请填写负责人电话', icon: 'none' });
      return;
    }
    if (phone.length < 11) {
      wx.showToast({ title: '请输入正确的负责人电话', icon: 'none' });
      return;
    }
    if (!address) {
      wx.showToast({ title: '请填写钓场地址', icon: 'none' });
      return;
    }
    var record = {
      name: name,
      type: this.data.types[this.data.typeIndex],
      city: this.data.cities[this.data.cityIndex],
      address: address,
      applicant: contact,
      phone: phone,
      spotCount: this.data.spotCount ? Number(this.data.spotCount) : '',
      intro: this.data.intro.trim(),
      proofUploaded: this.data.proofUploaded,
      date: todayStr(),
      status: '待审核',
      mine: true
    };
    var self = this;
    var saveLocal = function (rec) {
      var apps = loadApps();
      apps.unshift(rec);
      try {
        wx.setStorageSync('diaoyouquan_applications', apps);
      } catch (e) {}
      self.loadMyApps();
    };
    if (!api.USE_API) {
      saveLocal(record);
      wx.showToast({ title: '申请已提交，等待平台审核', icon: 'none' });
      return;
    }
    api.submitMerchantApplication(record).then(function (serverApp) {
      // 服务端已收：把服务端 id 存进本地记录，去重和刷新状态都靠它；本地也留一份，断网时仍能看到。
      record.serverId = serverApp.serverId || serverApp.id;
      record.status = serverApp.status || '待审核';
      record.date = serverApp.date || record.date;
      saveLocal(record);
      wx.showToast({ title: '申请已提交到服务器，等待平台审核', icon: 'none' });
    }, function (err) {
      console.warn('[api] 提交申请失败，仅本地保存', err);
      saveLocal(record);
      wx.showToast({ title: '申请已保存到本地（未同步到服务器）', icon: 'none' });
    });
  },

  goDashboard() {
    wx.navigateTo({ url: '/pages/merchant/dashboard/dashboard' });
  },

  goBack() {
    wx.navigateBack();
  }
});
