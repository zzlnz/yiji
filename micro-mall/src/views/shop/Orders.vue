<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { getOrders, cancelOrder, receiveOrder } from '@/api/shop'
import { formatPrice, orderStatusText, formatTime, formatSku } from '@/utils/format'
import OrderActions from '@/components/OrderActions.vue'
import PageState from '@/components/PageState.vue'

const route = useRoute()
const router = useRouter()
const actions = ref(null)

const tabs = [
  { label: '全部', status: '' },
  { label: '待付款', status: 'pending_payment' },
  { label: '待收货', status: 'pending_receipt' },
  { label: '待评价', status: 'pending_review' },
  { label: '售后', status: 'after_sale' }
]
const active = ref(Math.max(0, tabs.findIndex(t => t.status === (route.query.status || ''))))
const searchKw = ref('')
const orders = ref([])
const page = ref(1)
const finished = ref(false)
const listLoading = ref(false)
const listError = ref(false)

// van-list 触底加载；失败时 error-text 点击重试（页码未前进，重试即续载）
const onLoad = async () => {
  listLoading.value = true
  try {
    const params = { page: page.value, pageSize: 10 }
    const st = tabs[active.value].status
    if (st) params.status = st
    const kw = searchKw.value.trim()
    if (kw) params.keyword = kw
    const res = await getOrders(params)
    orders.value = page.value === 1 ? res.list : orders.value.concat(res.list)
    finished.value = orders.value.length >= res.total
    page.value += 1
    listError.value = false
  } catch {
    listError.value = true
  } finally {
    listLoading.value = false
  }
}

const refreshing = ref(false)

const resetAndLoad = () => {
  page.value = 1
  orders.value = []
  finished.value = false
  listError.value = false
  return onLoad()
}

const onRefresh = async () => {
  await resetAndLoad()
  refreshing.value = false
  showToast('已刷新')
}

const onTabChange = () => {
  router.replace({ query: tabs[active.value].status ? { status: tabs[active.value].status } : {} })
  resetAndLoad()
}

const onCancel = async order => {
  try {
    await showConfirmDialog({ title: '取消订单', message: '确定取消该订单吗？库存将退回。' })
  } catch { return }
  try {
    await cancelOrder(order.id)
    showToast('订单已取消')
    resetAndLoad()
  } catch (e) { showToast(e.message) }
}

const onReceive = async order => {
  try {
    await showConfirmDialog({ title: '确认收货', message: '请确认已收到商品。' })
  } catch { return }
  try {
    await receiveOrder(order.id)
    showToast('已确认收货')
    resetAndLoad()
  } catch (e) { showToast(e.message) }
}

// 左滑快捷操作：复制订单号
const copyOrderNo = async order => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(order.order_no)
    } else {
      const ta = document.createElement('textarea')
      ta.value = order.order_no
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    showToast('订单号已复制')
  } catch {
    showToast('复制失败')
  }
}
</script>

<template>
  <div class="orders-page">
    <van-nav-bar title="我的订单" left-arrow fixed placeholder @click-left="router.back()" />
    <van-tabs v-model:active="active" sticky @change="onTabChange">
      <van-tab v-for="t in tabs" :key="t.label" :title="t.label" />
    </van-tabs>
    <van-search
      v-model="searchKw"
      placeholder="搜索订单号 / 商品名"
      clearable
      @search="resetAndLoad"
      @clear="resetAndLoad"
    />

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
    <van-list
      v-model:loading="listLoading"
      v-model:error="listError"
      :finished="finished"
      :finished-text="orders.length ? '没有更多订单了' : ''"
      error-text="加载失败，点击重试"
      @load="onLoad"
    >
      <div v-if="listLoading && !orders.length" class="skeleton-list">
        <van-skeleton v-for="n in 3" :key="n" title :row="2" class="order-skeleton" />
      </div>
      <div class="order-list stagger">
        <van-swipe-cell v-for="(o, i) in orders" :key="o.id" class="swipe-row">
        <div class="order-card" :style="{ '--i': i }" @click="router.push(`/order/${o.id}`)">
          <div class="head">
            <span class="no">{{ o.order_no }}</span>
            <span class="status" :class="o.status">{{ orderStatusText[o.status] }}</span>
          </div>
          <div v-for="it in o.items" :key="it.id" class="item">
            <img :src="it.image" :alt="it.product_name" loading="lazy" />
            <div class="goods-info">
              <div class="name">{{ it.product_name }}</div>
              <div v-if="formatSku(it.sku_specs)" class="specs">{{ formatSku(it.sku_specs) }}</div>
            </div>
            <div class="qty">×{{ it.quantity }}</div>
          </div>
          <div class="foot">
            <span class="time">{{ formatTime(o.created_at) }}</span>
            <span class="total">合计 {{ formatPrice(o.total_amount) }}</span>
          </div>
          <div class="actions" @click.stop>
            <template v-if="o.status === 'pending_payment'">
              <van-button size="small" round plain @click="onCancel(o)">取消订单</van-button>
              <van-button size="small" round type="danger" @click="router.push(`/pay/${o.id}`)">去支付</van-button>
            </template>
            <template v-else-if="o.status === 'pending_receipt'">
              <van-button size="small" round plain @click="actions.openAfterSale(o)">申请售后</van-button>
              <van-button size="small" round type="danger" @click="onReceive(o)">确认收货</van-button>
            </template>
            <template v-else-if="o.status === 'pending_review'">
              <van-button size="small" round plain @click="actions.openAfterSale(o)">申请售后</van-button>
              <van-button size="small" round type="danger" @click="actions.openReview(o)">评价</van-button>
            </template>
            <template v-else-if="o.status === 'completed'">
              <van-button size="small" round plain @click="actions.openAfterSale(o)">申请售后</van-button>
              <van-button size="small" round plain @click="router.push(`/order/${o.id}`)">查看详情</van-button>
            </template>
            <van-button v-else size="small" round plain @click="router.push(`/order/${o.id}`)">查看详情</van-button>
          </div>
        </div>
        <template #right>
          <van-button square type="primary" plain class="swipe-btn" @click="copyOrderNo(o)">复制单号</van-button>
          <van-button square type="default" class="swipe-btn" @click="router.push(`/order/${o.id}`)">详情</van-button>
        </template>
        </van-swipe-cell>
      </div>
      <PageState
        v-if="finished && !orders.length && !listError"
        scene="orders"
        description="暂无相关订单"
        action-text="去逛逛"
        @action="router.push('/')"
      />
    </van-list>
    </van-pull-refresh>

    <OrderActions ref="actions" @done="resetAndLoad" />
  </div>
</template>

<style scoped>
.orders-page {
  padding-bottom: 16px;
}
.skeleton-list {
  padding: 12px;
}
.order-skeleton {
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 12px;
  margin-bottom: 10px;
}
.order-list {
  padding: 0 12px;
}
.swipe-row {
  margin-bottom: 10px;
  border-radius: var(--radius-lg);
  overflow: hidden;
}
.order-card {
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 12px;
  cursor: pointer;
}
.swipe-btn {
  height: 100%;
  min-width: 72px;
}
.head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-4);
  margin-bottom: 8px;
}
.status {
  font-weight: 600;
}
.status.pending_payment { color: var(--brand); }
.status.pending_receipt { color: var(--warning); }
.status.pending_review { color: var(--info); }
.status.after_sale { color: var(--warning-deep); }
.status.completed { color: var(--success); }
.status.cancelled { color: var(--text-5); }
.item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}
.item img {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--fill-2);
}
.item .goods-info {
  flex: 1;
  min-width: 0;
}
.item .name {
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.item .specs {
  font-size: 11px;
  color: var(--text-4);
  margin-top: 2px;
}
.item .qty {
  font-size: 12px;
  color: var(--text-4);
}
.foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-4);
}
.total {
  color: var(--text-2);
  font-size: 14px;
  font-weight: 600;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}
</style>
