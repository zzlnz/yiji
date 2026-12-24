<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getAfterSale } from '@/api/shop'
import { formatPrice, afterSaleStatusText, afterSaleTypeText, formatTime } from '@/utils/format'
import PageState from '@/components/PageState.vue'
import { showImagePreview } from 'vant'

const route = useRoute()
const router = useRouter()
const detail = ref(null)
const loading = ref(true)
const error = ref(false)

const images = computed(() => {
  try { return detail.value?.images ? JSON.parse(detail.value.images) : [] } catch { return [] }
})

const steps = computed(() => {
  const s = detail.value
  if (!s) return []
  const arr = [
    { label: '提交售后申请', desc: afterSaleTypeText[s.type] || '售后', time: s.created_at, done: true },
    {
      label: '商家审核',
      desc: s.status === 'processing' ? '商家正在处理，请耐心等待' : '商家已处理',
      time: s.handled_at,
      done: s.status !== 'processing'
    }
  ]
  if (s.status === 'completed') {
    arr.push({ label: '退款完成', desc: `退款 ${formatPrice(s.refund_amount)} 已原路退回`, time: s.handled_at, done: true })
  }
  if (s.status === 'rejected') {
    arr.push({ label: '申请被拒绝', desc: s.reject_reason || '商家拒绝了本次申请', time: s.handled_at, done: true })
  }
  return arr
})
const activeStep = computed(() => {
  const s = detail.value
  if (!s) return 0
  return s.status === 'processing' ? 1 : 2
})

const load = async () => {
  loading.value = true
  try {
    detail.value = await getAfterSale(route.params.id)
    error.value = false
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}
const preview = i => showImagePreview({ images: images.value, startPosition: i, closeable: true })

onMounted(load)
watch(() => route.params.id, load)
</script>

<template>
  <div class="as-detail">
    <van-nav-bar title="售后详情" left-arrow fixed placeholder @click-left="router.back()" />
    <PageState v-if="error" type="error" action-text="重试" @action="load" />
    <van-skeleton v-else-if="loading" title :row="6" class="skel" />

    <template v-else-if="detail">
      <header class="status-card" :class="detail.status">
        <p class="eyebrow">AFTER SALES / 售后</p>
        <h1 class="s-title">{{ afterSaleStatusText[detail.status] || detail.status }}</h1>
        <p class="s-desc" v-if="detail.status === 'processing'">商家正在审核，请耐心等待处理结果</p>
        <p class="s-desc" v-else-if="detail.status === 'completed'">退款已完成，金额将原路退回支付账户</p>
        <p class="s-desc" v-else-if="detail.status === 'rejected'">申请已被拒绝，订单状态已恢复</p>
      </header>

      <section class="block">
        <p class="block-title">处理进度</p>
        <div class="steps">
          <div v-for="(s, i) in steps" :key="i" class="step" :class="{ done: s.done }">
            <span class="dot" />
            <div class="step-body">
              <p class="step-title">{{ s.label }}</p>
              <p class="step-desc">{{ s.desc }}</p>
              <p v-if="s.time" class="step-time">{{ formatTime(s.time) }}</p>
            </div>
          </div>
        </div>
      </section>

      <section class="block">
        <p class="block-title">退款信息</p>
        <dl class="info-list">
          <div><dt>售后类型</dt><dd>{{ afterSaleTypeText[detail.type] || '—' }}</dd></div>
          <div><dt>退款金额</dt><dd class="amount">{{ formatPrice(detail.refund_amount) }}</dd></div>
          <div><dt>原订单号</dt><dd class="mono">{{ detail.order?.order_no || '—' }}</dd></div>
          <div><dt>原订单金额</dt><dd>{{ detail.order ? formatPrice(detail.order.total_amount) : '—' }}</dd></div>
        </dl>
      </section>

      <section class="block">
        <p class="block-title">售后原因</p>
        <p class="reason">{{ detail.reason }}</p>
        <div v-if="images.length" class="imgs">
          <img v-for="(img, i) in images" :key="i" :src="img" @click="preview(i)" />
        </div>
      </section>

      <section v-if="detail.admin_remark" class="block">
        <p class="block-title">商家备注</p>
        <p class="reason">{{ detail.admin_remark }}</p>
      </section>
      <section v-if="detail.reject_reason" class="block">
        <p class="block-title">拒绝原因</p>
        <p class="reason reject">{{ detail.reject_reason }}</p>
      </section>

      <section class="block" v-if="detail.items?.length">
        <p class="block-title">订单商品</p>
        <div class="goods-list">
          <div v-for="it in detail.items" :key="it.product_id" class="goods-row">
            <img :src="it.image" class="cell-img" />
            <div class="goods-info">
              <p class="goods-name">{{ it.product_name }}</p>
              <p class="goods-qty">× {{ it.quantity }}</p>
            </div>
            <span class="goods-price">{{ formatPrice(it.price) }}</span>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.as-detail {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 40px;
}
.skel { padding: 16px var(--gutter); }
.status-card {
  padding: 26px var(--gutter) 24px;
  border-bottom: 1px solid var(--border-1);
}
.eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.s-title {
  margin: 10px 0 0;
  font-family: var(--font-display);
  font-size: 34px;
  font-weight: 400;
  color: var(--brand-deep);
}
.status-card.completed .s-title { color: var(--brand-deep); }
.status-card.rejected .s-title { color: var(--text-3); }
.s-desc {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-4);
}
.block {
  margin: 0 var(--gutter);
  padding: 22px 0;
  border-bottom: 1px solid var(--border-1);
}
.block-title {
  margin: 0 0 16px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .16em;
  color: var(--text-4);
}

.steps { display: flex; flex-direction: column; }
.step {
  position: relative;
  display: flex;
  gap: 14px;
  padding-bottom: 22px;
}
.step:last-child { padding-bottom: 0; }
.step::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 10px;
  bottom: 0;
  width: 1px;
  background: var(--border-1);
}
.step:last-child::before { display: none; }
.dot {
  position: relative;
  z-index: 1;
  flex: none;
  width: 7px;
  height: 7px;
  margin-top: 5px;
  border-radius: 50%;
  border: 1px solid var(--border-3);
  background: var(--bg);
}
.step.done .dot { background: var(--brand); border-color: var(--brand); }
.step-title {
  margin: 0;
  font-size: 14px;
  color: var(--text-1);
}
.step-desc {
  margin: 5px 0 0;
  font-size: 11px;
  color: var(--text-4);
}
.step-time {
  margin: 5px 0 0;
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--text-4);
}

.info-list { margin: 0; }
.info-list > div {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 11px 0;
}
.info-list dt {
  flex: none;
  font-size: 12px;
  color: var(--text-4);
}
.info-list dd {
  margin: 0;
  font-size: 13px;
  text-align: right;
  color: var(--text-1);
}
.info-list dd.amount {
  font-family: var(--font-display);
  font-size: 17px;
  color: var(--brand-deep);
}
.info-list dd.mono {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-3);
}
.reason {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-2);
}
.reason.reject { color: var(--brand-deep); }
.imgs {
  display: flex;
  gap: 8px;
  margin-top: 14px;
  flex-wrap: wrap;
}
.imgs img {
  width: 76px;
  height: 96px;
  object-fit: cover;
  cursor: pointer;
  background: var(--fill-2);
}
.goods-list { display: flex; flex-direction: column; }
.goods-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  border-top: 1px solid var(--border-1);
}
.goods-row:first-child { border-top: 0; padding-top: 0; }
.cell-img {
  width: 56px;
  height: 70px;
  flex: none;
  object-fit: cover;
  background: var(--fill-2);
}
.goods-info { flex: 1; min-width: 0; }
.goods-name {
  margin: 0;
  font-size: 13px;
  line-height: 1.4;
  color: var(--text-1);
}
.goods-qty {
  margin: 6px 0 0;
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--text-4);
}
.goods-price {
  font-family: var(--font-display);
  font-size: 15px;
  color: var(--text-1);
}
</style>