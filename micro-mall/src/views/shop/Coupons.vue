<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMyCoupons } from '@/api/shop'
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

const dateOnly = t => String(t || '').replace('T', ' ').slice(0, 10)
</script>

<template>
  <div class="coupons">
    <van-nav-bar title="我的优惠券" left-arrow fixed placeholder @click-left="router.back()" />
    <van-tabs v-model:active="active" sticky>
      <van-tab v-for="t in tabs" :key="t.status" :title="t.label" />
    </van-tabs>

    <van-skeleton v-if="loading" title :row="3" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!filtered.length" scene="coupons" :description="`暂无${tabs[active].label}的优惠券`" />

    <div v-else class="list stagger">
      <div v-for="(c, i) in filtered" :key="c.id" class="coupon" :class="c.status" :style="{ '--i': i }">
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
  padding-bottom: 24px;
}
.skeleton {
  margin: 12px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 16px 12px;
}
.list {
  margin: 12px;
}
.coupon {
  position: relative;
  display: flex;
  align-items: center;
  background: var(--surface);
  border-radius: var(--radius-md);
  margin-bottom: 10px;
  overflow: hidden;
}
.left {
  width: 110px;
  flex-shrink: 0;
  text-align: center;
  padding: 18px 8px;
  color: var(--on-brand);
  background: var(--brand-gradient);
}
.amount {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.1;
}
.symbol {
  font-size: 14px;
  margin-right: 2px;
}
.cond {
  font-size: 11px;
  opacity: 0.9;
  margin-top: 4px;
}
.right {
  flex: 1;
  min-width: 0;
  padding: 14px 12px;
}
.name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.name {
  font-size: 15px;
  font-weight: 600;
}
.desc {
  font-size: 11px;
  color: var(--text-4);
  margin-top: 2px;
}
.expire {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 6px;
}
.coupon.used .left,
.coupon.expired .left {
  background: var(--neutral-gradient);
}
.coupon.used .name,
.coupon.expired .name {
  color: var(--text-4);
}
.status-tag {
  position: absolute;
  top: 10px;
  right: 10px;
}
</style>
