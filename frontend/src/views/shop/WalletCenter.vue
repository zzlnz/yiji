<template>
  <div class="wallet-page">
    <van-nav-bar title="充值中心" left-arrow @click-left="$router.back()" />

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <header class="w-head">
        <p class="w-eyebrow">WALLET / 资产</p>
        <h1 class="w-title">余额与积分</h1>
      </header>

      <section class="asset">
        <div class="asset-main">
          <p class="asset-label">账户余额（元）</p>
          <p class="asset-value">¥{{ Number(wallet?.balance || 0).toFixed(2) }}</p>
          <p class="asset-sub">累计充值 ¥{{ Number(wallet?.totalRecharged || 0).toFixed(2) }}</p>
        </div>
        <div class="asset-side">
          <p class="asset-label">我的积分</p>
          <p class="asset-value points">{{ wallet?.points || 0 }}</p>
          <p class="asset-link" @click="$router.push('/points-mall')">去兑换 <span>›</span></p>
        </div>
      </section>

      <div class="asset-actions">
        <button class="w-btn" @click="showRecharge = true">余额充值</button>
      </div>

      <p class="tip-bar">100 积分可抵 1 元；签到、下单、评价均可获得积分</p>

      <div class="w-tabs">
        <button
          v-for="(t, i) in ['余额明细', '积分明细']"
          :key="t"
          :class="{ active: tab === i }"
          @click="tab = i"
        >{{ t }}</button>
      </div>

      <div v-if="tab === 0" class="log-list">
        <div v-for="l in logs.balanceLogs" :key="'b' + l.id" class="log-row">
          <div class="log-main">
            <p class="log-title">{{ typeLabel.balance[l.type] || l.type }}</p>
            <p class="log-time">{{ formatDateTime(l.createdAt) }}</p>
            <p class="log-remark">{{ l.remark }}</p>
          </div>
          <span :class="['log-amount', Number(l.changeAmount) >= 0 ? 'pos' : 'neg']">
            {{ Number(l.changeAmount) >= 0 ? '+' : '' }}{{ Number(l.changeAmount).toFixed(2) }}
          </span>
        </div>
        <p v-if="!logs.balanceLogs.length" class="empty">暂无余额明细</p>
      </div>

      <div v-else class="log-list">
        <div v-for="l in logs.pointsLogs" :key="'p' + l.id" class="log-row">
          <div class="log-main">
            <p class="log-title">{{ typeLabel.points[l.type] || l.type }}</p>
            <p class="log-time">{{ formatDateTime(l.createdAt) }}</p>
            <p class="log-remark">{{ l.remark }}</p>
          </div>
          <span :class="['log-amount', Number(l.changeAmount) >= 0 ? 'pos' : 'neg']">
            {{ Number(l.changeAmount) >= 0 ? '+' : '' }}{{ l.changeAmount }}
          </span>
        </div>
        <p v-if="!logs.pointsLogs.length" class="empty">暂无积分明细</p>
      </div>
    </van-pull-refresh>

    <van-popup v-model:show="showRecharge" position="bottom" :style="{ height: '62%' }">
      <div class="recharge">
        <p class="r-eyebrow">RECHARGE / 充值</p>
        <div class="r-head">
          <h2 class="r-title">选择充值金额</h2>
          <button class="r-close" @click="showRecharge = false">关闭</button>
        </div>

        <div class="amount-grid">
          <button
            v-for="a in presetAmounts"
            :key="a"
            :class="['amount-chip', { active: selectedAmount === a && !customAmount }]"
            @click="selectPreset(a)"
          >
            <span class="chip-amount">¥{{ a }}</span>
          </button>
        </div>

        <label class="custom-field">
          <span>自定义</span>
          <input
            v-model="customAmount"
            type="number"
            inputmode="decimal"
            placeholder="输入金额（0.01 ~ 50000）"
            @focus="selectedAmount = null"
          />
        </label>

        <button class="w-btn block" :disabled="recharging" @click="onRecharge">
          {{ recharging ? '充值中…' : `确认充值 ¥${currentAmount.toFixed(2)}` }}
        </button>
        <p class="recharge-tip">模拟充值，即时到账，无需真实支付</p>
      </div>
    </van-popup>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { showToast, showSuccessToast } from 'vant'
import { getWallet, rechargeWallet, getWalletLogs } from '@/api/shop'
import { formatDateTime } from '@/utils/format'

const wallet = ref(null)
const logs = reactive({ balanceLogs: [], pointsLogs: [] })
const refreshing = ref(false)
const tab = ref(0)
const showRecharge = ref(false)
const recharging = ref(false)
const presetAmounts = [50, 100, 200, 500]
const selectedAmount = ref(100)
const customAmount = ref('')

const typeLabel = {
  balance: { recharge: '余额充值', consume: '下单消费', refund: '退回余额' },
  points: { checkin: '每日签到', order: '下单奖励', review: '评价奖励', exchange: '兑换优惠券', deduct: '下单抵扣', refund: '退回积分' }
}

const currentAmount = computed(() => {
  const c = Number(customAmount.value)
  if (c > 0) return Math.min(c, 50000)
  return selectedAmount.value || 0
})

const selectPreset = (a) => {
  selectedAmount.value = a
  customAmount.value = ''
}

const loadAll = async () => {
  const [w, l] = await Promise.all([getWallet(), getWalletLogs()])
  wallet.value = w
  logs.balanceLogs = l.balanceLogs || []
  logs.pointsLogs = l.pointsLogs || []
}

const onRefresh = async () => {
  try { await loadAll() } finally { refreshing.value = false }
}

const onRecharge = async () => {
  const amt = currentAmount.value
  if (amt < 0.01) return showToast('请输入充值金额')
  recharging.value = true
  try {
    const w = await rechargeWallet(amt)
    wallet.value = w
    showSuccessToast(`充值成功 ¥${amt.toFixed(2)}`)
    showRecharge.value = false
    customAmount.value = ''
    await loadAll()
  } catch (e) {
    showToast(e?.message || '充值失败')
  } finally {
    recharging.value = false
  }
}

onMounted(loadAll)
</script>

<style scoped>
.wallet-page {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 32px;
}

.w-head {
  padding: 22px var(--gutter) 16px;
}
.w-eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.w-title {
  margin: 8px 0 0;
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 400;
  line-height: 1.2;
  color: var(--text-1);
}

.asset {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 24px;
  margin: 0 var(--gutter);
  padding: 20px 0 22px;
  border-top: 1px solid var(--text-1);
}
.asset-label {
  margin: 0;
  font-size: 11px;
  letter-spacing: .1em;
  color: var(--text-4);
}
.asset-value {
  margin: 10px 0 6px;
  font-family: var(--font-display);
  font-size: 38px;
  font-weight: 400;
  line-height: 1;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.asset-value.points { font-size: 30px; }
.asset-sub {
  margin: 0;
  font-size: 11px;
  color: var(--text-4);
}
.asset-side { text-align: right; }
.asset-link {
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--brand-deep);
  cursor: pointer;
  border-bottom: 1px solid var(--brand-deep);
  display: inline-block;
  padding-bottom: 2px;
}
.asset-link span { font-size: 14px; }

.asset-actions { padding: 0 var(--gutter); }
.w-btn {
  height: 48px;
  padding: 0 26px;
  border: 1px solid var(--action-solid-bg);
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
  font-family: inherit;
  font-size: 13px;
  letter-spacing: .08em;
  border-radius: 0;
  cursor: pointer;
}
.w-btn:active { opacity: .82; }
.w-btn.block { width: 100%; margin-top: 18px; }
.w-btn:disabled { opacity: .5; }

.tip-bar {
  margin: 18px var(--gutter) 0;
  padding: 12px 0;
  border-top: 1px solid var(--border-1);
  border-bottom: 1px solid var(--border-1);
  font-size: 11px;
  line-height: 1.6;
  color: var(--text-4);
}

.w-tabs {
  display: flex;
  gap: 28px;
  padding: 0 var(--gutter);
  margin-top: 26px;
  border-bottom: 1px solid var(--border-1);
}
.w-tabs button {
  position: relative;
  padding: 0 0 12px;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 12px;
  letter-spacing: .08em;
  color: var(--text-4);
  cursor: pointer;
}
.w-tabs button.active { color: var(--text-1); }
.w-tabs button.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 1.5px;
  background: var(--text-1);
}

.log-list { padding: 0 var(--gutter); }
.log-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding: 18px 0;
  border-bottom: 1px solid var(--border-1);
}
.log-title {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}
.log-time {
  margin: 6px 0 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .06em;
  color: var(--text-4);
}
.log-remark {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--text-4);
}
.log-amount {
  flex: none;
  font-family: var(--font-display);
  font-size: 18px;
  font-variant-numeric: tabular-nums;
  color: var(--text-1);
}
.log-amount.pos { color: var(--brand-deep); }
.empty {
  padding: 60px 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-4);
}

.recharge {
  padding: 22px var(--gutter) calc(24px + env(safe-area-inset-bottom));
  background: var(--bg);
}
.r-eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.r-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin: 8px 0 24px;
}
.r-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 400;
  color: var(--text-1);
}
.r-close {
  border: 0;
  background: none;
  padding: 0;
  font-family: inherit;
  font-size: 11px;
  color: var(--text-4);
  cursor: pointer;
}
.amount-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.amount-chip {
  height: 62px;
  border: 1px solid var(--border-2);
  background: transparent;
  color: var(--text-1);
  cursor: pointer;
  border-radius: 0;
}
.amount-chip.active {
  border-color: var(--text-1);
  background: var(--brand-soft-2);
}
.chip-amount {
  font-family: var(--font-display);
  font-size: 20px;
}
.custom-field {
  display: flex;
  align-items: baseline;
  gap: 14px;
  margin-top: 22px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border-2);
}
.custom-field span {
  flex: none;
  font-size: 11px;
  letter-spacing: .08em;
  color: var(--text-4);
}
.custom-field input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  font-family: inherit;
  font-size: 14px;
  color: var(--text-1);
  outline: none;
}
.custom-field input::placeholder { color: var(--text-4); }
.recharge-tip {
  margin: 14px 0 0;
  text-align: center;
  font-size: 10px;
  color: var(--text-4);
}
</style>
