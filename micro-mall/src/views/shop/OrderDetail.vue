<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { getOrder, cancelOrder, receiveOrder } from '@/api/shop'
import { formatPrice, orderStatusText, formatTime } from '@/utils/format'
import OrderActions from '@/components/OrderActions.vue'

const route = useRoute()
const router = useRouter()
const order = ref(null)
const loading = ref(true)
const actions = ref(null)

const fetchOrder = async () => {
  order.value = await getOrder(route.params.id)
}

const onCancel = async () => {
  try {
    await showConfirmDialog({ title: '取消订单', message: '确定取消该订单吗？库存将退回。' })
  } catch { return }
  try {
    await cancelOrder(order.value.id)
    showToast('订单已取消')
    fetchOrder()
  } catch (e) { showToast(e.message) }
}

const onReceive = async () => {
  try {
    await showConfirmDialog({ title: '确认收货', message: '请确认已收到商品。' })
  } catch { return }
  try {
    await receiveOrder(order.value.id)
    showToast('已确认收货')
    fetchOrder()
  } catch (e) { showToast(e.message) }
}

onMounted(async () => {
  try {
    await fetchOrder()
  } catch (e) {
    showToast(e.message)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="order-detail">
    <van-nav-bar title="订单详情" left-arrow fixed placeholder @click-left="router.back()" />
    <van-loading v-if="loading" class="loading" />
    <template v-else-if="order">
      <div class="status-card" :class="order.status">
        <div class="status-text">{{ orderStatusText[order.status] }}</div>
        <div class="order-no">订单编号：{{ order.order_no }}</div>
      </div>

      <van-cell-group inset class="card">
        <van-cell title="收货人" :value="order.receiver" />
        <van-cell title="收货地址" :value="order.address" />
      </van-cell-group>

      <div class="goods-card">
        <div v-for="it in order.items" :key="it.id" class="goods-item" @click="router.push(`/product/${it.product_id}`)">
          <img :src="it.image" :alt="it.product_name" />
          <div class="info">
            <div class="name">{{ it.product_name }}</div>
            <div class="sub">{{ formatPrice(it.price) }} × {{ it.quantity }}</div>
          </div>
        </div>
        <van-cell title="订单总额" :value="formatPrice(order.total_amount)" />
      </div>

      <van-cell-group inset class="card" title="订单进度">
        <van-cell title="下单时间" :value="formatTime(order.created_at)" />
        <van-cell v-if="order.paid_at" title="支付时间" :value="formatTime(order.paid_at)" />
        <van-cell v-if="order.received_at" title="收货时间" :value="formatTime(order.received_at)" />
      </van-cell-group>

      <van-cell-group v-if="order.afterSale" inset class="card" title="售后信息">
        <van-cell title="申请原因" :value="order.afterSale.reason" />
        <van-cell title="处理状态" :value="order.afterSale.status === 'processing' ? '处理中' : '已退款'" />
        <van-cell title="退款金额" :value="formatPrice(order.afterSale.refund_amount)" />
        <van-cell title="申请时间" :value="formatTime(order.afterSale.created_at)" />
        <van-cell v-if="order.afterSale.handled_at" title="处理时间" :value="formatTime(order.afterSale.handled_at)" />
      </van-cell-group>

      <van-cell-group v-if="order.reviews?.length" inset class="card" title="我的评价">
        <div v-for="r in order.reviews" :key="r.id" class="review-item">
          <van-rate :model-value="r.rating" readonly :size="14" color="#ee0a24" void-color="#ebedf0" />
          <div class="review-content">{{ r.content || '用户未填写评价内容' }}</div>
          <div class="review-time">{{ formatTime(r.created_at) }}</div>
        </div>
      </van-cell-group>

      <div class="actions">
        <template v-if="order.status === 'pending_payment'">
          <van-button round plain @click="onCancel">取消订单</van-button>
          <van-button round type="danger" @click="router.push(`/pay/${order.id}`)">去支付</van-button>
        </template>
        <template v-else-if="order.status === 'pending_receipt'">
          <van-button round plain @click="actions.openAfterSale(order)">申请售后</van-button>
          <van-button round type="danger" @click="onReceive">确认收货</van-button>
        </template>
        <template v-else-if="order.status === 'pending_review'">
          <van-button round plain @click="actions.openAfterSale(order)">申请售后</van-button>
          <van-button round type="danger" @click="actions.openReview(order)">评价</van-button>
        </template>
        <van-button v-else-if="order.status === 'completed'" round plain @click="actions.openAfterSale(order)">
          申请售后
        </van-button>
      </div>

      <OrderActions ref="actions" @done="fetchOrder" />
    </template>
  </div>
</template>

<style scoped>
.order-detail {
  padding-bottom: 24px;
}
.loading {
  margin: 60px auto;
}
.status-card {
  margin: 12px;
  border-radius: 12px;
  padding: 20px 16px;
  color: #fff;
  background: linear-gradient(135deg, #ff6034, #ee0a24);
}
.status-card.completed { background: linear-gradient(135deg, #2bb673, #07c160); }
.status-card.cancelled { background: linear-gradient(135deg, #969799, #646566); }
.status-card.after_sale { background: linear-gradient(135deg, #ff976a, #ed6a0c); }
.status-text {
  font-size: 20px;
  font-weight: 700;
}
.order-no {
  font-size: 12px;
  opacity: 0.85;
  margin-top: 6px;
}
.card {
  margin-top: 12px;
}
.goods-card {
  background: #fff;
  border-radius: 8px;
  margin: 12px;
  overflow: hidden;
}
.goods-item {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid #f2f3f5;
  cursor: pointer;
}
.goods-item img {
  width: 64px;
  height: 64px;
  border-radius: 6px;
  object-fit: cover;
  background: #f2f3f5;
}
.info {
  flex: 1;
  min-width: 0;
}
.info .name {
  font-size: 14px;
}
.info .sub {
  font-size: 12px;
  color: #969799;
  margin-top: 4px;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin: 16px 12px;
}
.review-item {
  padding: 10px 16px;
  border-bottom: 1px solid #f2f3f5;
}
.review-content {
  font-size: 13px;
  color: #323233;
  margin-top: 6px;
  line-height: 1.5;
}
.review-time {
  font-size: 11px;
  color: #c8c9cc;
  margin-top: 4px;
}
</style>
