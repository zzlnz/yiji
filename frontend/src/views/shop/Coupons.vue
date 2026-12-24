<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMyCoupons } from '@/api/shop'
import { formatDate } from '@/utils/format'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const active = ref(0)
const list = ref([])
const loading = ref(true)
const error = ref(false)

const tabs = [
  { status: 'unused', label: '未使用' },
  { status: 'used', label: '已使用' },
  { status: 'expired', label: '已过期' }
]

const filtered = computed(() => list.value.filter(c => c.status === tabs[active.value].status))

const TYPE_LABELS = { full_reduction: '满减', discount: '折扣', no_threshold: '无门槛', category: '品类', new_user: '新人' }
const condText = c => {
  if (c.type === 'category') return Number(c.min_amount) > 0 ? `满${Number(c.min_amount)}可用 · 限品类` : '限品类商品'
  if (Number(c.min_amount) > 0) return `满 ${Number(c.min_amount)} 可用`
  return '无门槛'
}

const load = async () => {
  loading.value = true
  error.value = false
  try {
    list.value = await getMyCoupons()
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}
onMounted(load)

const dateOnly = t => formatDate(t)
</script>

<template>
  <div class="coupons">
    <van-nav-bar title="优惠券" left-arrow fixed placeholder @click-left="router.back()" />
    <van-tabs v-model:active="active" sticky>
      <van-tab v-for="t in tabs" :key="t.status" :title="t.label" />
    </van-tabs>

    <van-skeleton v-if="loading" title :row="3" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!filtered.length" scene="coupons" :description="`暂无${tabs[active].label}的优惠券`" />

    <div v-else class="list stagger">
      <div v-for="(c, i) in filtered" :key="c.record_id" class="coupon ed-ticket" :class="c.status" :style="{ '--i': i }">
        <div class="left">
          <div v-if="c.type === 'discount'" class="amount">{{ (Number(c.discount) * 10).toFixed(1) }}<span class="symbol">折</span></div>
          <div v-else class="amount"><span class="symbol">¥</span>{{ Number(c.amount) }}</div>
          <div class="cond">{{ condText(c) }}</div>
        </div>
        <div class="right">
          <div class="name-row">
            <span class="name">{{ c.name }}</span>
            <van-tag v-if="c.type" size="mini" type="primary" plain>{{ TYPE_LABELS[c.type] || c.type }}</van-tag>
          </div>
          <div v-if="c.description" class="desc">{{ c.description }}</div>
          <div class="expire">{{ c.status === 'unused' ? '有效期至' : c.status === 'used' ? '使用时间' : '过期时间' }} {{ dateOnly(c.status === 'used' ? c.used_at : c.expire_at) }}</div>
        </div>
        <van-tag v-if="c.status !== 'unused'" class="status-tag" type="default" size="medium">
          {{ c.status === 'used' ? '已使用' : '已过期' }}
        </van-tag>
      </div>
    </div>
  </div>
</template>

<style scoped>
.coupons {
  padding-bottom: 32px;
  background: var(--bg);
  min-height: 100vh;
}
.coupons :deep(.van-tabs__wrap) {
  border-bottom: 1px solid var(--border-1);
}
.coupons :deep(.van-tab) {
  font-size: 11px;
  letter-spacing: 0.12em;
  color: var(--text-4);
}
.coupons :deep(.van-tab--active) { color: var(--text-1); }
.coupons :deep(.van-tabs__line) {
  width: 18px;
  height: 1.5px;
  border-radius: 0;
  background: var(--text-1);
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
.cond { font-size: 10px; color: var(--text-4); margin-top: 8px; letter-spacing: 0.04em; }
.right {
  flex: 1;
  min-width: 0;
  padding: 2px 0;
  display: flex;
  flex-direction: column;
}
.name-row { display: flex; align-items: center; gap: 6px; }
.name { font-size: 14px; letter-spacing: 0.02em; color: var(--text-1); }
.desc { font-size: 11px; color: var(--text-4); margin-top: 4px; line-height: 1.55; }
.expire { font-size: 10px; color: var(--text-5); margin-top: auto; padding-top: 8px; letter-spacing: 0.04em; }
.coupon.used .left,
.coupon.expired .left { border-right-color: var(--border-1); }
.coupon.used .amount,
.coupon.expired .amount { color: var(--text-5); }
.coupon.used .name,
.coupon.expired .name { color: var(--text-4); }
.status-tag { position: absolute; top: 18px; right: 0; }
.coupon :deep(.van-tag) {
  border-radius: 0;
  font-size: 9px;
  letter-spacing: 0.06em;
  padding: 1px 4px;
}
</style>
