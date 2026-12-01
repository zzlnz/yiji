<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { getOrders, cancelOrder, receiveOrder } from '@/api/shop'
import { formatPrice, orderStatusText, formatTime } from '@/utils/format'
import OrderActions from '@/components/OrderActions.vue'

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
const orders = ref([])
const loading = ref(false)

const fetchOrders = async () => {
  loading.value = true
  try {
    orders.value = await getOrders(tabs[active.value].status ? { status: tabs[active.value].status } : {})
  } finally {
    loading.value = false
  }
}

const onTabChange = () => {
  router.replace({ query: tabs[active.value].status ? { status: tabs[active.value].status } : {} })
  fetchOrders()
}

const onCancel = async order => {
  try {
    await showConfirmDialog({ title: '取消订单', message: '确定取消该订单吗？库存将退回。' })
  } catch { return }
  try {
    await cancelOrder(order.id)
    showToast('订单已取消')
    fetchOrders()
  } catch (e) { showToast(e.message) }
}

const onReceive = async order => {
  try {
    await showConfirmDialog({ title: '确认收货', message: '请确认已收到商品。' })
  } catch { return }
  try {
    await receiveOrder(order.id)
    showToast('已确认收货')
    fetchOrders()
  } catch (e) { showToast(e.message) }
}

onMounted(fetchOrders)
</script>

<template>
  <div class="orders-page">
    <van-nav-bar title="我的订单" left-arrow fixed placeholder @click-left="router.back()" />
    <van-tabs v-model:active="active" sticky @change="onTabChange">
      <van-tab v-for="t in tabs" :key="t.label" :title="t.label" />
    </van-tabs>

    <van-loading v-if="loading" class="loading" />
    <van-empty v-else-if="!orders.length" description="暂无相关订单" />

    <div v-else class="order-list">
      <div v-for="o in orders" :key="o.id" class="order-card" @click="router.push(`/order/${o.id}`)">
        <div class="head">
          <span class="no">{{ o.order_no }}</span>
          <span class="status" :class="o.status">{{ orderStatusText[o.status] }}</span>
        </div>
        <div v-for="it in o.items" :key="it.id" class="item">
          <img :src="it.image" :alt="it.product_name" />
          <div class="name">{{ it.product_name }}</div>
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
    </div>

    <OrderActions ref="actions" @done="fetchOrders" />
  </div>
</template>

<style scoped>
.order-list {
  padding: 12px;
}
.loading {
  margin: 40px auto;
}
.order-card {
  background: #fff;
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 10px;
  cursor: pointer;
}
.head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #969799;
  margin-bottom: 8px;
}
.status {
  font-weight: 600;
}
.status.pending_payment { color: #ee0a24; }
.status.pending_receipt { color: #ff976a; }
.status.pending_review { color: #1989fa; }
.status.after_sale { color: #ed6a0c; }
.status.completed { color: #07c160; }
.status.cancelled { color: #c8c9cc; }
.item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}
.item img {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  object-fit: cover;
  background: #f2f3f5;
}
.item .name {
  flex: 1;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.item .qty {
  font-size: 12px;
  color: #969799;
}
.foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
  font-size: 12px;
  color: #969799;
}
.total {
  color: #323233;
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
