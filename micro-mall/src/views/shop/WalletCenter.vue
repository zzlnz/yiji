<template>
  <div class="wallet-page">
    <van-nav-bar title="充值中心" left-arrow @click-left="$router.back()" />

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div class="asset-card">
        <div class="asset-row">
          <div class="asset-main">
            <div class="asset-label">账户余额（元）</div>
            <div class="asset-value">¥{{ Number(wallet?.balance || 0).toFixed(2) }}</div>
            <div class="asset-sub">累计充值 ¥{{ Number(wallet?.totalRecharged || 0).toFixed(2) }}</div>
          </div>
          <div class="asset-side">
            <div class="asset-label">我的积分</div>
            <div class="asset-value points">{{ wallet?.points || 0 }}</div>
            <div class="link" @click="$router.push('/points-mall')">去兑换 ›</div>
          </div>
        </div>
        <div class="asset-actions">
          <van-button type="danger" round block @click="showRecharge = true">余额充值</van-button>
        </div>
      </div>

      <div class="tip-bar">
        <van-icon name="info-o" />
        <span>100 积分可抵 1 元；签到、下单、评价均可获得积分</span>
      </div>

      <van-tabs v-model:active="tab" sticky offset-top="46" line-width="24" color="var(--brand)">
        <van-tab title="余额明细">
          <van-cell-group inset class="log-list">
            <van-cell v-for="l in logs.balanceLogs" :key="'b' + l.id" center>
              <template #title>
                <div class="log-title">{{ typeLabel.balance[l.type] || l.type }}</div>
                <div class="log-time">{{ formatDateTime(l.createdAt) }}</div>
              </template>
              <template #label>{{ l.remark }}</template>
              <template #value>
                <span :class="['log-amount', Number(l.changeAmount) >= 0 ? 'pos' : 'neg']">
                  {{ Number(l.changeAmount) >= 0 ? '+' : '' }}{{ Number(l.changeAmount).toFixed(2) }}
                </span>
              </template>
            </van-cell>
            <van-empty v-if="!logs.balanceLogs.length" description="暂无余额明细" />
          </van-cell-group>
        </van-tab>
        <van-tab title="积分明细">
          <van-cell-group inset class="log-list">
            <van-cell v-for="l in logs.pointsLogs" :key="'p' + l.id" center>
              <template #title>
                <div class="log-title">{{ typeLabel.points[l.type] || l.type }}</div>
                <div class="log-time">{{ formatDateTime(l.createdAt) }}</div>
              </template>
              <template #label>{{ l.remark }}</template>
              <template #value>
                <span :class="['log-amount', Number(l.changeAmount) >= 0 ? 'pos' : 'neg']">
                  {{ Number(l.changeAmount) >= 0 ? '+' : '' }}{{ l.changeAmount }}
                </span>
              </template>
            </van-cell>
            <van-empty v-if="!logs.pointsLogs.length" description="暂无积分明细" />
          </van-cell-group>
        </van-tab>
      </van-tabs>
    </van-pull-refresh>

    <van-popup v-model:show="showRecharge" position="bottom" round :style="{ height: '60%' }">
      <div class="recharge">
        <div class="recharge-title">选择充值金额</div>
        <div class="amount-grid">
          <div
            v-for="a in presetAmounts"
            :key="a"
            :class="['amount-chip', { active: selectedAmount === a && !customAmount }]"
            @click="selectPreset(a)"
          >
            <div class="chip-amount">¥{{ a }}</div>
          </div>
        </div>
        <van-field
          v-model="customAmount"
          type="number"
          label="自定义"
          placeholder="输入金额（0.01 ~ 50000）"
          clearable
          @focus="selectedAmount = null"
        />
        <van-button type="danger" round block class="recharge-btn" :loading="recharging" @click="onRecharge">
          确认充值 ¥{{ currentAmount.toFixed(2) }}
        </van-button>
        <div class="recharge-tip">模拟充值，即时到账，无需真实支付</div>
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
.wallet-page { min-height: 100vh; background: var(--bg); padding-bottom: 24px; }
.asset-card {
  margin: 12px; padding: 18px; border-radius: var(--radius-lg);
  background: linear-gradient(135deg, var(--brand-light), var(--brand)); color: #fff;
}
.asset-row { display: flex; justify-content: space-between; align-items: flex-start; }
.asset-label { font-size: 12px; opacity: .85; }
.asset-value { font-size: 28px; font-weight: 700; margin: 6px 0 4px; }
.asset-value.points { font-size: 24px; }
.asset-sub { font-size: 11px; opacity: .8; }
.asset-side { text-align: right; }
.link { font-size: 12px; margin-top: 6px; opacity: .9; }
.asset-actions { margin-top: 14px; }
.tip-bar {
  margin: 0 12px 12px; padding: 8px 12px; border-radius: var(--radius-md);
  background: var(--brand-soft); color: var(--brand); font-size: 12px;
  display: flex; align-items: center; gap: 6px;
}
.log-list { margin-top: 8px; }
.log-title { font-size: 14px; font-weight: 500; }
.log-time { font-size: 11px; color: var(--text-4); margin-top: 2px; }
.log-amount { font-size: 15px; font-weight: 600; }
.log-amount.pos { color: #07c160; }
.log-amount.neg { color: var(--text-1); }
.recharge { padding: 20px 16px; }
.recharge-title { font-size: 16px; font-weight: 600; margin-bottom: 14px; text-align: center; }
.amount-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 14px; }
.amount-chip {
  padding: 14px 0; text-align: center; border: 1px solid var(--border-2);
  border-radius: var(--radius-md); cursor: pointer; background: var(--surface);
}
.amount-chip.active { border-color: var(--brand); background: var(--brand-soft); }
.chip-amount { font-size: 17px; font-weight: 600; color: var(--brand); }
.recharge-btn { margin-top: 14px; }
.recharge-tip { text-align: center; font-size: 11px; color: var(--text-4); margin-top: 10px; }
</style>
