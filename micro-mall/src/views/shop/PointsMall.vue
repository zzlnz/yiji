<template>
  <div class="points-mall">
    <van-nav-bar title="积分兑换" left-arrow @click-left="$router.back()" />
    <div class="points-banner">
      <div class="pb-label">我的积分</div>
      <div class="pb-value">{{ wallet?.points || 0 }}</div>
      <div class="pb-link" @click="$router.push('/wallet')">积分明细 ›</div>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="load">
      <div class="coupon-list">
        <div v-for="c in coupons" :key="c.id" class="coupon-card">
          <div class="cc-left">
            <div class="cc-amount">¥{{ Number(c.amount).toFixed(0) }}</div>
            <div class="cc-min">满{{ Number(c.minAmount).toFixed(0) }}可用</div>
          </div>
          <div class="cc-mid">
            <div class="cc-name">{{ c.name }}</div>
            <div class="cc-desc">有效期 {{ c.validDays }} 天 · 积分兑换</div>
          </div>
          <div class="cc-right">
            <div class="cc-cost">{{ c.pointsCost }} 积分</div>
            <van-button
              size="small"
              type="danger"
              round
              :disabled="(wallet?.points || 0) < c.pointsCost"
              :loading="loadingId === c.id"
              @click="onExchange(c)"
            >立即兑换</van-button>
          </div>
        </div>
        <van-empty v-if="!coupons.length" description="暂无可兑换优惠券" />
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
.points-mall { min-height: 100vh; background: var(--bg); }
.points-banner {
  margin: 12px; padding: 20px; border-radius: var(--radius-lg);
  background: linear-gradient(135deg, var(--brand-light), var(--brand)); color: #fff; text-align: center;
}
.pb-label { font-size: 12px; opacity: .9; }
.pb-value { font-size: 34px; font-weight: 700; margin: 6px 0; }
.pb-link { font-size: 12px; opacity: .9; }
.coupon-list { padding: 0 12px 24px; display: flex; flex-direction: column; gap: 12px; }
.coupon-card {
  display: flex; align-items: center; background: var(--surface);
  border-radius: var(--radius-lg); overflow: hidden;
}
.cc-left {
  width: 88px; padding: 16px 0; text-align: center; color: #fff;
  background: linear-gradient(135deg, var(--brand-light), var(--brand));
}
.cc-amount { font-size: 24px; font-weight: 700; }
.cc-min { font-size: 11px; margin-top: 2px; opacity: .9; }
.cc-mid { flex: 1; padding: 0 12px; }
.cc-name { font-size: 15px; font-weight: 600; }
.cc-desc { font-size: 11px; color: var(--text-4); margin-top: 4px; }
.cc-right { width: 96px; text-align: center; padding-right: 10px; }
.cc-cost { font-size: 13px; color: var(--brand); font-weight: 600; margin-bottom: 8px; }
</style>
