<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showSuccessToast, showConfirmDialog } from 'vant'
import { getOrder, payOrder, getWallet } from '@/api/shop'
import { formatPrice, orderStatusText } from '@/utils/format'
import { hapticHeavy, hapticError } from '@/utils/haptics'
import { trackEvent } from '@/utils/analytics'

const route = useRoute()
const router = useRouter()
const order = ref(null)
const wallet = ref(null)
const loading = ref(true)
const paying = ref(false)

// 可选支付方式（纯前端模拟）
const METHODS = [
  { key: 'weixin', name: '微信支付', icon: 'chat-o', color: '#07c160', desc: '推荐使用微信支付' },
  { key: 'alipay', name: '支付宝', icon: 'alipay', color: '#1677ff', desc: '支付宝安全快捷支付' },
  { key: 'balance', name: '余额支付', icon: 'gold-coin-o', color: '#ff9500', desc: '钱包余额直接扣款' },
  { key: 'cod', name: '货到付款', icon: 'logistics', color: '#606266', desc: '收货时支付给快递员' }
]
const selected = ref('weixin')
const methodMeta = computed(() => METHODS.find(m => m.key === selected.value))
const balanceShort = computed(() => Number(wallet.value?.balance || 0))
const balanceInsufficient = computed(() => selected.value === 'balance' && balanceShort.value < Number(order.value?.total_amount || 0))

// 收银台弹层 + 结果动画
const showCashier = ref(false)
const phase = ref('idle') // idle | processing | success
const payError = ref('')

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

let payTimer = null
let redirectTimer = null
const doPay = async () => {
  if (paying.value) return
  paying.value = true
  payError.value = ''
  try {
    await payOrder(order.value.id, selected.value)
    trackEvent('pay_success', {
      orderId: order.value.id,
      metadata: { method: selected.value, amount: order.value.total_amount }
    })
    phase.value = 'success'
    hapticHeavy()
    showSuccessToast('支付成功')
    redirectTimer = setTimeout(() => router.replace(`/order/${order.value.id}`), 1100)
  } catch (e) {
    phase.value = 'idle'
    showCashier.value = false
    payError.value = e.message
    hapticError()
    showToast(e.message)
    if (/超时/.test(e.message)) order.value = await getOrder(route.params.id).catch(() => order.value)
  } finally {
    paying.value = false
  }
}

const onPayClick = async () => {
  if (paying.value || phase.value === 'processing') return
  if (selected.value === 'cod') {
    try {
      await showConfirmDialog({ title: '货到付款', message: '选择货到付款后，订单将直接发货，收货时支付给快递员，确认吗？' })
    } catch { return }
    showCashier.value = true
    phase.value = 'processing'
    payTimer = setTimeout(doPay, 600)
    return
  }
  if (balanceInsufficient.value) {
    showToast('余额不足，请充值或选择其他支付方式')
    return
  }
  showCashier.value = true
  phase.value = 'processing'
  // 模拟收银台处理动画，1.2s 后调用支付
  payTimer = setTimeout(doPay, 1200)
}

onMounted(async () => {
  try {
    const [o, w] = await Promise.all([getOrder(route.params.id), getWallet().catch(() => null)])
    order.value = o
    wallet.value = w
    if (o.status === 'pending_payment') startCountdown()
  } catch (e) {
    showToast(e.message)
  } finally {
    loading.value = false
  }
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  if (payTimer) clearTimeout(payTimer)
  if (redirectTimer) clearTimeout(redirectTimer)
})
</script>

<template>
  <div class="pay-page">
    <van-nav-bar title="收银台" left-arrow fixed placeholder @click-left="router.back()" />
    <van-loading v-if="loading" class="loading" />
    <template v-else-if="order">
      <header class="pay-head" :style="{ '--mcolor': methodMeta.color }">
        <p class="eyebrow">CHECKOUT / 支付</p>
        <p class="label">订单 {{ order.order_no }}</p>
        <p class="amount">{{ formatPrice(order.total_amount) }}</p>
        <div class="meta-row">
          <span>{{ expired ? '已超时关闭' : orderStatusText[order.status] }}</span>
          <span v-if="order.status === 'pending_payment' && !expired" class="countdown">剩余 <b>{{ mmss }}</b></span>
        </div>
      </header>

      <div v-if="order.status === 'pending_payment' && !expired" class="method-list">
        <div class="list-title">PAYMENT / 支付方式</div>
        <div
          v-for="m in METHODS" :key="m.key"
          class="method-item" :class="{ on: selected === m.key }"
          @click="selected = m.key"
        >
          <span class="m-icon"><van-icon :name="m.icon" /></span>
          <div class="m-info">
            <div class="m-name">{{ m.name }}</div>
            <div class="m-desc">
              <template v-if="m.key === 'balance'">可用余额 ¥{{ balanceShort.toFixed(2) }}</template>
              <template v-else>{{ m.desc }}</template>
            </div>
          </div>
          <span class="radio" :class="{ on: selected === m.key }"><i /></span>
        </div>
        <div v-if="balanceInsufficient" class="balance-tip">余额不足，可先去「充值中心」充值或换用其他方式</div>
      </div>

      <div class="pay-actions">
        <template v-if="order.status === 'pending_payment' && !expired">
          <van-button block type="primary" :loading="paying" @click="onPayClick">
            {{ selected === 'cod' ? '提交货到付款订单' : `确认支付 ${formatPrice(order.total_amount)}` }}
          </van-button>
          <button class="cancel-link" @click="router.replace('/orders?status=pending_payment')">暂不支付</button>
        </template>
        <template v-else-if="expired">
          <div class="expired-tip">订单超过 30 分钟未支付，已自动关闭，库存已退回。</div>
          <van-button block type="primary" @click="router.replace('/orders')">返回订单列表</van-button>
        </template>
        <van-button v-else block type="primary" @click="router.replace(`/order/${order.id}`)">查看订单</van-button>
      </div>
    </template>

    <!-- 模拟收银台：处理中 / 成功动画 -->
    <van-popup v-model:show="showCashier" :closeable="phase !== 'processing'" close-icon-position="top-left" class="cashier-popup">
      <div class="cashier" :style="{ '--mcolor': methodMeta.color }">
        <div class="cashier-head">
          <span>PAYMENT / {{ methodMeta.name }}</span>
        </div>
        <div class="cashier-amount">{{ formatPrice(order?.total_amount) }}</div>
        <div class="cashier-body">
          <template v-if="phase === 'processing'">
            <div class="qr-mock" v-if="selected !== 'balance'">
              <div class="qr-grid"></div>
              <div class="qr-tip">请使用{{ methodMeta.name }}扫码支付（模拟）</div>
            </div>
            <div v-else class="balance-pay">
              <van-icon name="gold-coin-o" />
              <span>钱包余额扣款中</span>
            </div>
            <van-loading color="var(--mcolor)" class="proc" />
            <div class="proc-text">支付处理中，请勿关闭页面…</div>
          </template>
          <template v-else-if="phase === 'success'">
            <div class="success-ring"><van-icon name="success" /></div>
            <div class="success-text">支付成功</div>
            <div class="success-sub">正在跳转到订单详情…</div>
          </template>
        </div>
        <div v-if="payError" class="cashier-err">{{ payError }}</div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.loading { margin: 60px auto; }
.pay-head {
  padding: 26px var(--gutter) 22px;
  border-bottom: 1px solid var(--border-1);
}
.eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.label {
  margin: 16px 0 0;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .06em;
  color: var(--text-4);
}
.amount {
  margin: 8px 0 0;
  font-family: var(--font-display);
  font-size: 44px;
  font-weight: 400;
  line-height: 1.1;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.meta-row {
  display: flex;
  justify-content: space-between;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--border-1);
  font-size: 11px;
  color: var(--text-4);
}
.countdown b {
  font-family: var(--font-mono);
  font-weight: 400;
  color: var(--brand-deep);
}

.method-list {
  margin: 0 var(--gutter);
  padding-top: 20px;
}
.list-title {
  padding-bottom: 12px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .18em;
  color: var(--text-4);
}
.method-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 0;
  border-bottom: 1px solid var(--border-1);
  cursor: pointer;
}
.method-item.on .m-name { color: var(--brand-deep); }
.m-icon {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--border-2);
  color: var(--text-3);
  font-size: 16px;
}
.m-info { flex: 1; min-width: 0; }
.m-name {
  font-size: 14px;
  color: var(--text-1);
}
.m-desc {
  font-size: 10px;
  color: var(--text-4);
  margin-top: 4px;
}
.radio {
  width: 16px;
  height: 16px;
  flex: none;
  border: 1px solid var(--border-2);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.radio i { display: none; width: 6px; height: 6px; border-radius: 50%; background: var(--brand-deep); }
.radio.on { border-color: var(--brand-deep); }
.radio.on i { display: block; }
.balance-tip {
  padding: 10px 0 0;
  font-size: 10px;
  color: var(--warning-deep);
}
.pay-actions { margin: 28px var(--gutter) 40px; }
.cancel-link {
  display: block;
  margin: 16px auto 0;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 11px;
  color: var(--text-4);
  border-bottom: 1px solid var(--border-2);
  padding: 0 0 2px;
  cursor: pointer;
}
.expired-tip {
  font-size: 12px;
  color: var(--text-4);
  text-align: center;
  margin-bottom: 18px;
  line-height: 1.7;
}

.cashier-popup {
  width: min(340px, 88vw);
  overflow: hidden;
  background: var(--bg);
  border: 1px solid var(--border-1);
}
.cashier { background: var(--bg); }
.cashier-head {
  padding: 16px var(--gutter);
  border-bottom: 1px solid var(--border-1);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .16em;
  color: var(--text-4);
}
.cashier-amount {
  text-align: center;
  font-family: var(--font-display);
  font-size: 34px;
  color: var(--text-1);
  padding: 22px 0 4px;
}
.cashier-body {
  padding: 16px 20px 30px;
  text-align: center;
  min-height: 160px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.qr-mock { display: flex; flex-direction: column; align-items: center; }
.qr-grid {
  width: 132px;
  height: 132px;
  background:
    conic-gradient(#17150f 25%, #fff 0 50%, #17150f 0 75%, #fff 0) 0 0/20px 20px,
    #fff;
  border: 1px solid var(--border-1);
  margin-bottom: 12px;
}
.qr-tip { font-size: 11px; color: var(--text-4); }
.balance-pay {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}
.balance-pay .van-icon { color: var(--brand-deep); font-size: 18px; }
.proc { margin: 14px 0; }
.proc-text { font-size: 11px; color: var(--text-4); }
.success-ring {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  animation: pop .4s ease;
}
.success-text {
  font-family: var(--font-display);
  font-size: 22px;
  color: var(--text-1);
  margin-top: 14px;
}
.success-sub { font-size: 11px; color: var(--text-4); margin-top: 6px; }
.cashier-err {
  font-size: 11px;
  color: var(--brand-deep);
  text-align: center;
  padding: 0 16px 18px;
}
@keyframes pop { from { transform: scale(0); opacity: 0 } to { transform: scale(1); opacity: 1 } }
</style>