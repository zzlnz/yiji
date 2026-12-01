<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showSuccessToast, showConfirmDialog } from 'vant'
import { getOrder, payOrder, getWallet } from '@/api/shop'
import { formatPrice, orderStatusText } from '@/utils/format'
import { hapticHeavy, hapticError } from '@/utils/haptics'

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

const doPay = async () => {
  if (paying.value) return
  paying.value = true
  payError.value = ''
  try {
    await payOrder(order.value.id, selected.value)
    phase.value = 'success'
    hapticHeavy()
    showSuccessToast('支付成功')
    setTimeout(() => router.replace(`/order/${order.value.id}`), 1100)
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
  if (selected.value === 'cod') {
    try {
      await showConfirmDialog({ title: '货到付款', message: '选择货到付款后，订单将直接发货，收货时支付给快递员，确认吗？' })
    } catch { return }
    showCashier.value = true
    phase.value = 'processing'
    setTimeout(doPay, 600)
    return
  }
  if (balanceInsufficient.value) {
    showToast('余额不足，请充值或选择其他支付方式')
    return
  }
  showCashier.value = true
  phase.value = 'processing'
  // 模拟收银台处理动画，1.2s 后调用支付
  setTimeout(doPay, 1200)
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
onBeforeUnmount(() => { if (timer) clearInterval(timer) })
</script>

<template>
  <div class="pay-page">
    <van-nav-bar title="收银台" left-arrow fixed placeholder @click-left="router.back()" />
    <van-loading v-if="loading" class="loading" />
    <template v-else-if="order">
      <div class="pay-card" :style="{ '--mcolor': methodMeta.color }">
        <div class="label">订单编号 {{ order.order_no }}</div>
        <div class="amount">{{ formatPrice(order.total_amount) }}</div>
        <div class="status">当前状态：{{ expired ? '已超时关闭' : orderStatusText[order.status] }}</div>
        <div v-if="order.status === 'pending_payment' && !expired" class="countdown">
          支付剩余时间 <span class="time">{{ mmss }}</span>
        </div>
      </div>

      <div v-if="order.status === 'pending_payment' && !expired" class="method-list">
        <div class="list-title">选择支付方式</div>
        <div
          v-for="m in METHODS" :key="m.key"
          class="method-item" :class="{ on: selected === m.key }"
          @click="selected = m.key"
        >
          <span class="m-icon" :style="{ background: m.color }"><van-icon :name="m.icon" /></span>
          <div class="m-info">
            <div class="m-name">{{ m.name }}</div>
            <div class="m-desc">
              <template v-if="m.key === 'balance'">可用余额 ¥{{ balanceShort.toFixed(2) }}</template>
              <template v-else>{{ m.desc }}</template>
            </div>
          </div>
          <van-icon v-if="selected === m.key" name="checked" class="check" />
          <van-icon v-else name="circle" class="circle" />
        </div>
        <div v-if="balanceInsufficient" class="balance-tip">余额不足，可先去「充值中心」充值或换用其他方式</div>
      </div>

      <div class="pay-actions">
        <template v-if="order.status === 'pending_payment' && !expired">
          <van-button block round :style="{ background: methodMeta.color, borderColor: methodMeta.color }" :loading="paying" @click="onPayClick">
            {{ selected === 'cod' ? '提交货到付款订单' : `确认支付 ${formatPrice(order.total_amount)}` }}
          </van-button>
          <van-button block round plain class="cancel" @click="router.replace('/orders?status=pending_payment')">
            暂不支付
          </van-button>
        </template>
        <template v-else-if="expired">
          <div class="expired-tip">订单超过 30 分钟未支付，已自动关闭，库存已退回。</div>
          <van-button block round type="primary" @click="router.replace('/orders')">返回订单列表</van-button>
        </template>
        <van-button v-else block round type="primary" @click="router.replace(`/order/${order.id}`)">查看订单</van-button>
      </div>
    </template>

    <!-- 模拟收银台：处理中 / 成功动画 -->
    <van-popup v-model:show="showCashier" :closeable="phase !== 'processing'" close-icon-position="top-left" class="cashier-popup" round>
      <div class="cashier" :style="{ '--mcolor': methodMeta.color }">
        <div class="cashier-head" :style="{ background: methodMeta.color }">
          <van-icon :name="methodMeta.icon" />
          <span>{{ methodMeta.name }}</span>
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
.pay-card {
  background: var(--surface);
  margin: 16px 12px;
  border-radius: var(--radius-lg);
  padding: 32px 16px;
  text-align: center;
  border-top: 3px solid var(--mcolor);
}
.label { font-size: 12px; color: var(--text-4); }
.amount { font-size: 36px; font-weight: 700; color: var(--mcolor); margin: 12px 0; }
.status { font-size: 13px; color: var(--text-3); }
.countdown { margin-top: 12px; font-size: 13px; color: var(--text-3); }
.countdown .time { font-family: ui-monospace, monospace; font-size: 16px; font-weight: 700; color: var(--mcolor); }
.method-list { background: var(--surface); margin: 0 12px; border-radius: var(--radius-lg); overflow: hidden; }
.list-title { font-size: 13px; color: var(--text-4); padding: 12px 16px 4px; }
.method-item { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-top: 1px solid var(--fill-2); cursor: pointer; }
.m-icon { width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 18px; flex: 0 0 36px; }
.m-info { flex: 1; min-width: 0; }
.m-name { font-size: 14px; font-weight: 600; }
.m-desc { font-size: 11px; color: var(--text-4); margin-top: 2px; }
.check { color: var(--brand); font-size: 18px; }
.circle { color: var(--text-5); font-size: 18px; }
.balance-tip { font-size: 11px; color: #e6a23c; padding: 6px 16px 12px; }
.pay-actions { margin: 24px 16px; }
.cancel { margin-top: 12px; }
.expired-tip { font-size: 13px; color: var(--text-4); text-align: center; margin-bottom: 16px; line-height: 1.6; }
.cashier-popup { width: 86%; max-width: 360px; border-radius: var(--radius-lg) !important; overflow: hidden; }
.cashier { background: var(--surface); }
.cashier-head { display: flex; align-items: center; justify-content: center; gap: 6px; color: #fff; font-size: 15px; font-weight: 600; padding: 14px; }
.cashier-amount { text-align: center; font-size: 30px; font-weight: 700; color: var(--mcolor); padding: 16px 0 4px; }
.cashier-body { padding: 12px 16px 28px; text-align: center; min-height: 160px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.qr-mock { display: flex; flex-direction: column; align-items: center; }
.qr-grid { width: 140px; height: 140px; background:
    conic-gradient(#000 25%, #fff 0 50%, #000 0 75%, #fff 0) 0 0/20px 20px,
    #fff; border: 1px solid var(--fill-2); border-radius: 8px; margin-bottom: 10px; opacity: .85; }
.qr-tip { font-size: 12px; color: var(--text-4); }
.balance-pay { display: flex; align-items: center; gap: 6px; font-size: 14px; color: var(--text-2); }
.balance-pay .van-icon { color: var(--mcolor); font-size: 20px; }
.proc { margin: 10px 0; }
.proc-text { font-size: 12px; color: var(--text-4); }
.success-ring { width: 60px; height: 60px; border-radius: 50%; background: var(--success); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 34px; animation: pop .4s ease; }
.success-text { font-size: 18px; font-weight: 700; color: var(--success); margin-top: 10px; }
.success-sub { font-size: 12px; color: var(--text-4); margin-top: 4px; }
.cashier-err { font-size: 12px; color: var(--danger); text-align: center; padding: 0 16px 16px; }
@keyframes pop { from { transform: scale(0); opacity: 0 } to { transform: scale(1); opacity: 1 } }
</style>
