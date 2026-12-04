// 钓友圈 v2 本地模拟数据（全部内置，无网络请求）
// 两种钓位：
//   - 野钓钓位（wildSpots）：钓友自己分享的免费钓点；精确位置仅钓位主人/授权好友可见
//     （exactVisible），公开只显示大致区域；禁钓区/保护区/私人水域要明确标识
//   - 钓场钓位（venues[].ponds[].spots）：钓场老板管理的收费钓位，可预约、可下单，
//     状态 空闲/已预约/使用中/维修中；预约成功后把钓位状态写回 globalData，防重复预约
// posts.status：approved（已通过，公开可见）/ pending（待审核，仅管理后台可见）
// visibility（动态 posts / 野钓钓位 wildSpots）：public（公开，默认）/ friends（仅好友可见）/ private（仅自己可见）；缺省视为 public
// users.role：admin（平台管理员）/ venueOwner（钓场主）/ user（钓友）
// 订单状态（第一阶段：订单 + 线下收款登记，不接微信支付）：
//   待付款 / 线下已付款 / 待核销 / 已完成 / 已取消

// ---------- 用户 ----------
const users = [
  { id: 'u1', name: '钓友老陈', avatarColor: '#0F5F5C', emoji: '🎣', level: 'Lv.8', role: 'admin', isVenueOwner: false, muted: false, banned: false, postCount: 12, joinDate: '2026-01-08' },
  { id: 'u2', name: '老王爱钓鱼', avatarColor: '#C96A2B', emoji: '🐟', level: 'Lv.9', role: 'user', isVenueOwner: false, muted: false, banned: false, postCount: 28, joinDate: '2026-01-15' },
  { id: 'u3', name: '夜钓小王子', avatarColor: '#3B4A8C', emoji: '🌙', level: 'Lv.6', role: 'user', isVenueOwner: false, muted: false, banned: false, postCount: 19, joinDate: '2026-02-03' },
  { id: 'u4', name: '渔乐圈阿强', avatarColor: '#2E7D32', emoji: '💪', level: 'Lv.7', role: 'user', isVenueOwner: false, muted: false, banned: false, postCount: 23, joinDate: '2026-02-18' },
  { id: 'u5', name: '湖畔老李', avatarColor: '#8E44AD', emoji: '🎏', level: 'Lv.10', role: 'venueOwner', isVenueOwner: true, muted: false, banned: false, postCount: 41, joinDate: '2026-01-10' },
  { id: 'u6', name: '爆护小能手', avatarColor: '#B03A2E', emoji: '🏆', level: 'Lv.5', role: 'venueOwner', isVenueOwner: true, muted: false, banned: false, postCount: 15, joinDate: '2026-03-02' },
  { id: 'u7', name: '钓鲫小仙女', avatarColor: '#D63384', emoji: '🧜‍♀️', level: 'Lv.4', role: 'user', isVenueOwner: false, muted: false, banned: false, postCount: 9, joinDate: '2026-03-20' },
  { id: 'u8', name: '台钓老炮儿', avatarColor: '#6C3483', emoji: '🎯', level: 'Lv.11', role: 'user', isVenueOwner: false, muted: false, banned: false, postCount: 52, joinDate: '2026-01-05' },
  { id: 'u9', name: '城市夜钓客', avatarColor: '#1A5276', emoji: '🌃', level: 'Lv.3', role: 'user', isVenueOwner: false, muted: false, banned: false, postCount: 7, joinDate: '2026-04-11' },
  { id: 'u10', name: '草鱼终结者', avatarColor: '#117864', emoji: '🐋', level: 'Lv.7', role: 'user', isVenueOwner: false, muted: false, banned: false, postCount: 31, joinDate: '2026-02-26' }
];

// ---------- 动态（钓友圈） ----------
// images 元素：{ type: 'emoji', value: '🐟' } 为占位图，{ type: 'file', value: 本地路径 } 为用户实拍
const posts = [
  { id: 'p1', userId: 'u2', name: '老王爱钓鱼', avatarColor: '#C96A2B', emoji: '🐟', time: '2小时前', status: 'approved', text: '青龙湖A区大爆发！早上五点开钓，鲫鱼连杆，最大的一条半斤多，护都装不下了。今天这口太好了。', images: [{ type: 'emoji', value: '🐟' }, { type: 'emoji', value: '🎣' }], venue: '青龙湖钓场 · A1钓位', fish: '鲫鱼', weight: '0.6斤', likes: 128, liked: false, comments: [{ name: '夜钓小王子', text: '王哥这鱼获可以啊！' }, { name: '渔乐圈阿强', text: '求饵料配方！' }] },
  { id: 'p2', userId: 'u3', name: '夜钓小王子', avatarColor: '#3B4A8C', emoji: '🌙', time: '3小时前', status: 'approved', text: '昨晚夜钓草鱼，守了三个小时终于上了一条三斤多的，遛鱼遛得手都酸了，值了！', images: [{ type: 'emoji', value: '🌙' }, { type: 'emoji', value: '🐟' }], venue: '云水间垂钓园 · B3钓位', fish: '草鱼', weight: '3.2斤', likes: 96, liked: false, comments: [{ name: '老王爱钓鱼', text: '夜钓出大物，厉害！' }] },
  { id: 'p3', userId: 'u4', name: '渔乐圈阿强', avatarColor: '#2E7D32', emoji: '💪', time: '5小时前', status: 'approved', text: '金鳞湖大鲤鱼！用的自制玉米饵，半小时就上鱼了，分享一下窝料配方：玉米粒+曲酒+蜂蜜，提前一天泡好。', images: [{ type: 'emoji', value: '🎣' }], venue: '金鳞湖生态钓场 · C8钓位', fish: '鲤鱼', weight: '2.8斤', likes: 215, liked: false, comments: [{ name: '爆护小能手', text: '配方收下了，明天就试！' }, { name: '台钓老炮儿', text: '阿强这饵可以' }] },
  { id: 'p4', userId: 'u5', name: '湖畔老李', avatarColor: '#8E44AD', emoji: '🎏', time: '6小时前', status: 'pending', text: '碧波湾海钓初体验，路亚钓获一尾花鲈，虽然不大但很过瘾，海风太舒服了，下周还来。', images: [{ type: 'emoji', value: '🌊' }, { type: 'emoji', value: '🐟' }], venue: '碧波湾海钓基地 · D2钓位', fish: '鲈鱼', weight: '1.5斤', likes: 87, liked: false, comments: [] },
  { id: 'p5', userId: 'u6', name: '爆护小能手', avatarColor: '#B03A2E', emoji: '🏆', time: '8小时前', status: 'approved', text: '今日爆护！鲫鱼连杆不停，三个小时钓了二十多条，护都快装不下了，青龙湖B区就是香。', images: [{ type: 'emoji', value: '🏆' }, { type: 'emoji', value: '🐟' }, { type: 'emoji', value: '🎣' }], venue: '青龙湖钓场 · B5钓位', fish: '鲫鱼', weight: '0.8斤', likes: 342, liked: false, comments: [{ name: '钓鲫小仙女', text: '羡慕！求钓位！' }, { name: '老王爱钓鱼', text: '爆护王实至名归' }] },
  { id: 'p6', userId: 'u7', name: '钓鲫小仙女', avatarColor: '#D63384', emoji: '🧜‍♀️', time: '昨天', status: 'approved', text: '周末和闺蜜来望江楼，边钓边野餐，钓了几条小鲫鱼放生啦，快乐最重要，风景也太美了。', images: [{ type: 'emoji', value: '🧜‍♀️' }], venue: '望江楼休闲钓场 · A3钓位', fish: '鲫鱼', weight: '0.4斤', likes: 156, liked: false, comments: [{ name: '夜钓小王子', text: '放生好评！' }] },
  { id: 'p7', userId: 'u8', name: '台钓老炮儿', avatarColor: '#6C3483', emoji: '🎯', time: '昨天', status: 'approved', text: '竞技场果然藏大物，四斤一两的黑鱼，线组2.0+1.5硬是顶住了，老炮儿不服老。', images: [{ type: 'emoji', value: '🎯' }, { type: 'emoji', value: '🐟' }], venue: '白鹭洲竞技钓场 · A1钓位', fish: '黑鱼', weight: '4.1斤', likes: 189, liked: false, comments: [{ name: '草鱼终结者', text: '这线组绝了' }] },
  { id: 'p8', userId: 'u9', name: '城市夜钓客', avatarColor: '#1A5276', emoji: '🌃', time: '昨天', status: 'pending', text: '下班直奔钓场，夜钓两小时上一条大鲤鱼，城市里的快乐就是这么简单，明晚继续。', images: [{ type: 'emoji', value: '🌃' }], venue: '云水间垂钓园 · C2钓位', fish: '鲤鱼', weight: '1.9斤', likes: 64, liked: false, comments: [] },
  { id: 'p9', userId: 'u10', name: '草鱼终结者', avatarColor: '#117864', emoji: '🐋', time: '2天前', status: 'approved', text: '五斤六两草鱼王！嫩玉米挂钩，黑漂一瞬提竿，中鱼那一刻心跳都停了，溜了二十分钟才上岸。', images: [{ type: 'emoji', value: '🐋' }, { type: 'emoji', value: '🎣' }], venue: '金鳞湖生态钓场 · B1钓位', fish: '草鱼', weight: '5.6斤', likes: 267, liked: false, comments: [{ name: '渔乐圈阿强', text: '草鱼王！牛！' }, { name: '湖畔老李', text: '这条可以上墙了' }] },
  { id: 'p10', userId: 'u1', name: '钓友老陈', avatarColor: '#0F5F5C', emoji: '🎣', time: '2天前', status: 'approved', text: '晨钓青龙湖，雾气还没散，鲫鱼口很轻，调漂调了半天，收获还不错，晒晒今早的渔获。', images: [{ type: 'emoji', value: '🎣' }], venue: '青龙湖钓场 · A1钓位', fish: '鲫鱼', weight: '0.5斤', likes: 45, liked: false, comments: [{ name: '老王爱钓鱼', text: '陈哥早！' }] }
];

// ---------- 钓场（带鱼塘、钓位；type：黑坑/休闲/水库/竞技） ----------
const venues = [
  { id: 'v1', name: '青龙湖钓场', city: '厦门', type: '黑坑', address: '厦门市集美区青龙湖路88号', distance: '3.2km', price: 80, fish: ['鲫鱼', '鲤鱼', '草鱼'], rating: 4.8, spotCount: 36, phone: '13812345678', emoji: '🏞️', color: '#2E86C1', ownerId: 'u5', latitude: 24.582, longitude: 118.082, intro: '青龙湖钓场占地120亩，水深2-3米，主养鲫鱼、鲤鱼、草鱼，定期放鱼，鱼口好。场内有遮阳棚、农家饭，支持夜钓。',
    ponds: [
      { id: 'v1p1', name: '一号塘', type: '黑坑', price: 80, spots: [{ id: 'v1p1s1', no: 'A1', status: '空闲', price: 80 }, { id: 'v1p1s2', no: 'A2', status: '已预约', price: 80 }, { id: 'v1p1s3', no: 'A3', status: '空闲', price: 80 }, { id: 'v1p1s4', no: 'A4', status: '使用中', price: 80 }, { id: 'v1p1s5', no: 'A5', status: '空闲', price: 80 }] },
      { id: 'v1p2', name: '二号塘', type: '鲫鱼塘', price: 60, spots: [{ id: 'v1p2s1', no: 'B1', status: '空闲', price: 60 }, { id: 'v1p2s2', no: 'B2', status: '空闲', price: 60 }, { id: 'v1p2s3', no: 'B3', status: '已预约', price: 60 }, { id: 'v1p2s4', no: 'B4', status: '维修中', price: 60 }, { id: 'v1p2s5', no: 'B5', status: '空闲', price: 60 }] },
      { id: 'v1p3', name: '三号塘', type: '欢乐塘', price: 50, spots: [{ id: 'v1p3s1', no: 'C1', status: '空闲', price: 50 }, { id: 'v1p3s2', no: 'C2', status: '使用中', price: 50 }, { id: 'v1p3s3', no: 'C3', status: '空闲', price: 50 }, { id: 'v1p3s4', no: 'C4', status: '空闲', price: 50 }] }
    ] },
  { id: 'v2', name: '云水间垂钓园', city: '厦门', type: '休闲', address: '厦门市同安区云水路12号', distance: '8.5km', price: 60, fish: ['鲫鱼', '草鱼'], rating: 4.6, spotCount: 28, phone: '13912345678', emoji: '🌿', color: '#2E7D32', ownerId: 'u5', latitude: 24.732, longitude: 118.148, intro: '环境清幽的休闲钓园，适合一家老小出游垂钓，草鱼个体大，鲫鱼密度高，园内提供烧烤和茶水。',
    ponds: [
      { id: 'v2p1', name: '一号塘', type: '休闲', price: 60, spots: [{ id: 'v2p1s1', no: 'A1', status: '空闲', price: 60 }, { id: 'v2p1s2', no: 'A2', status: '已预约', price: 60 }, { id: 'v2p1s3', no: 'A3', status: '空闲', price: 60 }, { id: 'v2p1s4', no: 'A4', status: '空闲', price: 60 }] },
      { id: 'v2p2', name: '二号塘', type: '鲫鱼塘', price: 50, spots: [{ id: 'v2p2s1', no: 'B1', status: '空闲', price: 50 }, { id: 'v2p2s2', no: 'B2', status: '使用中', price: 50 }, { id: 'v2p2s3', no: 'B3', status: '空闲', price: 50 }, { id: 'v2p2s4', no: 'B4', status: '空闲', price: 50 }] }
    ] },
  { id: 'v3', name: '金鳞湖生态钓场', city: '深圳', type: '休闲', address: '深圳市宝安区金鳞湖大道1号', distance: '12.6km', price: 120, fish: ['鲤鱼', '草鱼', '鲈鱼'], rating: 4.9, spotCount: 42, phone: '13612345678', emoji: '🐟', color: '#C96A2B', ownerId: 'u5', latitude: 22.572, longitude: 113.885, intro: '深圳人气最高的生态钓场，水质清澈，鲤鱼、草鱼体型大，经常出十斤以上大物，深受大物爱好者喜爱。',
    ponds: [
      { id: 'v3p1', name: '一号塘', type: '大物塘', price: 120, spots: [{ id: 'v3p1s1', no: 'A1', status: '空闲', price: 120 }, { id: 'v3p1s2', no: 'A2', status: '已预约', price: 120 }, { id: 'v3p1s3', no: 'A3', status: '空闲', price: 120 }, { id: 'v3p1s4', no: 'A4', status: '使用中', price: 120 }, { id: 'v3p1s5', no: 'A5', status: '空闲', price: 120 }] },
      { id: 'v3p2', name: '二号塘', type: '鲤鱼塘', price: 100, spots: [{ id: 'v3p2s1', no: 'B1', status: '空闲', price: 100 }, { id: 'v3p2s2', no: 'B2', status: '空闲', price: 100 }, { id: 'v3p2s3', no: 'B3', status: '已预约', price: 100 }, { id: 'v3p2s4', no: 'B4', status: '维修中', price: 100 }] }
    ] },
  { id: 'v4', name: '碧波湾海钓基地', city: '深圳', type: '水库', address: '深圳市大鹏新区碧波湾码头', distance: '25.3km', price: 150, fish: ['鲈鱼', '黑鱼'], rating: 4.7, spotCount: 20, phone: '13512345678', emoji: '🌊', color: '#1A5276', ownerId: 'u5', latitude: 22.598, longitude: 114.478, intro: '专业海钓基地，提供船钓和岸钓，海鲈、黑鱼资源丰富，配有专业钓具租赁和海鲜加工服务。',
    ponds: [
      { id: 'v4p1', name: '岸钓区', type: '海钓', price: 150, spots: [{ id: 'v4p1s1', no: 'A1', status: '空闲', price: 150 }, { id: 'v4p1s2', no: 'A2', status: '已预约', price: 150 }, { id: 'v4p1s3', no: 'A3', status: '空闲', price: 150 }] },
      { id: 'v4p2', name: '船钓区', type: '海钓', price: 180, spots: [{ id: 'v4p2s1', no: 'B1', status: '空闲', price: 180 }, { id: 'v4p2s2', no: 'B2', status: '使用中', price: 180 }, { id: 'v4p2s3', no: 'B3', status: '空闲', price: 180 }] }
    ] },
  { id: 'v5', name: '望江楼休闲钓场', city: '青岛', type: '休闲', address: '青岛市城阳区望江路56号', distance: '6.8km', price: 50, fish: ['鲫鱼', '鲤鱼'], rating: 4.5, spotCount: 24, phone: '13712345678', emoji: '🏠', color: '#8E44AD', ownerId: 'u6', latitude: 36.312, longitude: 120.388, intro: '老牌休闲钓场，收费实惠，鲫鱼鲤鱼密度高，适合新手练手和家庭休闲，周末人气很旺。',
    ponds: [
      { id: 'v5p1', name: '一号塘', type: '休闲', price: 50, spots: [{ id: 'v5p1s1', no: 'A1', status: '空闲', price: 50 }, { id: 'v5p1s2', no: 'A2', status: '已预约', price: 50 }, { id: 'v5p1s3', no: 'A3', status: '空闲', price: 50 }, { id: 'v5p1s4', no: 'A4', status: '空闲', price: 50 }] },
      { id: 'v5p2', name: '二号塘', type: '鲫鱼塘', price: 40, spots: [{ id: 'v5p2s1', no: 'B1', status: '空闲', price: 40 }, { id: 'v5p2s2', no: 'B2', status: '使用中', price: 40 }, { id: 'v5p2s3', no: 'B3', status: '空闲', price: 40 }] }
    ] },
  { id: 'v6', name: '白鹭洲竞技钓场', city: '杭州', type: '竞技', address: '杭州市余杭区白鹭洲路99号', distance: '15.2km', price: 100, fish: ['鲫鱼', '鲤鱼', '黑鱼'], rating: 4.8, spotCount: 30, phone: '13312345678', emoji: '🏆', color: '#B03A2E', ownerId: 'u6', latitude: 30.318, longitude: 120.122, intro: '标准竞技钓场，常年举办各类钓鱼比赛，钓位规范统一，鱼情稳定，是竞技钓友的练兵场。',
    ponds: [
      { id: 'v6p1', name: '竞技一号塘', type: '竞技', price: 100, spots: [{ id: 'v6p1s1', no: 'A1', status: '空闲', price: 100 }, { id: 'v6p1s2', no: 'A2', status: '已预约', price: 100 }, { id: 'v6p1s3', no: 'A3', status: '空闲', price: 100 }, { id: 'v6p1s4', no: 'A4', status: '使用中', price: 100 }, { id: 'v6p1s5', no: 'A5', status: '空闲', price: 100 }] },
      { id: 'v6p2', name: '竞技二号塘', type: '竞技', price: 80, spots: [{ id: 'v6p2s1', no: 'B1', status: '空闲', price: 80 }, { id: 'v6p2s2', no: 'B2', status: '空闲', price: 80 }, { id: 'v6p2s3', no: 'B3', status: '已预约', price: 80 }, { id: 'v6p2s4', no: 'B4', status: '空闲', price: 80 }] }
    ] },
  { id: 'v7', name: '星河湾夜钓场', city: '厦门', type: '休闲', address: '厦门市翔安区星河湾路33号', distance: '11.4km', price: 70, fish: ['鲫鱼', '鲤鱼', '黑鱼'], rating: 4.6, spotCount: 26, phone: '13112345678', emoji: '🌙', color: '#3B4A8C', ownerId: 'u6', latitude: 24.658, longitude: 118.262, intro: '主打夜钓的钓场，灯光设备齐全，夜间鱼口活跃，夜钓草鱼、黑鱼出鱼率高，营业至凌晨两点。',
    ponds: [
      { id: 'v7p1', name: '夜钓塘', type: '夜钓', price: 70, spots: [{ id: 'v7p1s1', no: 'A1', status: '空闲', price: 70 }, { id: 'v7p1s2', no: 'A2', status: '已预约', price: 70 }, { id: 'v7p1s3', no: 'A3', status: '空闲', price: 70 }, { id: 'v7p1s4', no: 'A4', status: '使用中', price: 70 }] },
      { id: 'v7p2', name: '欢乐塘', type: '休闲', price: 60, spots: [{ id: 'v7p2s1', no: 'B1', status: '空闲', price: 60 }, { id: 'v7p2s2', no: 'B2', status: '空闲', price: 60 }, { id: 'v7p2s3', no: 'B3', status: '已预约', price: 60 }] }
    ] },
  { id: 'v8', name: '望月湖垂钓基地', city: '武汉', type: '水库', address: '武汉市黄陂区望月湖路18号', distance: '18.9km', price: 90, fish: ['鲫鱼', '草鱼', '鲤鱼'], rating: 4.7, spotCount: 34, phone: '13212345678', emoji: '🌕', color: '#117864', ownerId: 'u6', latitude: 30.882, longitude: 114.348, intro: '武汉近郊大型垂钓基地，湖面开阔，鱼种丰富，草鱼、青鱼个体大，配套停车场和餐厅，适合长途出钓。',
    ponds: [
      { id: 'v8p1', name: '大湖区', type: '水库', price: 90, spots: [{ id: 'v8p1s1', no: 'A1', status: '空闲', price: 90 }, { id: 'v8p1s2', no: 'A2', status: '已预约', price: 90 }, { id: 'v8p1s3', no: 'A3', status: '空闲', price: 90 }, { id: 'v8p1s4', no: 'A4', status: '空闲', price: 90 }, { id: 'v8p1s5', no: 'A5', status: '使用中', price: 90 }] },
      { id: 'v8p2', name: '小湖区', type: '水库', price: 70, spots: [{ id: 'v8p2s1', no: 'B1', status: '空闲', price: 70 }, { id: 'v8p2s2', no: 'B2', status: '空闲', price: 70 }, { id: 'v8p2s3', no: 'B3', status: '已预约', price: 70 }] }
    ] }
];

// ---------- 野钓钓位（钓友自己分享的免费钓点） ----------
// waterType：河流/水库/湖泊/野塘
// area：公开显示的大致区域；exactVisible 为 true 时才显示精确位置（仅钓位主人/授权好友可见）
// isBanned：禁钓区/保护区，不可前往；isPrivate：私人水域，需经主人同意
const wildSpots = [
  { id: 'w1', name: '九龙江畔老钓位', waterType: '河流', city: '厦门', latitude: 24.618, longitude: 117.752, area: '厦门·长泰附近', exactVisible: false, isBanned: false, isPrivate: false, likes: 86, visits: 342, reports: [
    { id: 'wr1', user: '老王爱钓鱼', date: '2026-11-28', fish: '鲫鱼', weight: '0.5斤', bait: '蚯蚓', depth: '2米', method: '台钓' },
    { id: 'wr2', user: '台钓老炮儿', date: '2026-11-27', fish: '鲤鱼', weight: '1.8斤', bait: '玉米粒', depth: '2.5米', method: '台钓' }
  ] },
  { id: 'w2', name: '集美水库北岸', waterType: '水库', city: '厦门', latitude: 24.603, longitude: 118.098, area: '厦门·集美附近', exactVisible: false, isBanned: false, isPrivate: false, likes: 124, visits: 518, reports: [
    { id: 'wr3', user: '渔乐圈阿强', date: '2026-11-28', fish: '草鱼', weight: '3.5斤', bait: '嫩玉米', depth: '3米', method: '台钓' },
    { id: 'wr4', user: '爆护小能手', date: '2026-11-26', fish: '鲫鱼', weight: '0.7斤', bait: '红虫', depth: '1.8米', method: '台钓' },
    { id: 'wr5', user: '夜钓小王子', date: '2026-11-25', fish: '鲤鱼', weight: '2.2斤', bait: '发酵玉米', depth: '3米', method: '夜钓' }
  ] },
  { id: 'w3', name: '筼筜湖东岸晨钓点', waterType: '湖泊', city: '厦门', latitude: 24.482, longitude: 118.092, area: '厦门·思明附近', exactVisible: true, isBanned: false, isPrivate: false, likes: 67, visits: 203, reports: [
    { id: 'wr6', user: '钓友老陈', date: '2026-11-28', fish: '鲫鱼', weight: '0.4斤', bait: '面饵', depth: '1.5米', method: '台钓' }
  ] },
  { id: 'w4', name: '同安野塘', waterType: '野塘', city: '厦门', latitude: 24.738, longitude: 118.132, area: '厦门·同安附近', exactVisible: false, isBanned: false, isPrivate: false, likes: 45, visits: 156, reports: [
    { id: 'wr7', user: '钓鲫小仙女', date: '2026-11-27', fish: '鲫鱼', weight: '0.3斤', bait: '红虫', depth: '1.2米', method: '台钓' }
  ] },
  { id: 'w5', name: '汀溪水库大坝', waterType: '水库', city: '厦门', latitude: 24.788, longitude: 118.182, area: '厦门·同安附近', exactVisible: false, isBanned: false, isPrivate: false, likes: 98, visits: 421, reports: [
    { id: 'wr8', user: '草鱼终结者', date: '2026-11-28', fish: '草鱼', weight: '4.2斤', bait: '嫩玉米', depth: '4米', method: '台钓' },
    { id: 'wr9', user: '老王爱钓鱼', date: '2026-11-27', fish: '鲤鱼', weight: '2.6斤', bait: '酒米', depth: '3.5米', method: '台钓' }
  ] },
  { id: 'w6', name: '大帽山溪流保护区段', waterType: '河流', city: '厦门', latitude: 24.682, longitude: 118.298, area: '厦门·翔安附近', exactVisible: false, isBanned: true, isPrivate: false, likes: 12, visits: 34, reports: [
    { id: 'wr10', user: '台钓老炮儿', date: '2026-11-20', fish: '鲫鱼', weight: '0.3斤', bait: '蚯蚓', depth: '1米', method: '台钓' }
  ] },
  { id: 'w7', name: '马銮湾野塘', waterType: '野塘', city: '厦门', latitude: 24.528, longitude: 118.018, area: '厦门·海沧附近', exactVisible: false, isBanned: false, isPrivate: true, likes: 33, visits: 89, reports: [
    { id: 'wr11', user: '夜钓小王子', date: '2026-11-26', fish: '黑鱼', weight: '1.9斤', bait: '泥鳅', depth: '1.5米', method: '路亚' }
  ] },
  { id: 'w8', name: '光明水库西岸', waterType: '水库', city: '深圳', latitude: 22.782, longitude: 113.948, area: '深圳·光明附近', exactVisible: false, isBanned: false, isPrivate: false, likes: 112, visits: 476, reports: [
    { id: 'wr12', user: '渔乐圈阿强', date: '2026-11-28', fish: '鲤鱼', weight: '3.1斤', bait: '玉米粒', depth: '2.8米', method: '台钓' },
    { id: 'wr13', user: '城市夜钓客', date: '2026-11-27', fish: '鲫鱼', weight: '0.6斤', bait: '红虫', depth: '2米', method: '夜钓' }
  ] }
];

// ---------- 预约订单 ----------
// session：上午场/下午场/夜钓场/全天
// status：待付款/线下已付款/待核销/已完成/已取消（第一阶段：订单 + 线下收款登记，不接微信支付）
const bookings = [
  { id: 'BK2026112801', venueId: 'v1', venueName: '青龙湖钓场', pondId: 'v1p1', pondName: '一号塘', spotNo: 'A2', date: '2026-11-29', session: '上午场', status: '线下已付款', price: 80, customer: '老王爱钓鱼', payMethod: '线下微信', code: 'DYQ-8291' },
  { id: 'BK2026112802', venueId: 'v1', venueName: '青龙湖钓场', pondId: 'v1p2', pondName: '二号塘', spotNo: 'B3', date: '2026-11-29', session: '下午场', status: '待付款', price: 60, customer: '夜钓小王子', payMethod: '', code: 'DYQ-8292' },
  { id: 'BK2026112803', venueId: 'v2', venueName: '云水间垂钓园', pondId: 'v2p1', pondName: '一号塘', spotNo: 'A2', date: '2026-11-30', session: '全天', status: '待核销', price: 60, customer: '渔乐圈阿强', payMethod: '线下微信', code: 'DYQ-8293' },
  { id: 'BK2026112804', venueId: 'v3', venueName: '金鳞湖生态钓场', pondId: 'v3p1', pondName: '一号塘', spotNo: 'A2', date: '2026-11-29', session: '上午场', status: '已完成', price: 120, customer: '台钓老炮儿', payMethod: '线下现金', code: 'DYQ-8294' },
  { id: 'BK2026112805', venueId: 'v6', venueName: '白鹭洲竞技钓场', pondId: 'v6p1', pondName: '竞技一号塘', spotNo: 'A2', date: '2026-12-06', session: '上午场', status: '待付款', price: 100, customer: '爆护小能手', payMethod: '', code: 'DYQ-8295' },
  { id: 'BK2026112806', venueId: 'v1', venueName: '青龙湖钓场', pondId: 'v1p1', pondName: '一号塘', spotNo: 'A4', date: '2026-11-28', session: '夜钓场', status: '已完成', price: 80, customer: '城市夜钓客', payMethod: '线下微信', code: 'DYQ-8296' },
  { id: 'BK2026112807', venueId: 'v4', venueName: '碧波湾海钓基地', pondId: 'v4p1', pondName: '岸钓区', spotNo: 'A2', date: '2026-11-29', session: '全天', status: '已取消', price: 150, customer: '湖畔老李', payMethod: '', code: 'DYQ-8297' },
  { id: 'BK2026112808', venueId: 'v2', venueName: '云水间垂钓园', pondId: 'v2p2', pondName: '二号塘', spotNo: 'B2', date: '2026-11-30', session: '下午场', status: '线下已付款', price: 50, customer: '钓鲫小仙女', payMethod: '线下微信', code: 'DYQ-8298' }
];

// ---------- 比赛与活动 ----------
// type：比赛/放鱼活动/夜钓/会员专场/交流/教学
// rule：总重量/最大单尾/有效尾数/分区/团体
// status：报名中/进行中/已结束
// scores：{ entryId, weight（总重kg）, count（尾数）, maxSingle（最大单尾kg）, photo, by（录入人）, time }
// appeals：{ id, entryId, reason, status（待处理/已处理） }
const competitions = [
  { id: 'c1', name: '周末鲫鱼挑战赛', type: '比赛', venueId: 'v1', venueName: '青龙湖钓场', pondId: 'v1p1', pondName: '一号塘', date: '2026-12-06', weekday: '周六', time: '07:00-12:00', fee: 120, rule: '总重量', status: '报名中', prize: '冠军3000元+鱼竿', capacity: 60, registered: 42, desc: '冬季鲫鱼专项赛，限竿4.5米以内，饵料不限，尾数计分，总重定胜负。', rules: ['限竿4.5米以内，线组自备', '饵料不限，禁止使用锚钩、毒饵', '尾数计分，重量相同看单尾重', '比赛期间钓位不得更换'], schedule: [{ time: '06:30', item: '签到抽位' }, { time: '07:00', item: '比赛开始' }, { time: '12:00', item: '称重排名' }, { time: '12:30', item: '颁奖合影' }], prizes: [{ rank: '冠军', prize: '3000元现金+品牌鱼竿' }, { rank: '亚军', prize: '1500元现金+钓箱' }, { rank: '季军', prize: '800元现金+鱼饵大礼包' }],
    groups: ['A组', 'B组', 'C组'],
    entries: [
      { id: 'e1', name: '老王爱钓鱼', phone: '13800000001', no: '08', group: 'A组', checkedIn: false },
      { id: 'e2', name: '夜钓小王子', phone: '13800000002', no: '23', group: 'A组', checkedIn: false },
      { id: 'e3', name: '渔乐圈阿强', phone: '13800000003', no: '12', group: 'B组', checkedIn: false },
      { id: 'e4', name: '爆护小能手', phone: '13800000004', no: '31', group: 'B组', checkedIn: false },
      { id: 'e5', name: '台钓老炮儿', phone: '13800000005', no: '05', group: 'C组', checkedIn: false }
    ],
    scores: [],
    appeals: [] },
  { id: 'c2', name: '云水间草鱼王挑战赛', type: '比赛', venueId: 'v2', venueName: '云水间垂钓园', pondId: 'v2p1', pondName: '一号塘', date: '2026-12-13', weekday: '周日', time: '08:00-13:00', fee: 80, rule: '最大单尾', status: '报名中', prize: '冠军2000元', capacity: 40, registered: 38, desc: '草鱼单尾重挑战赛，谁钓的草鱼最大谁赢，欢迎大物爱好者来战。', rules: ['限竿5.4米以内', '单尾重计分，取最重一尾', '钓获草鱼需现场称重登记', '禁止使用活饵'], schedule: [{ time: '07:30', item: '签到抽位' }, { time: '08:00', item: '比赛开始' }, { time: '13:00', item: '称重排名' }, { time: '13:30', item: '颁奖' }], prizes: [{ rank: '冠军', prize: '2000元现金' }, { rank: '亚军', prize: '1000元现金' }, { rank: '季军', prize: '500元现金' }],
    groups: ['A组', 'B组'],
    entries: [
      { id: 'e6', name: '草鱼终结者', phone: '13800000006', no: '01', group: 'A组', checkedIn: false },
      { id: 'e7', name: '湖畔老李', phone: '13800000007', no: '17', group: 'B组', checkedIn: false }
    ],
    scores: [],
    appeals: [] },
  { id: 'c3', name: '碧波湾海鲈路亚公开赛', type: '比赛', venueId: 'v4', venueName: '碧波湾海钓基地', pondId: 'v4p1', pondName: '岸钓区', date: '2026-11-29', weekday: '周六', time: '06:00-11:00', fee: 200, rule: '有效尾数', status: '进行中', prize: '冠军5000元', capacity: 30, registered: 28, desc: '海鲈路亚专项赛，船钓+岸钓双赛场，路亚拟饵不限，尾数计分。', rules: ['仅限路亚钓法', '拟饵不限，禁止活饵', '尾数计分，单尾重加分', '安全第一，听从裁判指挥'], schedule: [{ time: '05:30', item: '签到登船' }, { time: '06:00', item: '比赛开始' }, { time: '11:00', item: '称重排名' }, { time: '11:30', item: '颁奖' }], prizes: [{ rank: '冠军', prize: '5000元现金+路亚竿' }, { rank: '亚军', prize: '2500元现金' }, { rank: '季军', prize: '1200元现金' }],
    groups: ['A组', 'B组'],
    entries: [
      { id: 'e8', name: '湖畔老李', phone: '13800000007', no: '08', group: 'A组', checkedIn: true },
      { id: 'e9', name: '城市夜钓客', phone: '13800000008', no: '23', group: 'A组', checkedIn: true },
      { id: 'e10', name: '钓鲫小仙女', phone: '13800000009', no: '12', group: 'B组', checkedIn: true },
      { id: 'e11', name: '台钓老炮儿', phone: '13800000005', no: '31', group: 'B组', checkedIn: false }
    ],
    scores: [
      { entryId: 'e8', weight: 18.65, count: 12, maxSingle: 2.4, photo: '', by: '裁判老张', time: '09:30' },
      { entryId: 'e9', weight: 16.80, count: 11, maxSingle: 2.1, photo: '', by: '裁判老张', time: '09:35' },
      { entryId: 'e10', weight: 15.40, count: 10, maxSingle: 1.9, photo: '', by: '裁判老李', time: '09:40' }
    ],
    appeals: [] },
  { id: 'c4', name: '白鹭洲台钓精英邀请赛', type: '比赛', venueId: 'v6', venueName: '白鹭洲竞技钓场', pondId: 'v6p1', pondName: '竞技一号塘', date: '2026-11-22', weekday: '周六', time: '08:00-12:00', fee: 150, rule: '总重量', status: '已结束', prize: '冠军3000元', capacity: 50, registered: 50, desc: '台钓精英邀请赛已圆满结束，恭喜各位获奖钓友，下届比赛敬请期待。', rules: ['限竿3.6米', '尾数计分', '饵料自备，禁止红虫'], schedule: [{ time: '07:30', item: '签到抽位' }, { time: '08:00', item: '比赛开始' }, { time: '12:00', item: '称重排名' }, { time: '12:30', item: '颁奖' }], prizes: [{ rank: '冠军', prize: '3000元现金' }, { rank: '亚军', prize: '1500元现金' }, { rank: '季军', prize: '800元现金' }],
    groups: ['A组', 'B组'],
    entries: [
      { id: 'e12', name: '台钓老炮儿', phone: '13800000005', no: '08', group: 'A组', checkedIn: true },
      { id: 'e13', name: '爆护小能手', phone: '13800000004', no: '23', group: 'A组', checkedIn: true },
      { id: 'e14', name: '老王爱钓鱼', phone: '13800000001', no: '12', group: 'B组', checkedIn: true },
      { id: 'e15', name: '渔乐圈阿强', phone: '13800000003', no: '31', group: 'B组', checkedIn: true }
    ],
    scores: [
      { entryId: 'e12', weight: 21.30, count: 28, maxSingle: 1.6, photo: '', by: '裁判老张', time: '11:50' },
      { entryId: 'e13', weight: 19.75, count: 25, maxSingle: 1.5, photo: '', by: '裁判老张', time: '11:55' },
      { entryId: 'e14', weight: 17.20, count: 22, maxSingle: 1.4, photo: '', by: '裁判老李', time: '11:58' },
      { entryId: 'e15', weight: 15.90, count: 20, maxSingle: 1.3, photo: '', by: '裁判老李', time: '12:00' }
    ],
    appeals: [
      { id: 'ap1', entryId: 'e15', reason: '称重时鱼护里多算了一条，要求复核', status: '已处理' }
    ] },
  { id: 'c5', name: '金鳞湖新年大物赛', type: '比赛', venueId: 'v3', venueName: '金鳞湖生态钓场', pondId: 'v3p1', pondName: '一号塘', date: '2027-01-01', weekday: '周五', time: '07:00-13:00', fee: 180, rule: '最大单尾', status: '报名中', prize: '冠军8000元', capacity: 80, registered: 12, desc: '新年第一钓！大物专项赛，单尾重定胜负，冠军奖金8000元，早报名早抽好位。', rules: ['限竿6.3米以内', '单尾重计分', '钓获需现场称重拍照', '禁止使用锚钩'], schedule: [{ time: '06:30', item: '签到抽位' }, { time: '07:00', item: '比赛开始' }, { time: '13:00', item: '称重排名' }, { time: '13:30', item: '颁奖' }], prizes: [{ rank: '冠军', prize: '8000元现金+大物竿' }, { rank: '亚军', prize: '4000元现金' }, { rank: '季军', prize: '2000元现金' }],
    groups: ['A组', 'B组', 'C组', 'D组'],
    entries: [
      { id: 'e16', name: '草鱼终结者', phone: '13800000006', no: '01', group: 'A组', checkedIn: false },
      { id: 'e17', name: '台钓老炮儿', phone: '13800000005', no: '02', group: 'B组', checkedIn: false }
    ],
    scores: [],
    appeals: [] },
  { id: 'c6', name: '青龙湖冬季放鱼活动', type: '放鱼活动', venueId: 'v1', venueName: '青龙湖钓场', pondId: 'v1p2', pondName: '二号塘', date: '2026-12-10', weekday: '周四', time: '09:00-11:00', fee: 0, rule: '', status: '报名中', prize: '放鱼500斤鲤鱼', capacity: 200, registered: 86, desc: '冬季放鱼活动：鲤鱼500斤、鲫鱼200斤，放鱼现场可观看，报名钓友享当日半价。', rules: ['免费报名，限200人', '放鱼当天凭报名凭证入场', '当日钓费半价'], schedule: [{ time: '09:00', item: '放鱼开始' }, { time: '10:00', item: '鱼情讲解' }, { time: '11:00', item: '活动结束' }], prizes: [{ rank: '参与', prize: '当日钓费半价' }],
    groups: [],
    entries: [
      { id: 'e18', name: '老王爱钓鱼', phone: '13800000001', no: '001', group: '', checkedIn: false },
      { id: 'e19', name: '夜钓小王子', phone: '13800000002', no: '002', group: '', checkedIn: false }
    ],
    scores: [],
    appeals: [] }
];

// ---------- 俱乐部 ----------
// status：待审核/已通过（俱乐部需平台审核通过后才能获得活动发布权限）
const clubs = [
  { id: 'cl1', name: '厦门黑坑俱乐部', city: '厦门', leader: '湖畔老李', leaderId: 'u5', memberCount: 86, status: '已通过', intro: '厦门本地黑坑爱好者俱乐部，每周组织黑坑拼场和放鱼活动，欢迎黑坑钓友加入。', members: [{ id: 'u5', name: '湖畔老李', role: '会长' }, { id: 'u2', name: '老王爱钓鱼', role: '副会长' }, { id: 'u6', name: '爆护小能手', role: '会员' }, { id: 'u4', name: '渔乐圈阿强', role: '会员' }], events: [{ name: '周末黑坑拼场', date: '2026-12-06', type: '比赛' }, { name: '冬季放鱼活动', date: '2026-12-10', type: '放鱼活动' }] },
  { id: 'cl2', name: '闽南夜钓会', city: '厦门', leader: '钓友老陈', leaderId: 'u1', memberCount: 64, status: '已通过', intro: '专攻夜钓的钓友组织，分享夜钓技巧、夜钓钓点，定期组织夜钓专场活动。', members: [{ id: 'u1', name: '钓友老陈', role: '会长' }, { id: 'u3', name: '夜钓小王子', role: '副会长' }, { id: 'u9', name: '城市夜钓客', role: '会员' }, { id: 'u7', name: '钓鲫小仙女', role: '会员' }], events: [{ name: '夜钓会员专场', date: '2026-12-14', type: '夜钓' }] },
  { id: 'cl3', name: '金鳞大物俱乐部', city: '深圳', leader: '草鱼终结者', leaderId: 'u10', memberCount: 52, status: '已通过', intro: '大物爱好者聚集地，专攻草鱼、青鱼、鲤鱼等大个体鱼种，分享大物钓法和线组。', members: [{ id: 'u10', name: '草鱼终结者', role: '会长' }, { id: 'u8', name: '台钓老炮儿', role: '会员' }], events: [{ name: '金鳞湖新年大物赛', date: '2027-01-01', type: '比赛' }] },
  { id: 'cl4', name: '青岛海钓联盟', city: '青岛', leader: '台钓老炮儿', leaderId: 'u8', memberCount: 38, status: '待审核', intro: '青岛海钓爱好者联盟，组织船钓、岸钓活动，分享海钓经验和潮汐信息。', members: [{ id: 'u8', name: '台钓老炮儿', role: '会长' }], events: [] },
  { id: 'cl5', name: '杭州竞技钓友会', city: '杭州', leader: '爆护小能手', leaderId: 'u6', memberCount: 47, status: '已通过', intro: '竞技钓友组织，定期练兵和内部交流赛，欢迎竞技钓爱好者加入切磋。', members: [{ id: 'u6', name: '爆护小能手', role: '会长' }, { id: 'u8', name: '台钓老炮儿', role: '会员' }], events: [{ name: '钓友交流赛', date: '2026-12-20', type: '交流' }] }
];

// ---------- 会员/客户 ----------
// level：普通/银卡/金卡/钻石；tags：常客/新客/久未到店
const customers = [
  { id: 'cu1', name: '老王爱钓鱼', phone: '13800000001', level: '金卡', totalSpent: 4860, visits: 32, lastVisit: '2026-11-28', tags: ['常客'] },
  { id: 'cu2', name: '夜钓小王子', phone: '13800000002', level: '银卡', totalSpent: 2150, visits: 18, lastVisit: '2026-11-27', tags: ['常客'] },
  { id: 'cu3', name: '渔乐圈阿强', phone: '13800000003', level: '金卡', totalSpent: 3920, visits: 25, lastVisit: '2026-11-28', tags: ['常客'] },
  { id: 'cu4', name: '爆护小能手', phone: '13800000004', level: '钻石', totalSpent: 6800, visits: 41, lastVisit: '2026-11-26', tags: ['常客'] },
  { id: 'cu5', name: '钓鲫小仙女', phone: '13800000009', level: '普通', totalSpent: 420, visits: 4, lastVisit: '2026-11-22', tags: ['新客'] },
  { id: 'cu6', name: '台钓老炮儿', phone: '13800000005', level: '钻石', totalSpent: 9200, visits: 58, lastVisit: '2026-11-28', tags: ['常客'] },
  { id: 'cu7', name: '城市夜钓客', phone: '13800000008', level: '银卡', totalSpent: 1680, visits: 12, lastVisit: '2026-10-30', tags: ['久未到店'] },
  { id: 'cu8', name: '草鱼终结者', phone: '13800000006', level: '金卡', totalSpent: 5400, visits: 29, lastVisit: '2026-11-25', tags: ['常客'] }
];

// ---------- 放鱼记录 ----------
// cost = weight（斤）× unitPrice（元/斤），由商户录入；supplier 为供应商
const stocking = [
  { id: 'st1', venueId: 'v1', venueName: '青龙湖钓场', pondId: 'v1p1', pondName: '一号塘', date: '2026-11-20', fish: '鲤鱼', qty: 120, weight: 500, unitPrice: 5, cost: 2500, supplier: '集美水产养殖场' },
  { id: 'st2', venueId: 'v1', venueName: '青龙湖钓场', pondId: 'v1p2', pondName: '二号塘', date: '2026-11-22', fish: '鲫鱼', qty: 300, weight: 200, unitPrice: 6, cost: 1200, supplier: '集美水产养殖场' },
  { id: 'st3', venueId: 'v1', venueName: '青龙湖钓场', pondId: 'v1p1', pondName: '一号塘', date: '2026-11-25', fish: '草鱼', qty: 80, weight: 400, unitPrice: 5.5, cost: 2200, supplier: '同安渔业合作社' },
  { id: 'st4', venueId: 'v2', venueName: '云水间垂钓园', pondId: 'v2p1', pondName: '一号塘', date: '2026-11-21', fish: '草鱼', qty: 60, weight: 300, unitPrice: 5, cost: 1500, supplier: '同安渔业合作社' },
  { id: 'st5', venueId: 'v2', venueName: '云水间垂钓园', pondId: 'v2p2', pondName: '二号塘', date: '2026-11-24', fish: '鲫鱼', qty: 250, weight: 150, unitPrice: 6, cost: 900, supplier: '集美水产养殖场' },
  { id: 'st6', venueId: 'v3', venueName: '金鳞湖生态钓场', pondId: 'v3p1', pondName: '一号塘', date: '2026-11-23', fish: '鲤鱼', qty: 100, weight: 600, unitPrice: 6, cost: 3600, supplier: '宝安水产批发市场' },
  { id: 'st7', venueId: 'v6', venueName: '白鹭洲竞技钓场', pondId: 'v6p1', pondName: '竞技一号塘', date: '2026-11-19', fish: '鲫鱼', qty: 400, weight: 250, unitPrice: 6, cost: 1500, supplier: '余杭渔业公司' },
  { id: 'st8', venueId: 'v1', venueName: '青龙湖钓场', pondId: 'v1p2', pondName: '二号塘', date: '2026-12-10', fish: '鲤鱼', qty: 120, weight: 500, unitPrice: 5, cost: 2500, supplier: '集美水产养殖场' }
];

// ---------- 经营账本 ----------
// kind：收入/支出；经营结余按录入数据统计，不等于财务报表或纳税利润
const ledger = [
  { id: 'le1', date: '2026-11-28', kind: '收入', category: '钓位收入', amount: 2860, note: '今日钓位、场次收入' },
  { id: 'le2', date: '2026-11-28', kind: '收入', category: '会员消费', amount: 640, note: '会员充值与消费' },
  { id: 'le3', date: '2026-11-28', kind: '收入', category: '渔具销售', amount: 360, note: '饵料、鱼线销售' },
  { id: 'le4', date: '2026-11-28', kind: '支出', category: '放鱼成本', amount: 1250, note: '二号塘补鱼200斤' },
  { id: 'le5', date: '2026-11-28', kind: '支出', category: '饲料鱼药', amount: 180, note: '鱼塘饲料' },
  { id: 'le6', date: '2026-11-27', kind: '收入', category: '钓位收入', amount: 3120, note: '今日钓位、场次收入' },
  { id: 'le7', date: '2026-11-27', kind: '收入', category: '餐饮收入', amount: 420, note: '农家饭、茶水' },
  { id: 'le8', date: '2026-11-27', kind: '支出', category: '员工工资', amount: 900, note: '收银员日薪' },
  { id: 'le9', date: '2026-11-27', kind: '支出', category: '水电费用', amount: 260, note: '水泵、照明电费' },
  { id: 'le10', date: '2026-11-26', kind: '收入', category: '钓位收入', amount: 2540, note: '今日钓位、场次收入' },
  { id: 'le11', date: '2026-11-26', kind: '收入', category: '会员消费', amount: 520, note: '会员消费' },
  { id: 'le12', date: '2026-11-26', kind: '支出', category: '放鱼成本', amount: 2200, note: '一号塘放草鱼400斤' },
  { id: 'le13', date: '2026-11-25', kind: '收入', category: '钓位收入', amount: 2980, note: '今日钓位、场次收入' },
  { id: 'le14', date: '2026-11-25', kind: '支出', category: '维修支出', amount: 340, note: '遮阳棚维修' }
];

// ---------- 员工 ----------
// role：收银员/管理员/普通员工
const staff = [
  { id: 'sf1', name: '阿明', role: '收银员', phone: '13900000001', venueId: 'v1', venueName: '青龙湖钓场' },
  { id: 'sf2', name: '小芳', role: '管理员', phone: '13900000002', venueId: 'v1', venueName: '青龙湖钓场' },
  { id: 'sf3', name: '老张', role: '普通员工', phone: '13900000003', venueId: 'v1', venueName: '青龙湖钓场' },
  { id: 'sf4', name: '阿强', role: '收银员', phone: '13900000004', venueId: 'v2', venueName: '云水间垂钓园' },
  { id: 'sf5', name: '小李', role: '普通员工', phone: '13900000005', venueId: 'v3', venueName: '金鳞湖生态钓场' }
];

// ---------- 商城商品（商品是其次的，保持基础功能；第一版仅到店自提） ----------
const products = [
  { id: 'g1', name: '龙纹鲤4.5米台钓竿', category: '鱼竿', price: 299, origin: 399, sales: 1280, rating: 4.9, color: '#8E44AD', emoji: '🎣', stock: 56, venueId: 'v1', desc: '高碳素台钓竿，28调，腰力强劲，适合鲫鱼鲤鱼综合垂钓，轻量手感好。', specs: [{ k: '长度', v: '4.5米' }, { k: '调性', v: '28调' }, { k: '重量', v: '118g' }] },
  { id: 'g2', name: '玄武岩6.3米综合竿', category: '鱼竿', price: 459, origin: 599, sales: 860, rating: 4.8, color: '#6C3483', emoji: '🎣', stock: 34, venueId: 'v3', desc: '6.3米大物综合竿，37调偏硬，专攻草鱼青鱼等大个体鱼种，久钓不累。', specs: [{ k: '长度', v: '6.3米' }, { k: '调性', v: '37调' }, { k: '重量', v: '196g' }] },
  { id: 'g3', name: '大力马PE编织线 100米', category: '鱼线', price: 59, origin: 89, sales: 2450, rating: 4.9, color: '#2E86C1', emoji: '🧵', stock: 210, venueId: 'v1', desc: '8编大力马PE线，拉力强、切水快，路亚、海钓通用，耐磨不涨号。', specs: [{ k: '长度', v: '100米' }, { k: '号数', v: '2.0#' }, { k: '拉力', v: '15kg' }] },
  { id: 'g4', name: '尼龙主线套装 2.0#', category: '鱼线', price: 39, origin: 59, sales: 1890, rating: 4.7, color: '#1A5276', emoji: '🧵', stock: 180, venueId: 'v1', desc: '高柔韧尼龙主线，含主线、子线、太空豆全套，台钓新手直接上手。', specs: [{ k: '号数', v: '2.0#' }, { k: '长度', v: '50米' }, { k: '套装', v: '主线+子线+配件' }] },
  { id: 'g5', name: '腥香鲫鱼饵料 500g', category: '鱼饵', price: 25, origin: 35, sales: 5200, rating: 4.9, color: '#C96A2B', emoji: '🐛', stock: 320, venueId: 'v1', desc: '腥香型鲫鱼饵，状态好、雾化均匀，冬春季节钓鲫鱼首选，钓友口碑款。', specs: [{ k: '重量', v: '500g' }, { k: '味型', v: '腥香' }, { k: '适用', v: '鲫鱼、鲤鱼' }] },
  { id: 'g6', name: '玉米颗粒打窝料 2kg', category: '鱼饵', price: 32, origin: 45, sales: 3100, rating: 4.8, color: '#B7950B', emoji: '🌽', stock: 150, venueId: 'v3', desc: '发酵玉米颗粒打窝料，留鱼久、诱鱼快，草鱼鲤鱼通杀，黑坑野钓都好用。', specs: [{ k: '重量', v: '2kg' }, { k: '味型', v: '发酵甜香' }, { k: '适用', v: '草鱼、鲤鱼' }] },
  { id: 'g7', name: '红虫颗粒饵', category: '鱼饵', price: 18, origin: 28, sales: 4100, rating: 4.7, color: '#B03A2E', emoji: '🐛', stock: 260, venueId: 'v1', desc: '红虫颗粒饵，腥味浓郁，冬季钓鲫鱼神器，挂钩方便不脏手。', specs: [{ k: '重量', v: '300g' }, { k: '味型', v: '腥' }, { k: '适用', v: '鲫鱼' }] },
  { id: 'g8', name: '多功能钓箱 32L', category: '钓箱', price: 268, origin: 358, sales: 940, rating: 4.8, color: '#117864', emoji: '🧰', stock: 42, venueId: 'v6', desc: '32L多功能钓箱，可坐可装，带炮台架和伞架，承重150kg，台钓标配。', specs: [{ k: '容量', v: '32L' }, { k: '承重', v: '150kg' }, { k: '配件', v: '炮台架+伞架' }] },
  { id: 'g9', name: '轻便钓椅+钓箱一体', category: '钓箱', price: 199, origin: 269, sales: 720, rating: 4.6, color: '#6C3483', emoji: '🪑', stock: 38, venueId: 'v2', desc: '钓椅钓箱二合一，折叠便携，野钓出行的好搭档，坐着舒服装得也多。', specs: [{ k: '重量', v: '3.2kg' }, { k: '承重', v: '120kg' }, { k: '折叠', v: '可折叠' }] },
  { id: 'g10', name: '夜钓灯 超亮LED', category: '配件', price: 89, origin: 129, sales: 1650, rating: 4.8, color: '#1A5276', emoji: '🔦', stock: 96, venueId: 'v7', desc: '超亮LED夜钓灯，三档调光，续航12小时，照亮浮漂不惊鱼，夜钓必备。', specs: [{ k: '亮度', v: '800流明' }, { k: '续航', v: '12小时' }, { k: '档位', v: '三档调光' }] },
  { id: 'g11', name: '浮漂套装 3支', category: '配件', price: 45, origin: 68, sales: 2300, rating: 4.7, color: '#2E86C1', emoji: '🎯', stock: 140, venueId: 'v1', desc: '纳米浮漂套装，吃铅1.5g/2.0g/2.5g各一支，灵敏度高，鲫鱼鲤鱼通用。', specs: [{ k: '数量', v: '3支' }, { k: '吃铅', v: '1.5/2.0/2.5g' }, { k: '材质', v: '纳米' }] },
  { id: 'g12', name: '鱼护网 大号 3米', category: '配件', price: 68, origin: 98, sales: 1180, rating: 4.8, color: '#0F5F5C', emoji: '🥅', stock: 75, venueId: 'v1', desc: '大号鱼护网，3米长防挂涂层，鱼儿存活率高，黑坑野钓都能用。', specs: [{ k: '长度', v: '3米' }, { k: '口径', v: '45cm' }, { k: '材质', v: '防挂涂层网' }] }
];

// ---------- 商品订单 ----------
// status 与预约订单一致：待付款/线下已付款/待核销/已完成/已取消
const orders = [
  { id: 'DYQ20261120001', productId: 'g1', productName: '龙纹鲤4.5米台钓竿', buyer: '老王爱钓鱼', qty: 1, amount: 299, status: '待核销', date: '2026-11-20' },
  { id: 'DYQ20261121002', productId: 'g8', productName: '多功能钓箱 32L', buyer: '夜钓小王子', qty: 1, amount: 268, status: '线下已付款', date: '2026-11-21' },
  { id: 'DYQ20261122003', productId: 'g5', productName: '腥香鲫鱼饵料 500g', buyer: '爆护小能手', qty: 2, amount: 50, status: '已完成', date: '2026-11-22' },
  { id: 'DYQ20261123004', productId: 'g10', productName: '夜钓灯 超亮LED', buyer: '钓鲫小仙女', qty: 1, amount: 89, status: '待付款', date: '2026-11-23' },
  { id: 'DYQ20261124005', productId: 'g3', productName: '大力马PE编织线 100米', buyer: '台钓老炮儿', qty: 1, amount: 59, status: '线下已付款', date: '2026-11-24' },
  { id: 'DYQ20261125006', productId: 'g2', productName: '玄武岩6.3米综合竿', buyer: '湖畔老李', qty: 1, amount: 459, status: '待核销', date: '2026-11-25' }
];

// ---------- 潮汐表（v2.4：东莞金泰花园在前，默认站） ----------
// 东莞金泰花园 12月3日：lao 2026-12-03 发来的潮汐 App 截图原文——
//   干潮 1:30 1.5米、满潮 7:00 2.3米、干潮 15:00 1.2米、满潮 21:50 2.4米，
//   0:00 潮高 1.7米、23:59 潮高 2.0米，农历廿五、小潮(死汛)、星期四；
//   当日实况行（截图 14:30）：28°C、湿度 52.0%、多云、可见 19.31km、
//   气压 1018hPa、辐射 551.4、浪 0.0米、东风 5.42km/h 2级、风向 120.31°。
// 12月4–9日：演示推算（非实测）——满/干潮时刻按半日潮约 +50 分钟/日推后，
//   潮差随小潮→中潮→大潮放大；农历、潮汛类型取自截图的 7 天潮汛条。
//   和风 KEY 配好、真数据接通后，这些演示日会被实时数据替换。
// station：和风潮汐站 LocationID（如 P66981），KEY 注册后用 GeoAPI 按经纬度
//   查最近潮汐站填入；为空时不请求接口，只显示演示数据。
// 厦门港 / 深圳大鹏 / 青岛：沿用原来的 2 天演示数据（无农历、潮汛和实况天气）。
const tides = [
  { port: '东莞金泰花园', station: '', days: [
    { date: '12月3日', fullDate: '2026-12-03', weekday: '周四', lunar: '廿五', tideType: '小潮(死汛)',
      high: [{ time: '7:00', height: 2.3 }, { time: '21:50', height: 2.4 }],
      low: [{ time: '1:30', height: 1.5 }, { time: '15:00', height: 1.2 }],
      startHeight: 1.7, endHeight: 2.0,
      weather: { temp: 28, humidity: 52, cond: '多云', wind: '东风', windSpeed: '5.42km/h', level: '2级', windDir: '120.31°', wave: 0.0, visibility: '19.31km', pressure: 1018, radiation: 551.4 } },
    { date: '12月4日', fullDate: '2026-12-04', weekday: '周五', lunar: '廿六', tideType: '小潮(死汛)',
      high: [{ time: '7:50', height: 2.4 }, { time: '22:40', height: 2.5 }],
      low: [{ time: '2:20', height: 1.4 }, { time: '15:50', height: 1.1 }],
      startHeight: 1.6, endHeight: 2.1,
      weather: { temp: 27, humidity: 55, cond: '多云', wind: '东南风', windSpeed: '4.8km/h', level: '2级', windDir: '135°', wave: 0.1, visibility: '18km', pressure: 1017, radiation: 520 } },
    { date: '12月5日', fullDate: '2026-12-05', weekday: '周六', lunar: '廿七', tideType: '中潮(死汛)',
      high: [{ time: '8:40', height: 2.5 }, { time: '23:30', height: 2.6 }],
      low: [{ time: '3:10', height: 1.3 }, { time: '16:40', height: 1.0 }],
      startHeight: 1.5, endHeight: 2.2,
      weather: { temp: 26, humidity: 58, cond: '多云', wind: '东风', windSpeed: '5.1km/h', level: '2级', windDir: '90°', wave: 0.1, visibility: '17km', pressure: 1016, radiation: 480 } },
    { date: '12月6日', fullDate: '2026-12-06', weekday: '周日', lunar: '廿八', tideType: '中潮(死汛)',
      high: [{ time: '0:20', height: 2.7 }, { time: '10:20', height: 2.7 }],
      low: [{ time: '4:50', height: 1.2 }, { time: '17:20', height: 0.9 }],
      startHeight: 2.2, endHeight: 2.4,
      weather: { temp: 25, humidity: 60, cond: '阴', wind: '东北风', windSpeed: '6.0km/h', level: '3级', windDir: '45°', wave: 0.2, visibility: '15km', pressure: 1014, radiation: 320 } },
    { date: '12月7日', fullDate: '2026-12-07', weekday: '周一', lunar: '廿九', tideType: '中潮(活汛)',
      high: [{ time: '11:10', height: 2.8 }],
      low: [{ time: '5:40', height: 1.1 }, { time: '18:10', height: 0.8 }],
      startHeight: 2.4, endHeight: 2.5,
      weather: { temp: 24, humidity: 62, cond: '小雨', wind: '北风', windSpeed: '6.5km/h', level: '3级', windDir: '0°', wave: 0.3, visibility: '12km', pressure: 1012, radiation: 210 } },
    { date: '12月8日', fullDate: '2026-12-08', weekday: '周二', lunar: '三十', tideType: '中潮(活汛)',
      high: [{ time: '0:50', height: 2.9 }, { time: '12:00', height: 2.9 }],
      low: [{ time: '6:30', height: 1.0 }, { time: '19:00', height: 0.7 }],
      startHeight: 2.5, endHeight: 2.6,
      weather: { temp: 25, humidity: 58, cond: '多云', wind: '东北风', windSpeed: '5.5km/h', level: '2级', windDir: '45°', wave: 0.1, visibility: '16km', pressure: 1015, radiation: 420 } },
    { date: '12月9日', fullDate: '2026-12-09', weekday: '周三', lunar: '初一', tideType: '大潮(活汛)',
      high: [{ time: '1:00', height: 2.9 }, { time: '12:50', height: 3.0 }],
      low: [{ time: '7:20', height: 0.9 }, { time: '19:50', height: 0.6 }],
      startHeight: 2.6, endHeight: 2.7,
      weather: { temp: 27, humidity: 55, cond: '晴', wind: '东风', windSpeed: '4.5km/h', level: '2级', windDir: '90°', wave: 0.0, visibility: '19km', pressure: 1017, radiation: 540 } }
  ] },
  { port: '厦门港', station: '', days: [
    { date: '11月28日', fullDate: '2026-11-28', weekday: '周五', high: [{ time: '03:24', height: 4.2 }, { time: '15:47', height: 4.5 }], low: [{ time: '09:36', height: 0.8 }, { time: '22:05', height: 0.6 }] },
    { date: '11月29日', fullDate: '2026-11-29', weekday: '周六', high: [{ time: '04:12', height: 4.4 }, { time: '16:31', height: 4.6 }], low: [{ time: '10:18', height: 0.7 }, { time: '22:52', height: 0.5 }] }
  ] },
  { port: '深圳大鹏', station: '', days: [
    { date: '11月28日', fullDate: '2026-11-28', weekday: '周五', high: [{ time: '04:05', height: 1.8 }, { time: '16:22', height: 1.9 }], low: [{ time: '10:11', height: 0.4 }, { time: '22:38', height: 0.3 }] },
    { date: '11月29日', fullDate: '2026-11-29', weekday: '周六', high: [{ time: '04:51', height: 1.9 }, { time: '17:08', height: 2.0 }], low: [{ time: '10:57', height: 0.4 }, { time: '23:21', height: 0.3 }] }
  ] },
  { port: '青岛', station: '', days: [
    { date: '11月28日', fullDate: '2026-11-28', weekday: '周五', high: [{ time: '02:48', height: 3.6 }, { time: '15:12', height: 3.8 }], low: [{ time: '08:55', height: 0.9 }, { time: '21:33', height: 0.7 }] },
    { date: '11月29日', fullDate: '2026-11-29', weekday: '周六', high: [{ time: '03:36', height: 3.7 }, { time: '16:02', height: 3.9 }], low: [{ time: '09:42', height: 0.8 }, { time: '22:19', height: 0.6 }] }
  ] }
];

// ---------- 天气预报（7 天，各城市气温微调） ----------
const weatherBase = [
  { date: '11月28日', weekday: '周五', cond: '晴', icon: '☀️', high: 24, low: 16, wind: '东南风', level: '3级', pressure: 1016, index: 92 },
  { date: '11月29日', weekday: '周六', cond: '多云', icon: '⛅', high: 23, low: 15, wind: '东风', level: '2级', pressure: 1014, index: 85 },
  { date: '11月30日', weekday: '周日', cond: '多云', icon: '⛅', high: 22, low: 14, wind: '东北风', level: '3级', pressure: 1012, index: 78 },
  { date: '12月1日', weekday: '周一', cond: '小雨', icon: '🌧️', high: 19, low: 13, wind: '北风', level: '4级', pressure: 1008, index: 55 },
  { date: '12月2日', weekday: '周二', cond: '阴', icon: '☁️', high: 20, low: 12, wind: '北风', level: '2级', pressure: 1010, index: 62 },
  { date: '12月3日', weekday: '周三', cond: '晴', icon: '☀️', high: 23, low: 14, wind: '东南风', level: '2级', pressure: 1015, index: 88 },
  { date: '12月4日', weekday: '周四', cond: '晴', icon: '☀️', high: 25, low: 16, wind: '南风', level: '3级', pressure: 1017, index: 94 }
];
const weatherCities = ['厦门', '深圳', '青岛', '杭州', '武汉'];
const weather = {
  '厦门': weatherBase,
  '深圳': weatherBase.map(function (d) { return Object.assign({}, d, { high: d.high + 2, low: d.low + 2 }); }),
  '青岛': weatherBase.map(function (d) { return Object.assign({}, d, { high: d.high - 6, low: d.low - 6 }); }),
  '杭州': weatherBase.map(function (d) { return Object.assign({}, d, { high: d.high - 2, low: d.low - 2 }); }),
  '武汉': weatherBase.map(function (d) { return Object.assign({}, d, { high: d.high - 1, low: d.low - 1 }); })
};

// ---------- 好友 ----------
const friends = [
  { id: 'u2', name: '老王爱钓鱼', avatarColor: '#C96A2B', emoji: '🐟', online: true, lastMsg: '明天青龙湖走起？', unread: 2 },
  { id: 'u3', name: '夜钓小王子', avatarColor: '#3B4A8C', emoji: '🌙', online: false, lastMsg: '昨晚夜钓爆护了', unread: 0 },
  { id: 'u4', name: '渔乐圈阿强', avatarColor: '#2E7D32', emoji: '💪', online: true, lastMsg: '饵料配方发你了', unread: 1 },
  { id: 'u5', name: '湖畔老李', avatarColor: '#8E44AD', emoji: '🎏', online: false, lastMsg: '周末比赛报名没？', unread: 0 },
  { id: 'u6', name: '爆护小能手', avatarColor: '#B03A2E', emoji: '🏆', online: true, lastMsg: '哈哈哈', unread: 0 },
  { id: 'u7', name: '钓鲫小仙女', avatarColor: '#D63384', emoji: '🧜‍♀️', online: true, lastMsg: '新买的竿到了', unread: 3 },
  { id: 'u8', name: '台钓老炮儿', avatarColor: '#6C3483', emoji: '🎯', online: false, lastMsg: '下次一起去金鳞湖', unread: 0 },
  { id: 'u9', name: '城市夜钓客', avatarColor: '#1A5276', emoji: '🌃', online: false, lastMsg: '在吗', unread: 0 }
];

// ---------- 私信记录 ----------
const chatData = {
  'u2': [
    { from: 'friend', text: '老陈，明天青龙湖走起？听说A区出鱼很好', ts: Date.now() - 3600000 },
    { from: 'me', text: '走！早上五点钓场门口见', ts: Date.now() - 3500000 },
    { from: 'friend', text: '行，我带上新开的饵料', ts: Date.now() - 3400000 }
  ],
  'u4': [
    { from: 'friend', text: '陈哥，饵料配方发你了，照着配就行', ts: Date.now() - 7200000 },
    { from: 'me', text: '收到，谢了！明天就试试', ts: Date.now() - 7100000 }
  ],
  'u7': [
    { from: 'friend', text: '我新买的竿到了，周末一起去试竿呀', ts: Date.now() - 1800000 },
    { from: 'me', text: '好啊，去望江楼，顺便野餐', ts: Date.now() - 1700000 },
    { from: 'friend', text: '就这么定了！', ts: Date.now() - 1600000 }
  ]
};

// 私信自动回复（模拟对方回复）
const autoReplies = ['哈哈，收到！', '这个可以有', '明天见！', '我也正想说这个', '行，就这么定了', '你钓到大的记得拍照发圈'];

module.exports = {
  users: users,
  posts: posts,
  venues: venues,
  wildSpots: wildSpots,
  bookings: bookings,
  competitions: competitions,
  clubs: clubs,
  customers: customers,
  stocking: stocking,
  ledger: ledger,
  staff: staff,
  products: products,
  orders: orders,
  tides: tides,
  weather: weather,
  weatherCities: weatherCities,
  friends: friends,
  chatData: chatData,
  autoReplies: autoReplies
};
