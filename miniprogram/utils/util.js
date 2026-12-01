// 小工具函数

// 时间戳转友好显示：刚刚 / x分钟前 / x小时前 / x天前 / M月D日
function formatTime(ts) {
  var now = Date.now();
  var diff = now - ts;
  var min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return min + '分钟前';
  var h = Math.floor(min / 60);
  if (h < 24) return h + '小时前';
  var d = Math.floor(h / 24);
  if (d < 7) return d + '天前';
  var date = new Date(ts);
  return (date.getMonth() + 1) + '月' + date.getDate() + '日';
}

// 钓鱼指数（0-100分）转文字
function fishingIndexText(score) {
  if (score >= 90) return '极佳';
  if (score >= 75) return '良好';
  if (score >= 60) return '一般';
  return '较差';
}

// 内容可见范围：public（公开，默认）/ friends（仅好友可见）/ private（仅自己可见）
// 缺省 visibility 视为 public；好友关系以当前用户 u1 的好友列表为准
function canView(item, myId, friendIds) {
  var vis = (item && item.visibility) || 'public';
  if (vis === 'public') return true;
  if (item.userId === myId) return true;
  if (vis === 'friends') return (friendIds || []).indexOf(item.userId) >= 0;
  return false;
}

function visibilityLabel(vis) {
  if (vis === 'friends') return '好友可见';
  if (vis === 'private') return '仅自己可见';
  return '公开';
}

module.exports = {
  formatTime: formatTime,
  fishingIndexText: fishingIndexText,
  canView: canView,
  visibilityLabel: visibilityLabel
};
