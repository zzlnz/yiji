<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMyReviews } from '@/api/shop'
import { formatTime } from '@/utils/format'

const router = useRouter()
const reviews = ref([])
const loading = ref(true)

onMounted(async () => {
  try {
    reviews.value = await getMyReviews()
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="reviews-page">
    <van-nav-bar title="我的评价" left-arrow fixed placeholder @click-left="router.back()" />
    <van-loading v-if="loading" class="loading" />
    <van-empty v-else-if="!reviews.length" description="暂无评价，快去评价订单吧" />
    <div v-else class="review-list">
      <div v-for="r in reviews" :key="r.id" class="review-card">
        <div class="head">
          <img :src="r.productImage" :alt="r.productName" />
          <div class="info">
            <div class="name">{{ r.productName }}</div>
            <van-rate :model-value="r.rating" readonly :size="14" color="#ee0a24" void-color="#ebedf0" />
          </div>
          <span class="time">{{ formatTime(r.created_at) }}</span>
        </div>
        <div class="content">{{ r.content || '用户未填写评价内容' }}</div>
        <div class="order-no">订单号：{{ r.order_no }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.review-list {
  padding: 12px;
}
.loading {
  margin: 60px auto;
}
.review-card {
  background: #fff;
  border-radius: 10px;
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
  border-radius: 6px;
  object-fit: cover;
  background: #f2f3f5;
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
  color: #c8c9cc;
}
.content {
  font-size: 13px;
  color: #323233;
  line-height: 1.6;
  margin-top: 10px;
}
.order-no {
  font-size: 11px;
  color: #c8c9cc;
  margin-top: 8px;
}
</style>
