const mock = require('../../../utils/mock.js');
const api = require('../../../utils/api.js');
const app = getApp();

function pad(n) { return (n < 10 ? '0' : '') + n; }

Page({
  data: {
    id: '',
    comp: null,
    locked: false,
    timerState: '未开始',
    elapsed: 0,
    timerText: '00:00',
    entryNames: [],
    scoreEntryIndex: 0,
    weight: '',
    count: '',
    maxSingle: '',
    photoAdded: false,
    scoredList: []
  },

  timerId: null,

  onLoad(options) {
    this.setData({ id: options.id || '' });
    this.loadComp();
  },

  onShow() {
    this.loadComp();
  },

  onUnload() {
    this.clearTimer();
  },

  onHide() {
    this.clearTimer();
  },

  clearTimer() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  },

  loadComp() {
    var all = (app.globalData.competitions && app.globalData.competitions.length)
      ? app.globalData.competitions : mock.competitions;
    var comp = null;
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === this.data.id) { comp = all[i]; break; }
    }
    if (!comp) return;
    var entryNames = (comp.entries || []).map(function (e) { return e.no + '号 ' + e.name; });
    var scoredList = (comp.scores || []).map(function (s) {
      var entry = null;
      (comp.entries || []).forEach(function (e) { if (e.id === s.entryId) entry = e; });
      return {
        entryId: s.entryId,
        name: entry ? entry.name : '未知选手',
        no: entry ? entry.no : '--',
        weight: s.weight,
        count: s.count,
        maxSingle: s.maxSingle,
        by: s.by,
        time: s.time
      };
    });
    this.setData({
      comp: comp,
      locked: comp.status === '已结束' || !!comp.scoresLocked,
      entryNames: entryNames,
      scoredList: scoredList
    });
  },

  onToggleCheckin(e) {
    var comp = this.data.comp;
    if (!comp) return;
    var entryId = e.currentTarget.dataset.id;
    (comp.entries || []).forEach(function (en) {
      if (en.id === entryId) en.checkedIn = !en.checkedIn;
    });
    app.saveData();
    this.loadComp();
    wx.showToast({ title: '签到状态已更新', icon: 'none' });
  },

  fmtTime(sec) {
    return pad(Math.floor(sec / 60)) + ':' + pad(sec % 60);
  },

  onTimerStart() {
    var that = this;
    if (this.data.timerState === '进行中') return;
    if (this.data.timerState === '已结束') {
      this.setData({ elapsed: 0, timerText: '00:00' });
    }
    this.clearTimer();
    this.setData({ timerState: '进行中' });
    this.timerId = setInterval(function () {
      var sec = that.data.elapsed + 1;
      that.setData({ elapsed: sec, timerText: that.fmtTime(sec) });
    }, 1000);
  },

  onTimerPause() {
    if (this.data.timerState !== '进行中') return;
    this.clearTimer();
    this.setData({ timerState: '已暂停' });
  },

  onTimerEnd() {
    this.clearTimer();
    this.setData({ timerState: '已结束' });
    wx.showToast({ title: '计时结束（演示）', icon: 'none' });
  },

  onScoreEntryChange(e) {
    this.setData({ scoreEntryIndex: Number(e.detail.value) });
  },

  onWeightInput(e) { this.setData({ weight: e.detail.value }); },
  onCountInput(e) { this.setData({ count: e.detail.value }); },
  onMaxSingleInput(e) { this.setData({ maxSingle: e.detail.value }); },

  onChoosePhoto() {
    var that = this;
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: function () {
        that.setData({ photoAdded: true });
        wx.showToast({ title: '照片已添加（演示）', icon: 'none' });
      },
      fail: function () {
        wx.showToast({ title: '照片已添加（演示）', icon: 'none' });
      }
    });
  },

  onSubmitScore() {
    var comp = this.data.comp;
    if (!comp) return;
    if (this.data.locked) {
      wx.showToast({ title: '成绩已锁定，不可修改', icon: 'none' });
      return;
    }
    var entries = comp.entries || [];
    if (!entries.length) {
      wx.showToast({ title: '暂无参赛选手', icon: 'none' });
      return;
    }
    var entry = entries[this.data.scoreEntryIndex];
    var weight = parseFloat(this.data.weight);
    if (!entry || isNaN(weight)) {
      wx.showToast({ title: '请选择选手并填写总重', icon: 'none' });
      return;
    }
    var now = new Date();
    var score = {
      entryId: entry.id,
      weight: weight,
      count: parseInt(this.data.count, 10) || 0,
      maxSingle: parseFloat(this.data.maxSingle) || 0,
      photo: '',
      by: '裁判老张',
      time: pad(now.getHours()) + ':' + pad(now.getMinutes())
    };
    // 先调服务端（成绩追加式留痕，详情只取每人最新一条，所以本地“替换旧成绩”仍成立）；
    // 失败回落本地保存。服务端时间是 UTC，显示仍用本地填表时间。
    var that = this;
    function saveLocal(serverScore) {
      var finalScore = serverScore || score;
      if (serverScore) finalScore.time = score.time;
      comp.scores = comp.scores || [];
      var replaced = false;
      for (var i = 0; i < comp.scores.length; i++) {
        if (comp.scores[i].entryId === entry.id) {
          comp.scores[i] = finalScore;
          replaced = true;
          break;
        }
      }
      if (!replaced) comp.scores.push(finalScore);
      app.saveData();
      that.setData({ weight: '', count: '', maxSingle: '', photoAdded: false });
      that.loadComp();
    }
    if (!api.USE_API) {
      saveLocal(null);
      wx.showToast({ title: '成绩已录入', icon: 'success' });
      return;
    }
    api.submitScore(comp.id, entry.id, score).then(function (serverScore) {
      saveLocal(serverScore);
      wx.showToast({ title: '成绩已同步到服务器', icon: 'success' });
    }, function () {
      saveLocal(null);
      wx.showToast({ title: '成绩已录入（仅本地，未同步）', icon: 'success' });
    });
  },

  goRanking() {
    wx.navigateTo({ url: '/pages/competition/ranking/ranking?id=' + this.data.id });
  }
});
