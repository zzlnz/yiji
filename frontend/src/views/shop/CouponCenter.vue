<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getCouponCenter, receiveCoupon } from '@/api/shop'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const list = ref([])
const loading = ref(true)
const error = ref(false)
const receiving = ref(0)

const load = async () => {
  loading.value = true
  error.value = false
  try {
    list.value = await getCouponCenter()
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}
onMounted(load)

const doReceive = async c => {
  if (!c.canReceive || receiving.value) return
  receiving.value = c.id
  try {
    await receiveCoupon(c.id)
    showToast('领取成功')
    c.held = (Number(c.held) || 0) + 1
    if (typeof c.received_count === 'number') c.received_count += 1
    c.limited = c.per_user_limit > 0 && c.held >= c.per_user_limit
    c.soldOut = c.total_count > 0 && c.received_count >= c.total_count
    c.canReceive = !c.limited && !c.soldOut && (c.type !== 'new_user' || c.isNewUser)
  } catch (e) {
    showToast(e?.message || '领取失败')
  } finally {
    receiving.value = 0
  }
}

const btnText = c => {
  if (c.soldOut) return '已领完'
  if (c.type === 'new_user' && !c.isNewUser) return '仅限新人'
  if (c.limited) return c.per_user_limit === 1 ? '已领取' : '已达上限'
  return '立即领取'
}
const btnDisabled = c => !c.canReceive
</script>

<template>
  <div class="coupon-center">
    <van-nav-bar title="领券" left-arrow fixed placeholder @click-left="router.back()" />
    <div class="tip">新人专享、满减、折扣等优惠券免费领取，下单时自动抵扣</div>

    <van-skeleton v-if="loading" title :row="3" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!list.length" scene="coupons" description="暂无可领取的优惠券" />

    <div v-else class="list stagger">
      <div v-for="(c, i) in list" :key="c.id" class="coupon ed-ticket" :style="{ '--i': i }">
        <div class="left" :class="c.type">
          <div v-if="c.type === 'discount'" class="amount">{{ (Number(c.discount) * 10).toFixed(1) }}<span class="symbol">折</span></div>
          <div v-else class="amount"><span class="symbol">¥</span>{{ Number(c.amount) }}</div>
          <div class="cond">{{ Number(c.min_amount) > 0 ? `满${Number(c.min_amount)}可用` : '无门槛' }}</div>
        </div>
        <div class="right">
          <div class="name-row">
            <span class="name">{{ c.name }}</span>
            <van-tag v-if="c.type" size="mini" type="danger" plain>{{
              { full_reduction: '满减', discount: '折扣', no_threshold: '无门槛', category: '品类', new_user: '新人' }[c.type] || c.type
            }}</van-tag>
          </div>
          <div v-if="c.description" class="desc">{{ c.description }}</div>
          <div class="stock">{{ c.total_count > 0 ? `剩余 ${Math.max(c.total_count - c.received_count, 0)} / ${c.total_count}` : '不限量' }}</div>
        </div>
        <div class="action">
          <van-button
            size="small" type="danger" plain
            :loading="receiving === c.id"
            :disabled="btnDisabled(c)"
            @click="doReceive(c)"
          >{{ btnText(c) }}</van-button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.coupon-center { padding-bottom: 32px; background: var(--bg); min-height: 100vh; }
.tip {
  margin: 0 var(--gutter);
  padding: 14px 0 16px;
  font-size: 11px;
  line-height: 1.7;
  letter-spacing: 0.02em;
  color: var(--text-4);
  border-bottom: 1px solid var(--border-1);
}
.skeleton {
  margin: 16px var(--gutter);
  background: var(--surface);
  padding: 16px 12px;
}
.list { margin: 0 var(--gutter); }
.coupon {
  position: relative;
  display: flex;
  align-items: stretch;
  background: var(--bg);
  border-bottom: 1px solid var(--border-1);
  padding: 20px 0;
  gap: 16px;
}
.left {
  width: 96px;
  flex-shrink: 0;
  text-align: left;
  padding: 2px 14px 2px 0;
  color: var(--brand-deep);
  background: transparent;
  border-right: 1px dashed var(--border-2);
}
.left.discount,
.left.no_threshold,
.left.category,
.left.new_user { background: transparent; }
.amount {
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 300;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--brand-deep);
  font-variant-numeric: lining-nums tabular-nums;
}
.symbol { font-size: 13px; margin-right: 2px; }
.cond { font-size: 10px; letter-spacing: 0.04em; color: var(--text-4); margin-top: 8px; }
.right { flex: 1; min-width: 0; padding: 2px 0; display: flex; flex-direction: column; }
.name-row { display: flex; align-items: center; gap: 6px; }
.name { font-size: 14px; letter-spacing: 0.02em; color: var(--text-1); }
.desc { font-size: 11px; color: var(--text-4); margin-top: 4px; line-height: 1.55; }
.stock { font-size: 10px; color: var(--text-5); margin-top: auto; padding-top: 8px; letter-spacing: 0.04em; }
.action { padding: 0 0 0 8px; display: flex; align-items: center; flex-shrink: 0; }
.action :deep(.van-button) {
  border-radius: 0;
  border-color: var(--text-1);
  color: var(--text-1);
  background: transparent;
  height: 32px;
  padding: 0 12px;
  font-size: 11px;
  letter-spacing: 0.08em;
}
.action :deep(.van-button--disabled) {
  border-color: var(--border-2);
  color: var(--text-5);
}
</style>
