const mock = require('./utils/mock.js');
const api = require('./utils/api.js');

// 从本地缓存读回上次保存的业务数据（商户端/管理端编辑后会写入缓存）
function loadSavedData() {
  try {
    var saved = wx.getStorageSync('diaoyouquan_data');
    if (saved && Array.isArray(saved.venues) && saved.venues.length
      && Array.isArray(saved.wildSpots) && saved.wildSpots.length) {
      return saved;
    }
  } catch (e) {}
  return null;
}

App({
  globalData: {
    // 当前登录用户（本地模拟数据，无需微信登录）
    userInfo: {
      id: 'u1',
      name: '钓友老陈',
      avatarColor: '#0F5F5C',
      emoji: '🎣',
      level: 'Lv.8',
      city: '厦门',
      motto: '一日三餐，唯钓不忘'
    },
    // 角色切换演示：钓友 / 商户 / 平台管理员
    // 注意：正式上线必须由服务端做角色校验，不能只靠客户端开关
    roles: ['钓友', '商户', '平台管理员'],
    role: '钓友',
    // 管理员开关（模拟数据：钓友老陈为管理员）
    isAdmin: true,
    // 小程序内标题（默认“钓友圈”；平台设置里管理员可改，启动时从后端读）
    appName: '钓友圈',
    // 购物车：[{ id: 商品id, qty: 数量 }]
    cart: [],
    // 我发布的动态/鱼情/钓位：发布页提交后写入，首页 onShow 时拼到动态流最前面
    myPosts: [],
    // 业务数据工作副本（商户端/管理端编辑后会同步到这里并写入本地缓存）
    users: [],
    posts: [],
    venues: [],
    wildSpots: [],
    bookings: [],
    competitions: [],
    clubs: [],
    customers: [],
    stocking: [],
    ledger: [],
    staff: [],
    products: [],
    orders: [],
    tides: [],
    weather: {},
    weatherCities: [],
    friends: [],
    chatData: {}
  },

  onLaunch() {
    var saved = loadSavedData() || {};
    var g = this.globalData;
    g.users = saved.users || mock.users;
    g.posts = saved.posts || mock.posts;
    g.venues = saved.venues || mock.venues;
    g.wildSpots = saved.wildSpots || mock.wildSpots;
    g.bookings = saved.bookings || mock.bookings;
    g.competitions = saved.competitions || mock.competitions;
    g.clubs = saved.clubs || mock.clubs;
    g.customers = saved.customers || mock.customers;
    g.stocking = saved.stocking || mock.stocking;
    g.ledger = saved.ledger || mock.ledger;
    g.staff = saved.staff || mock.staff;
    g.products = saved.products || mock.products;
    g.orders = saved.orders || mock.orders;
    g.tides = saved.tides || mock.tides;
    g.weather = saved.weather || mock.weather;
    g.weatherCities = saved.weatherCities || mock.weatherCities;
    g.friends = saved.friends || mock.friends;
    g.chatData = saved.chatData || mock.chatData;
    g.myPosts = saved.myPosts || [];
    g.cart = saved.cart || [];
    g.role = saved.role || '钓友';
    g.apiStatus = 'mock'; // 同步完成前先显示 mock；syncAll 成功后改成 cloud/vps/partial
    // 接线：先初始化云托管（真实 AppID 才有效；测试号或失败时 try/catch 吃掉，
    // syncAll 里云调用失败会自动回落 VPS），再从后端拉真数据覆盖 globalData。
    // 各页面 onShow 时重读 globalData，同步完成后切页即见真数据。
    // 测试号回落 VPS 时，开发者工具需勾选“不校验合法域名”，否则请求会被拦住而回落 mock。
    try {
      if (typeof wx !== 'undefined' && wx.cloud && typeof wx.cloud.init === 'function') {
        wx.cloud.init({ env: api.CLOUD_ENV, traceUser: true });
      }
    } catch (e) { console.warn('[api] cloud init 失败，走 VPS 回落', e); }
    var self = this;
    // v2.3：启动时读平台设置的小程序内标题，读到就同步导航栏标题；读不到用默认“钓友圈”。
    try {
      if (typeof api.getAppName === 'function') {
        api.getAppName().then(function (name) {
          if (name) {
            self.globalData.appName = name;
            try { wx.setNavigationBarTitle({ title: name }); } catch (e) {}
          }
        });
      }
    } catch (e) { console.warn('[app] 读小程序标题失败，用默认', e); }
    try {
      api.syncAll(self).then(function (r) {
        // 同步结果存在 globalData.apiStatus / apiSyncedAt；失败明细打日志，不弹用户
        if (r.failed.length) console.warn('[api] sync partial', r);
        else console.log('[api] sync ok', r.counts);
      });
    } catch (e) { console.warn('[api] sync error', e); }
  },

  // 把业务数据写回本地缓存（商户端/管理端每次改动后调用）
  saveData() {
    try {
      var g = this.globalData;
      wx.setStorageSync('diaoyouquan_data', {
        users: g.users,
        posts: g.posts,
        venues: g.venues,
        wildSpots: g.wildSpots,
        bookings: g.bookings,
        competitions: g.competitions,
        clubs: g.clubs,
        customers: g.customers,
        stocking: g.stocking,
        ledger: g.ledger,
        staff: g.staff,
        products: g.products,
        orders: g.orders,
        tides: g.tides,
        weather: g.weather,
        weatherCities: g.weatherCities,
        friends: g.friends,
        chatData: g.chatData,
        myPosts: g.myPosts,
        cart: g.cart,
        role: g.role
      });
    } catch (e) {}
  }
});
