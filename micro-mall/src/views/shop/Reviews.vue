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
    <div v-if="loading" class="skeleton-list">
      <van-skeleton v-for="n in 3" :key="n" title :row="2" class="review-skeleton" />
    </div>
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!reviews.length" description="暂无评价，快去评价订单吧" action-text="去评价" @action="router.push('/orders?status=pending_review')" />
    <div v-else class="review-list stagger">
      <div v-for="(r, i) in reviews" :key="r.id" class="review-card" :style="{ '--i': i }">
        <div class="head">
          <img :src="r.productImage" :alt="r.productName" loading="lazy" />
          <div class="info">
            <div class="name">
              {{ r.productName }}
              <span v-if="Number(r.status) === 0" class="pending-tag">审核中</span>
            </div>
            <van-rate :model-value="r.rating" readonly :size="14" color="var(--brand)" void-color="var(--border-1)" />
          </div>
          <span class="time">{{ formatTime(r.created_at) }}</span>
        </div>
        <div class="content">{{ r.content || '用户未填写评价内容' }}</div>
        <div v-if="r.reply" class="reply">商家回复：{{ r.reply }}</div>
        <div class="order-no">订单号：{{ r.order_no }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.review-list {
  padding: 12px;
}
.skeleton-list {
  padding: 12px;
}
.review-skeleton {
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 12px;
  margin-bottom: 10px;
}
.review-card {
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 12px;
  margin-bottom: 10px;
}
.head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.head img {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--fill-2);
}
.info {
  flex: 1;
  min-width: 0;
}
.name {
  font-size: 14px;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.time {
  font-size: 11px;
  color: var(--text-5);
}
.content {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
  margin-top: 10px;
}
.order-no {
  font-size: 11px;
  color: var(--text-5);
  margin-top: 8px;
}
.pending-tag {
  display: inline-block;
  font-size: 10px;
  color: #fa8c16;
  border: 1px solid #fa8c16;
  border-radius: 3px;
  padding: 0 4px;
  margin-left: 6px;
  vertical-align: middle;
}
.reply {
  font-size: 12px;
  color: var(--brand);
  background: var(--fill-2);
  border-radius: var(--radius-sm);
  padding: 6px 8px;
  margin-top: 8px;
  line-height: 1.5;
}
</style>
