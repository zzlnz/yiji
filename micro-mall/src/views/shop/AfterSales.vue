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

    <header class="page-head">
      <p class="eyebrow">AFTER SALES / 售后</p>
      <h1 class="page-title">我的售后</h1>
    </header>

    <div class="tabs">
      <button
        v-for="(t, i) in tabs"
        :key="t.label"
        :class="{ active: active === i }"
        @click="active = i; onTab()"
      >{{ t.label }}</button>
    </div>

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
        <span class="empty-mark">↺</span>
        <p class="empty-title">暂无售后记录</p>
        <p class="empty-sub">如需退换，可在订单详情中发起申请。</p>
      </div>

      <article v-for="a in list" :key="a.id" class="card" @click="router.push(`/after-sale/${a.id}`)">
        <div class="card-head">
          <span class="order-no">NO. {{ a.id }}</span>
          <span class="status" :class="a.status">{{ afterSaleStatusText[a.status] || a.status }}</span>
        </div>
        <div class="goods" v-if="a.items?.length">
          <div class="media"><img :src="a.items[0].image" loading="lazy" /></div>
          <div class="goods-info">
            <p class="g-name">{{ a.items[0].product_name }}</p>
            <p class="g-type">{{ afterSaleTypeText[a.type] || '售后' }} · 退款 {{ formatPrice(a.refund_amount) }}</p>
          </div>
          <span class="arrow">›</span>
        </div>
        <div class="card-foot">
          <span>{{ formatTime(a.created_at) }}</span>
          <span>查看详情</span>
        </div>
      </article>
    </van-list>
  </div>
</template>

<style scoped>
.after-sales-page {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 32px;
}
.page-head {
  padding: 22px var(--gutter) 18px;
}
.eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.page-title {
  margin: 8px 0 0;
  font-family: var(--font-display);
  font-size: 32px;
  font-weight: 400;
  color: var(--text-1);
}
.tabs {
  display: flex;
  gap: 20px;
  padding: 0 var(--gutter);
  border-bottom: 1px solid var(--border-1);
  overflow-x: auto;
  scrollbar-width: none;
}
.tabs::-webkit-scrollbar { display: none; }
.tabs button {
  position: relative;
  flex: none;
  padding: 0 0 12px;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: .06em;
  color: var(--text-4);
  cursor: pointer;
}
.tabs button.active { color: var(--text-1); }
.tabs button.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 1.5px;
  background: var(--text-1);
}

.skeleton-list { padding: 16px var(--gutter); }
.card {
  margin: 0 var(--gutter);
  padding: 20px 0;
  border-bottom: 1px solid var(--border-1);
  cursor: pointer;
}
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 14px;
}
.order-no {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .06em;
  color: var(--text-4);
}
.status {
  font-size: 10px;
  letter-spacing: .08em;
}
.status.processing { color: var(--warning-deep); }
.status.approved { color: var(--brand-deep); }
.status.completed { color: var(--text-3); }
.status.rejected { color: var(--text-4); }
.goods {
  display: flex;
  align-items: center;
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
.goods-info { flex: 1; min-width: 0; }
.g-name {
  margin: 0;
  font-size: 14px;
  line-height: 1.4;
  color: var(--text-1);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.g-type {
  margin: 8px 0 0;
  font-size: 11px;
  color: var(--text-4);
}
.arrow {
  flex: none;
  font-size: 18px;
  color: var(--text-4);
}
.card-foot {
  display: flex;
  justify-content: space-between;
  margin-top: 14px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .04em;
  color: var(--text-4);
}

.empty-wrap {
  padding: 100px var(--gutter) 0;
  text-align: center;
}
.empty-mark {
  display: block;
  font-family: var(--font-display);
  font-size: 50px;
  line-height: 1;
  color: var(--brand);
}
.empty-title {
  margin: 20px 0 0;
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
</style>