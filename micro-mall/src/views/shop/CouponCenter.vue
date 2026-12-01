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
    c.held = true
    c.canReceive = false
    if (typeof c.received_count === 'number') c.received_count += 1
  } catch (e) {
    showToast(e?.message || '领取失败')
  } finally {
    receiving.value = 0
  }
}

const btnText = c => {
  if (c.soldOut) return '已领完'
  if (c.held) return '已领取'
  if (c.type === 'new_user' && !c.isNewUser) return '仅限新人'
  if (c.limited) return '已达上限'
  return '立即领取'
}
const btnDisabled = c => !c.canReceive
</script>

<template>
  <div class="coupon-center">
    <van-nav-bar title="领券中心" left-arrow fixed placeholder @click-left="router.back()" />
    <div class="tip">新人专享、满减、折扣等优惠券免费领取，下单时自动抵扣</div>

    <van-skeleton v-if="loading" title :row="3" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!list.length" scene="coupons" description="暂无可领取的优惠券" />

    <div v-else class="list stagger">
      <div v-for="(c, i) in list" :key="c.id" class="coupon" :style="{ '--i': i }">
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
            size="small" round type="danger" plain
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
.coupon-center { padding-bottom: 24px; }
.tip {
  margin: 12px;
  font-size: 12px;
  color: var(--text-4);
  background: var(--brand-soft);
  padding: 8px 12px;
  border-radius: var(--radius-sm);
}
.skeleton {
  margin: 12px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 16px 12px;
}
.list { margin: 12px; }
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
.left.discount { background: linear-gradient(135deg, #ff7e5f, #feb47b); }
.left.no_threshold { background: linear-gradient(135deg, #43e97b, #38f9d7); }
.left.category { background: linear-gradient(135deg, #667eea, #764ba2); }
.left.new_user { background: linear-gradient(135deg, #ff6a00, #ee0979); }
.amount { font-size: 28px; font-weight: 700; line-height: 1.1; }
.symbol { font-size: 14px; margin-right: 2px; }
.cond { font-size: 11px; opacity: 0.92; margin-top: 4px; }
.right { flex: 1; min-width: 0; padding: 14px 12px; }
.name-row { display: flex; align-items: center; gap: 6px; }
.name { font-size: 15px; font-weight: 600; }
.desc { font-size: 11px; color: var(--text-4); margin-top: 2px; }
.stock { font-size: 11px; color: var(--text-5); margin-top: 4px; }
.action { padding-right: 12px; flex-shrink: 0; }
</style>
