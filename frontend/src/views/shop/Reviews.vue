<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMyReviews } from '@/api/shop'
import { formatTime } from '@/utils/format'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const reviews = ref([])
const loading = ref(true)
const error = ref(false)

const load = async () => {
  loading.value = true
  error.value = false
  try {
    reviews.value = await getMyReviews()
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="reviews-page">
    <van-nav-bar title="我的评价" left-arrow fixed placeholder @click-left="router.back()" />

    <header class="page-head">
      <p class="eyebrow">REVIEWS / 评价</p>
      <div class="head-row">
        <h1 class="page-title">我的评价</h1>
        <span v-if="reviews.length" class="count">{{ reviews.length }} 条</span>
      </div>
    </header>

    <div v-if="loading" class="skeleton-list">
      <van-skeleton v-for="n in 3" :key="n" title :row="2" class="review-skeleton" />
    </div>
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <div v-else-if="!reviews.length" class="empty">
      <span class="empty-mark">“</span>
      <p class="empty-title">暂无评价</p>
      <p class="empty-sub">订单完成后，写下你的穿着感受。</p>
      <button class="ghost-btn" @click="router.push('/orders?status=pending_review')">去评价</button>
    </div>
    <div v-else class="review-list stagger">
      <article v-for="(r, i) in reviews" :key="r.id" class="review-card" :style="{ '--i': i }">
        <div class="head">
          <div class="media"><img :src="r.productImage" :alt="r.productName" loading="lazy" /></div>
          <div class="info">
            <p class="name">
              {{ r.productName }}
              <span v-if="Number(r.status) === 0" class="pending-tag">审核中</span>
            </p>
            <van-rate :model-value="r.rating" readonly :size="11" color="var(--brand-deep)" void-color="var(--border-1)" />
            <p class="time">{{ formatTime(r.created_at) }}</p>
          </div>
        </div>
        <p class="content">{{ r.content || '用户未填写评价内容' }}</p>
        <p v-if="r.reply" class="reply">商家回复 · {{ r.reply }}</p>
        <p class="order-no">NO. {{ r.order_no }}</p>
      </article>
    </div>
  </div>
</template>

<style scoped>
.reviews-page {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 32px;
}
.page-head {
  position: relative;
  padding: 22px var(--gutter) 18px;
}
.page-head::after {
  content: '';
  position: absolute;
  left: var(--gutter);
  right: var(--gutter);
  bottom: 0;
  height: 1px;
  background: var(--border-1);
}
.eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.head-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 8px;
}
.page-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 32px;
  font-weight: 400;
  color: var(--text-1);
}
.count {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-4);
}
.skeleton-list { padding: 16px var(--gutter); }
.review-skeleton { background: transparent; padding: 12px 0; }

.review-list { padding: 0 var(--gutter); }
.review-card {
  padding: 22px 0;
  border-bottom: 1px solid var(--border-1);
}
.head {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}
.media {
  width: 64px;
  height: 80px;
  flex: none;
  overflow: hidden;
  background: var(--fill-2);
}
.media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.info { flex: 1; min-width: 0; }
.name {
  margin: 0 0 6px;
  font-size: 13px;
  line-height: 1.4;
  color: var(--text-1);
}
.pending-tag {
  display: inline-block;
  font-size: 9px;
  letter-spacing: .06em;
  color: var(--brand-deep);
  border: 1px solid var(--brand-soft);
  padding: 1px 4px;
  margin-left: 5px;
  vertical-align: 1px;
}
.time {
  margin: 6px 0 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .04em;
  color: var(--text-4);
}
.content {
  margin: 14px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-2);
}
.reply {
  margin: 10px 0 0;
  padding: 10px 12px;
  background: var(--fill-2);
  border-left: 1px solid var(--brand);
  font-size: 11px;
  line-height: 1.6;
  color: var(--text-3);
}
.order-no {
  margin: 10px 0 0;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .06em;
  color: var(--text-4);
}

.empty {
  padding: 90px var(--gutter) 0;
  text-align: center;
}
.empty-mark {
  display: block;
  font-family: var(--font-display);
  font-size: 64px;
  line-height: .8;
  color: var(--brand);
}
.empty-title {
  margin: 22px 0 0;
  font-family: var(--font-display);
  font-size: 22px;
  color: var(--text-1);
}
.empty-sub {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: var(--text-4);
}
.ghost-btn {
  height: 46px;
  padding: 0 30px;
  margin-top: 24px;
  border: 1px solid var(--border-2);
  background: transparent;
  color: var(--text-1);
  font-family: inherit;
  font-size: 12px;
  border-radius: 0;
  cursor: pointer;
}
</style>
