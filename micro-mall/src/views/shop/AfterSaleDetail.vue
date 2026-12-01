<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getAfterSale } from '@/api/shop'
import { formatPrice, afterSaleStatusText, afterSaleTypeText, formatTime } from '@/utils/format'
import PageState from '@/components/PageState.vue'
import { ImagePreview } from 'vant'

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
const preview = i => ImagePreview({ images: images.value, startPosition: i, zoom: true, closeable: true })

onMounted(load)
</script>

<template>
  <div class="as-detail">
    <van-nav-bar title="售后详情" left-arrow fixed placeholder @click-left="router.back()" />
    <PageState v-if="error" type="error" action-text="重试" @action="load" />
    <van-skeleton v-else-if="loading" title :row="6" class="skel" />

    <template v-else-if="detail">
      <div class="status-card" :class="detail.status">
        <div class="s-title">{{ afterSaleStatusText[detail.status] || detail.status }}</div>
        <div class="s-desc" v-if="detail.status === 'processing'">商家正在审核，请耐心等待处理结果</div>
        <div class="s-desc" v-else-if="detail.status === 'completed'">退款已完成，金额将原路退回支付账户</div>
        <div class="s-desc" v-else-if="detail.status === 'rejected'">申请已被拒绝，订单状态已恢复</div>
      </div>

      <div class="block">
        <van-steps :active="activeStep" active-color="var(--brand)">
          <van-step v-for="(s, i) in steps" :key="i">
            <div class="step-title">{{ s.label }}</div>
            <div class="step-desc">{{ s.desc }}</div>
            <div v-if="s.time" class="step-time">{{ formatTime(s.time) }}</div>
          </van-step>
        </van-steps>
      </div>

      <div class="block">
        <div class="block-title">退款信息</div>
        <van-cell-group inset>
          <van-cell title="售后类型" :value="afterSaleTypeText[detail.type] || '—'" />
          <van-cell title="退款金额" :value="formatPrice(detail.refund_amount)" value-class="amount" />
          <van-cell title="原订单号" :value="detail.order?.order_no || '—'" />
          <van-cell title="原订单金额" :value="detail.order ? formatPrice(detail.order.total_amount) : '—'" />
        </van-cell-group>
      </div>

      <div class="block">
        <div class="block-title">售后原因</div>
        <div class="reason">{{ detail.reason }}</div>
        <div v-if="images.length" class="imgs">
          <img v-for="(img, i) in images" :key="i" :src="img" @click="preview(i)" />
        </div>
      </div>

      <div v-if="detail.admin_remark" class="block">
        <div class="block-title">商家备注</div>
        <div class="reason">{{ detail.admin_remark }}</div>
      </div>
      <div v-if="detail.reject_reason" class="block">
        <div class="block-title">拒绝原因</div>
        <div class="reason reject">{{ detail.reject_reason }}</div>
      </div>

      <div class="block" v-if="detail.items?.length">
        <div class="block-title">订单商品</div>
        <van-cell-group inset>
          <van-cell v-for="it in detail.items" :key="it.product_id" :title="it.product_name" :label="`x${it.quantity}`" :value="formatPrice(it.price)">
            <template #icon>
              <img :src="it.image" class="cell-img" />
            </template>
          </van-cell>
        </van-cell-group>
      </div>
    </template>
  </div>
</template>

<style scoped>
.skel {
  padding: 12px;
}
.status-card {
  margin: 12px;
  padding: 20px 16px;
  border-radius: var(--radius-lg);
  color: #fff;
  background: var(--warning-gradient);
}
.status-card.completed { background: linear-gradient(135deg, #07c160, #10b981); }
.status-card.rejected { background: linear-gradient(135deg, #909399, #606266); }
.s-title {
  font-size: 20px;
  font-weight: 600;
}
.s-desc {
  font-size: 13px;
  opacity: 0.9;
  margin-top: 6px;
}
.block {
  margin: 12px;
}
.block-title {
  font-size: 15px;
  font-weight: 600;
  margin: 8px 4px;
  color: var(--text-1);
}
.amount {
  color: var(--brand) !important;
  font-weight: 600;
}
.reason {
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 12px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-2);
}
.reason.reject {
  color: var(--danger);
}
.imgs {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  flex-wrap: wrap;
}
.imgs img {
  width: 80px;
  height: 80px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  cursor: pointer;
  background: var(--fill-2);
}
.cell-img {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  margin-right: 10px;
}
.step-title {
  font-size: 14px;
  font-weight: 500;
}
.step-desc {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 2px;
}
.step-time {
  font-size: 11px;
  color: var(--text-5);
  margin-top: 2px;
}
</style>
