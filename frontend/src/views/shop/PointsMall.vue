<template>
  <div class="points-mall">
    <van-nav-bar title="积分兑换" left-arrow @click-left="$router.back()" />

    <header class="p-head">
      <p class="eyebrow">POINTS / 积分</p>
      <div class="p-row">
        <div>
          <h1 class="p-value">{{ wallet?.points || 0 }}</h1>
          <p class="p-label">我的积分</p>
        </div>
        <button class="p-link" @click="$router.push('/wallet')">积分明细 <span>›</span></button>
      </div>
      <p class="p-note">100 积分可抵 1 元 · 兑换后自动放入「我的优惠券」</p>
    </header>

    <van-pull-refresh v-model="refreshing" @refresh="load">
      <div class="coupon-list">
        <article v-for="c in coupons" :key="c.id" class="coupon-card">
          <div class="cc-left">
            <p class="cc-amount"><i>¥</i>{{ Number(c.amount).toFixed(0) }}</p>
            <p class="cc-min">满{{ Number(c.minAmount).toFixed(0) }}可用</p>
          </div>
          <div class="cc-mid">
            <p class="cc-name">{{ c.name }}</p>
            <p class="cc-desc">有效期 {{ c.validDays }} 天 · 积分兑换</p>
            <p class="cc-cost">{{ c.pointsCost }} 积分</p>
          </div>
          <button
            class="cc-btn"
            :disabled="(wallet?.points || 0) < c.pointsCost || loadingId === c.id"
            @click="onExchange(c)"
          >{{ loadingId === c.id ? '兑换中' : '兑换' }}</button>
        </article>
        <p v-if="!coupons.length" class="empty">暂无可兑换优惠券</p>
      </div>
    </van-pull-refresh>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { showToast, showSuccessToast } from 'vant'
import { getWallet, getExchangeCoupons, exchangeCoupon } from '@/api/shop'

const wallet = ref(null)
const coupons = ref([])
const refreshing = ref(false)
const loadingId = ref(null)

const load = async () => {
  try {
    const [w, list] = await Promise.all([getWallet(), getExchangeCoupons()])
    wallet.value = w
    coupons.value = list || []
  } finally {
    refreshing.value = false
  }
}

const onExchange = async (c) => {
  if ((wallet.value?.points || 0) < c.pointsCost) return showToast('积分不足')
  loadingId.value = c.id
  try {
    const res = await exchangeCoupon(c.id)
    wallet.value = { ...wallet.value, points: res.points }
    showSuccessToast(`兑换成功：${c.name}`)
  } catch (e) {
    showToast(e?.message || '兑换失败')
  } finally {
    loadingId.value = null
  }
}

onMounted(load)
</script>

<style scoped>
.points-mall {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 32px;
}
.p-head {
  padding: 24px var(--gutter) 22px;
  border-bottom: 1px solid var(--border-1);
}
.eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.p-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  margin-top: 10px;
}
.p-value {
  margin: 0;
  font-family: var(--font-display);
  font-size: 52px;
  font-weight: 400;
  line-height: 1;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.p-label {
  margin: 8px 0 0;
  font-size: 11px;
  letter-spacing: .08em;
  color: var(--text-4);
}
.p-link {
  border: 0;
  border-bottom: 1px solid var(--brand-deep);
  background: none;
  padding: 0 0 2px;
  font-family: inherit;
  font-size: 11px;
  color: var(--brand-deep);
  cursor: pointer;
}
.p-link span { font-size: 13px; }
.p-note {
  margin: 18px 0 0;
  padding-top: 14px;
  border-top: 1px solid var(--border-1);
  font-size: 10px;
  color: var(--text-4);
}

.coupon-list {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 0 var(--gutter);
}
.coupon-card {
  position: relative;
  display: flex;
  align-items: stretch;
  border-bottom: 1px solid var(--border-1);
  padding: 20px 0;
}
.cc-left {
  width: 92px;
  flex: none;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding-right: 16px;
  border-right: 1px dashed var(--border-2);
}
.cc-amount {
  margin: 0;
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 400;
  line-height: 1;
  color: var(--brand-deep);
  font-variant-numeric: tabular-nums;
}
.cc-amount i {
  font-style: normal;
  font-size: 13px;
  margin-right: 2px;
}
.cc-min {
  margin: 6px 0 0;
  font-size: 10px;
  color: var(--text-4);
}
.cc-mid {
  flex: 1;
  min-width: 0;
  padding: 0 16px;
}
.cc-name {
  margin: 0;
  font-size: 14px;
  line-height: 1.4;
  color: var(--text-1);
}
.cc-desc {
  margin: 6px 0 0;
  font-size: 10px;
  color: var(--text-4);
}
.cc-cost {
  margin: 10px 0 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .08em;
  color: var(--brand-deep);
}
.cc-btn {
  align-self: center;
  flex: none;
  height: 34px;
  padding: 0 14px;
  border: 1px solid var(--text-1);
  border-radius: 0;
  background: transparent;
  color: var(--text-1);
  font-family: inherit;
  font-size: 11px;
  letter-spacing: .06em;
  cursor: pointer;
}
.cc-btn:disabled {
  border-color: var(--border-2);
  color: var(--text-4);
  cursor: not-allowed;
}
.empty {
  padding: 80px 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-4);
}
</style>
