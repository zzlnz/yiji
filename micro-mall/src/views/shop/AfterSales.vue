<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getMyAfterSales } from '@/api/shop'
import { formatPrice, afterSaleStatusText, afterSaleTypeText, formatTime } from '@/utils/format'
import PageState from '@/components/PageState.vue'

const route = useRoute()
const router = useRouter()

const tabs = [
  { label: '全部', status: '' },
  { label: '审核中', status: 'processing' },
  { label: '退款中', status: 'approved' },
  { label: '已完成', status: 'completed' },
  { label: '已拒绝', status: 'rejected' }
]
const active = ref(Math.max(0, tabs.findIndex(t => t.status === (route.query.status || ''))))
const list = ref([])
const page = ref(1)
const finished = ref(false)
const loading = ref(false)
const error = ref(false)

const load = async () => {
  loading.value = true
  try {
    const params = { page: page.value, pageSize: 10 }
    const st = tabs[active.value].status
    if (st) params.status = st
    const res = await getMyAfterSales(params)
    list.value = page.value === 1 ? res.list : list.value.concat(res.list)
    finished.value = list.value.length >= res.total
    page.value += 1
    error.value = false
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}
const reset = () => {
  page.value = 1; list.value = []; finished.value = false; error.value = false
  load()
}
const onTab = () => {
  router.replace({ query: tabs[active.value].status ? { status: tabs[active.value].status } : {} })
  reset()
}
</script>

<template>
  <div class="after-sales-page">
    <van-nav-bar title="我的售后" left-arrow fixed placeholder @click-left="router.back()" />
    <van-tabs v-model:active="active" sticky @change="onTab">
      <van-tab v-for="t in tabs" :key="t.label" :title="t.label" />
    </van-tabs>

    <van-list
      v-model:loading="loading"
      v-model:error="error"
      :finished="finished"
      :finished-text="list.length ? '没有更多了' : ''"
      error-text="加载失败，点击重试"
      @load="load"
    >
      <div v-if="loading && !list.length" class="skeleton-list">
        <van-skeleton v-for="n in 3" :key="n" title :row="2" />
      </div>
      <div v-else-if="!list.length" class="empty-wrap">
        <PageState type="empty" scene="aftersales" text="暂无售后记录" />
      </div>

      <div v-for="a in list" :key="a.id" class="card" @click="router.push(`/after-sale/${a.id}`)">
        <div class="card-head">
          <span class="order-no">售后单 #{{ a.id }}</span>
          <span class="status" :class="a.status">{{ afterSaleStatusText[a.status] || a.status }}</span>
        </div>
        <div class="goods" v-if="a.items?.length">
          <img v-for="it in a.items.slice(0, 3)" :key="it.product_id" :src="it.image" loading="lazy" />
          <div class="goods-info">
            <div class="g-name">{{ a.items[0].product_name }}</div>
            <div class="g-type">
              {{ afterSaleTypeText[a.type] || '售后' }} · 退款 {{ formatPrice(a.refund_amount) }}
            </div>
          </div>
        </div>
        <div class="card-foot">
          <span>申请时间：{{ formatTime(a.created_at) }}</span>
          <span class="arrow">查看详情 ›</span>
        </div>
      </div>
    </van-list>
  </div>
</template>

<style scoped>
.skeleton-list {
  padding: 12px;
}
.empty-wrap {
  padding-top: 80px;
}
.card {
  margin: 10px 12px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 12px;
  cursor: pointer;
}
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.order-no {
  font-size: 13px;
  color: var(--text-4);
}
.status {
  font-size: 13px;
  font-weight: 600;
}
.status.processing { color: var(--warning-deep); }
.status.approved { color: var(--brand); }
.status.completed { color: var(--success); }
.status.rejected { color: var(--text-5); }
.goods {
  display: flex;
  gap: 10px;
  align-items: center;
}
.goods img {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--fill-2);
}
.goods-info {
  flex: 1;
  min-width: 0;
}
.g-name {
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.g-type {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 4px;
}
.card-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 10px;
  font-size: 12px;
  color: var(--text-4);
}
.arrow {
  color: var(--brand);
}
</style>
