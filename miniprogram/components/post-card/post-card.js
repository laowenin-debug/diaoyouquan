const util = require('../../utils/util.js');

Component({
  properties: {
    post: {
      type: Object,
      value: {}
    }
  },

  methods: {
    // 点赞（catchtap 阻止冒泡到卡片）
    onLikeTap() {
      this.triggerEvent('like', { id: this.data.post.id });
    },

    // 评论
    onCommentTap() {
      this.triggerEvent('comment', { id: this.data.post.id });
    },

    // 点图片放大（catchtap 阻止冒泡到卡片 onCardTap）：只放大 type==='file' 的实拍图，
    // 当前图 + 该动态的全部实拍图；emoji 占位图不是图片地址，wx.previewImage 打不开，不接线。
    onImageTap(e) {
      var images = (this.data.post && this.data.post.images) || [];
      var urls = images.filter(function (img) {
        return img && img.type === 'file' && img.value;
      }).map(function (img) { return img.value; });
      util.previewImages(e.currentTarget.dataset.src, urls);
    },

    // 点卡片其他区域：查看全文
    onCardTap() {
      this.triggerEvent('tap', { id: this.data.post.id });
    }
  }
});
