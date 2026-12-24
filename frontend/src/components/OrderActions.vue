<script setup>
import { reactive, ref } from 'vue'
import { showToast, showImagePreview } from 'vant'
import { reviewOrder, applyAfterSale, uploadProof } from '@/api/shop'
import { formatPrice } from '@/utils/format'

const emit = defineEmits(['done'])

const showReview = ref(false)
const showAfterSale = ref(false)
const submitting = ref(false)
const current = ref(null)
const reviewForm = reactive({ rating: 5, content: '' })
const reviewImages = ref([])
const reason = ref('')
const asType = ref('refund')
const asAmount = ref(0)
const asImages = ref([])
const asError = ref('')

const openReview = order => {
  current.value = order
  reviewForm.rating = 5
  reviewForm.content = ''
  reviewImages.value = []
  showReview.value = true
}

const openAfterSale = order => {
  current.value = order
  reason.value = ''
  asType.value = 'refund'
  asAmount.value = Number(order.total_amount) || 0
  asImages.value = []
  asError.value = ''
  showAfterSale.value = true
}

const afterRead = async item => {
  const files = Array.isArray(item) ? item : [item]
  for (const f of files) {
    f.status = 'uploading'
    f.message = '上传中…'
    try {
      const { url } = await uploadProof(f.file)
      f.url = url
      f.status = 'done'
      f.message = ''
    } catch (e) {
      f.status = 'failed'
      f.message = '失败'
      showToast(e.message || '上传失败')
    }
  }
}
const previewImage = (file, detail) => showImagePreview({ images: asImages.value.map(f => f.url).filter(Boolean), startPosition: detail?.index || 0, closeable: true })
const previewReviewImage = (file, detail) => showImagePreview({ images: reviewImages.value.map(f => f.url).filter(Boolean), startPosition: detail?.index || 0, closeable: true })

const submitReview = async () => {
  submitting.value = true
  try {
    const images = reviewImages.value.map(f => f.url).filter(Boolean)
    await reviewOrder(current.value.id, { rating: reviewForm.rating, content: reviewForm.content, images })
    showToast('评价成功')
    showReview.value = false
    emit('done')
  } catch (e) {
    showToast(e.message)
  } finally {
    submitting.value = false
  }
}

const submitAfterSale = async () => {
  asError.value = ''
  if (!reason.value.trim()) { asError.value = '请填写售后原因'; return }
  const max = Number(current.value?.total_amount) || 0
  let amt = Number(asAmount.value)
  if (!Number.isFinite(amt) || amt <= 0) { asError.value = '请输入有效的退款金额'; return }
  if (amt > max) { asAmount.value = max; asError.value = '退款金额不能超过订单总额'; return }
  submitting.value = true
  try {
    await applyAfterSale(current.value.id, {
      reason: reason.value.trim(),
      type: asType.value,
      images: asImages.value.map(f => f.url).filter(Boolean),
      refundAmount: amt
    })
    showToast('售后申请已提交')
    showAfterSale.value = false
    emit('done')
  } catch (e) {
    asError.value = e.message
  } finally {
    submitting.value = false
  }
}

defineExpose({ openReview, openAfterSale })
</script>

<template>
  <van-popup v-model:show="showReview" position="bottom" round class="action-popup">
    <div class="popup-title">评价订单</div>
    <div class="rate-row">
      <span>商品评分</span>
      <van-rate v-model="reviewForm.rating" :size="24" color="var(--brand)" void-icon="star" void-color="var(--border-1)" />
    </div>
    <van-field
      v-model="reviewForm.content"
      type="textarea"
      rows="3"
      maxlength="500"
      show-word-limit
      placeholder="说说商品的使用体验吧（选填）"
    />
    <div class="proof-box">
      <div class="proof-label">晒图（选填，最多 6 张）</div>
      <van-uploader
        v-model="reviewImages"
        :max-count="6"
        :after-read="afterRead"
        :deletable="true"
        @click-preview="previewReviewImage"
      />
    </div>
    <div class="popup-actions">
      <van-button block round type="danger" :loading="submitting" @click="submitReview">提交评价</van-button>
    </div>
  </van-popup>

  <van-popup v-model:show="showAfterSale" position="bottom" round class="action-popup">
    <div class="popup-title">申请售后</div>
    <div class="popup-tip">支持 7 天无理由退换，提交后商家会尽快处理。</div>
    <van-cell-group inset>
      <van-cell title="售后类型">
        <template #value>
          <van-radio-group v-model="asType" direction="horizontal">
            <van-radio name="refund">仅退款</van-radio>
            <van-radio name="return_refund">退货退款</van-radio>
          </van-radio-group>
        </template>
      </van-cell>
      <van-field
        v-model.number="asAmount"
        type="number"
        label="退款金额"
        suffix="元"
        placeholder="请输入退款金额"
        @update:model-value="asError = ''"
      />
    </van-cell-group>
    <div class="amount-tip">订单实付 {{ current ? formatPrice(current.total_amount) : '—' }} 元，退款不超过订单总额</div>
    <van-field
      v-model="reason"
      type="textarea"
      rows="3"
      maxlength="255"
      show-word-limit
      label="售后原因"
      placeholder="如：商品破损 / 与描述不符"
      @update:model-value="asError = ''"
    />
    <div v-if="asError" class="form-error">{{ asError }}</div>
    <div class="proof-box">
      <div class="proof-label">凭证图片（选填，最多 6 张）</div>
      <van-uploader
        v-model="asImages"
        :max-count="6"
        :after-read="afterRead"
        :deletable="true"
        @click-preview="previewImage"
      />
    </div>
    <div class="popup-actions">
      <van-button block round type="danger" :loading="submitting" @click="submitAfterSale">提交申请</van-button>
    </div>
  </van-popup>
</template>

<style scoped>
.action-popup {
  max-height: 88vh;
  overflow-y: auto;
  padding: 0 var(--gutter) 16px;
}
.popup-title {
  font-size: 16px;
  font-weight: 600;
  text-align: center;
  padding: 16px 0 8px;
}
.popup-tip {
  font-size: 12px;
  color: var(--text-4);
  padding: 0 0 8px;
  line-height: 1.6;
}
.rate-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  font-size: 14px;
}
.popup-actions {
  padding: 16px 0 0;
}
.proof-box {
  padding-top: 12px;
}
.form-error {
  margin: 4px 0 0;
  padding: 6px 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--brand);
  background: rgba(238, 10, 36, 0.08);
  border-radius: 6px;
}
.action-popup :deep(.van-cell-group--inset) {
  margin: 0;
}
.action-popup :deep(.van-cell) {
  padding-left: 0;
  padding-right: 0;
}
.action-popup :deep(.van-field) {
  padding-left: 0;
  padding-right: 0;
}
</style>
