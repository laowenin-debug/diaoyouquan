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

    // 点卡片其他区域：查看全文
    onCardTap() {
      this.triggerEvent('tap', { id: this.data.post.id });
    }
  }
});
