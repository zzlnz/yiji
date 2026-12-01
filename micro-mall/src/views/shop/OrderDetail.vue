<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { getOrder, cancelOrder, receiveOrder } from '@/api/shop'
import { formatPrice, orderStatusText, formatTime, formatSku } from '@/utils/format'
import OrderActions from '@/components/OrderActions.vue'
import PageState from '@/components/PageState.vue'

const route = useRoute()
const router = useRouter()
const order = ref(null)
const loading = ref(true)
const error = ref(false)
const actions = ref(null)

const fetchOrder = async () => {
  error.value = false
  try {
    order.value = await getOrder(route.params.id)
  } catch {
    error.value = true
  }
}

// 物流/状态时间轴：按订单状态推导节点与当前进度
const steps = computed(() => {
  const o = order.value
  if (!o) return { list: [], active: 0 }
  const s = [{ title: '下单成功', desc: formatTime(o.created_at) }]
  if (o.status === 'cancelled') {
    s.push({ title: '订单已取消', desc: '库存已退回' })
    return { list: s, active: 1 }
  }
  if (o.status === 'pending_payment') {
    s.push({ title: '等待付款', desc: '请尽快完成支付' })
    return { list: s, active: 1 }
  }
  s.push({ title: '付款成功', desc: o.paid_at ? formatTime(o.paid_at) : '' })
  if (o.status === 'pending_receipt') {
    s.push({ title: '商家已发货', desc: '包裹运输中，请耐心等待' })
    s.push({ title: '等待收货', desc: '验货后确认收货' })
    return { list: s, active: 3 }
  }
  s.push({ title: '商家已发货', desc: '包裹已送达' })
  s.push({ title: '已签收', desc: o.received_at ? formatTime(o.received_at) : '' })
  if (o.status === 'pending_review') {
    s.push({ title: '等待评价', desc: '分享你的购物体验' })
    return { list: s, active: 3 }
  }
  if (o.status === 'after_sale') {
    s.push({ title: '售后处理中', desc: '客服正在处理你的申请' })
    return { list: s, active: 3 }
  }
  s.push({ title: '交易完成', desc: '感谢你的购买' })
  return { list: s, active: s.length }
})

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
  await fetchOrder()
  loading.value = false
})
</script>

<template>
  <div class="order-detail">
    <van-nav-bar title="订单详情" left-arrow fixed placeholder @click-left="router.back()" />
    <van-skeleton v-if="loading" title :row="8" class="detail-skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="fetchOrder" />
    <template v-else-if="order">
      <div class="status-card" :class="order.status">
        <div class="status-text">{{ orderStatusText[order.status] }}</div>
        <div class="order-no">订单编号：{{ order.order_no }}</div>
      </div>

      <van-cell-group inset class="card">
        <van-cell title="收货人" :value="order.receiver" />
        <van-cell title="收货地址" :value="order.address" />
        <van-cell v-if="order.remark" title="订单备注" :value="order.remark" />
      </van-cell-group>

      <div class="goods-card">
        <div v-for="it in order.items" :key="it.id" class="goods-item" @click="router.push(`/product/${it.product_id}`)">
          <img :src="it.image" :alt="it.product_name" loading="lazy" />
          <div class="info">
            <div class="name">{{ it.product_name }}</div>
            <div v-if="formatSku(it.sku_specs)" class="sku">{{ formatSku(it.sku_specs) }}</div>
            <div class="sub">{{ formatPrice(it.price) }} × {{ it.quantity }}</div>
          </div>
        </div>
        <van-cell v-if="Number(order.discount_amount) > 0" title="优惠券减免" :value="`-${formatPrice(order.discount_amount)}`" value-class="discount-value" />
        <van-cell title="实付款" :value="formatPrice(order.total_amount)" />
      </div>

      <van-cell-group inset class="card" title="订单进度">
        <van-steps direction="vertical" :active="steps.active" active-color="var(--brand)" class="steps">
          <van-step v-for="(st, i) in steps.list" :key="i">
            <div class="step-title">{{ st.title }}</div>
            <div class="step-desc">{{ st.desc }}</div>
          </van-step>
        </van-steps>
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
          <van-rate :model-value="r.rating" readonly :size="14" color="var(--brand)" void-color="var(--border-1)" />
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
.detail-skeleton {
  margin: 12px;
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 16px 12px;
}
.steps {
  padding: 12px 16px 4px;
}
.step-title {
  font-size: 13px;
  font-weight: 500;
}
.step-desc {
  font-size: 11px;
  color: var(--text-4);
  margin-top: 2px;
}
.status-card {
  margin: 12px;
  border-radius: var(--radius-lg);
  padding: 20px 16px;
  color: var(--on-brand);
  background: var(--brand-gradient);
}
.status-card.completed { background: var(--success-gradient); }
.status-card.cancelled { background: var(--neutral-gradient); }
.status-card.after_sale { background: var(--warning-gradient); }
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
  background: var(--surface);
  border-radius: var(--radius-md);
  margin: 12px;
  overflow: hidden;
}
.goods-item {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--fill-2);
  cursor: pointer;
}
.goods-item img {
  width: 64px;
  height: 64px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--fill-2);
}
.info {
  flex: 1;
  min-width: 0;
}
.info .name {
  font-size: 14px;
}
.info .sku {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 2px;
}
.info .sub {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 4px;
}
:deep(.discount-value) {
  color: var(--brand);
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin: 16px 12px;
}
.review-item {
  padding: 10px 16px;
  border-bottom: 1px solid var(--fill-2);
}
.review-content {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 6px;
  line-height: 1.5;
}
.review-time {
  font-size: 11px;
  color: var(--text-5);
  margin-top: 4px;
}
</style>
