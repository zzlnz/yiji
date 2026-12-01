<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showSuccessToast } from 'vant'
import { getOrder, payOrder } from '@/api/shop'
import { formatPrice, orderStatusText } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const order = ref(null)
const loading = ref(true)
const paying = ref(false)

// 支付倒计时：下单后 30 分钟未支付自动关闭（服务端同步校验）
const PAY_TIMEOUT_MS = 30 * 60 * 1000
const remaining = ref(0)
let timer = null

const expired = computed(() => order.value?.status === 'pending_payment' && remaining.value <= 0)
const mmss = computed(() => {
  const s = remaining.value
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
})

const startCountdown = () => {
  const deadline = new Date(order.value.created_at).getTime() + PAY_TIMEOUT_MS
  const tick = () => {
    remaining.value = Math.max(0, Math.floor((deadline - Date.now()) / 1000))
    if (remaining.value <= 0 && timer) clearInterval(timer)
  }
  tick()
  timer = setInterval(tick, 1000)
}

const onPay = async () => {
  if (paying.value) return
  paying.value = true
  try {
    await payOrder(order.value.id)
    showSuccessToast('支付成功')
    setTimeout(() => router.replace(`/order/${order.value.id}`), 800)
  } catch (e) {
    showToast(e.message)
    if (/超时/.test(e.message)) order.value = await getOrder(route.params.id).catch(() => order.value)
  } finally {
    paying.value = false
  }
}

onMounted(async () => {
  try {
    order.value = await getOrder(route.params.id)
    if (order.value.status === 'pending_payment') startCountdown()
  } catch (e) {
    showToast(e.message)
  } finally {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="pay-page">
    <van-nav-bar title="模拟支付" left-arrow fixed placeholder @click-left="router.back()" />
    <van-loading v-if="loading" class="loading" />
    <template v-else-if="order">
      <div class="pay-card">
        <div class="label">订单编号 {{ order.order_no }}</div>
        <div class="amount">{{ formatPrice(order.total_amount) }}</div>
        <div class="status">当前状态：{{ expired ? '已超时关闭' : orderStatusText[order.status] }}</div>
        <div v-if="order.status === 'pending_payment' && !expired" class="countdown">
          支付剩余时间 <span class="time">{{ mmss }}</span>
        </div>
      </div>
      <div class="pay-actions">
        <template v-if="order.status === 'pending_payment' && !expired">
          <van-button block round type="danger" :loading="paying" @click="onPay">
            模拟支付（演示环境，不产生真实扣款）
          </van-button>
          <van-button block round plain class="cancel" @click="router.replace('/orders?status=pending_payment')">
            暂不支付
          </van-button>
        </template>
        <template v-else-if="expired">
          <div class="expired-tip">订单超过 30 分钟未支付，已自动关闭，库存已退回。</div>
          <van-button block round type="primary" @click="router.replace('/orders')">返回订单列表</van-button>
        </template>
        <van-button v-else block round type="primary" @click="router.replace(`/order/${order.id}`)">
          查看订单
        </van-button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.loading {
  margin: 60px auto;
}
.pay-card {
  background: var(--surface);
  margin: 16px 12px;
  border-radius: var(--radius-lg);
  padding: 32px 16px;
  text-align: center;
}
.label {
  font-size: 12px;
  color: var(--text-4);
}
.amount {
  font-size: 36px;
  font-weight: 700;
  color: var(--brand);
  margin: 12px 0;
}
.status {
  font-size: 13px;
  color: var(--text-3);
}
.countdown {
  margin-top: 12px;
  font-size: 13px;
  color: var(--text-3);
}
.countdown .time {
  font-family: ui-monospace, monospace;
  font-size: 16px;
  font-weight: 700;
  color: var(--brand);
}
.pay-actions {
  margin: 24px 16px;
}
.cancel {
  margin-top: 12px;
}
.expired-tip {
  font-size: 13px;
  color: var(--text-4);
  text-align: center;
  margin-bottom: 16px;
  line-height: 1.6;
}
</style>
