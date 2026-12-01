<script setup>
import { reactive, ref } from 'vue'
import { showToast } from 'vant'
import { reviewOrder, applyAfterSale } from '@/api/shop'

const emit = defineEmits(['done'])

const showReview = ref(false)
const showAfterSale = ref(false)
const submitting = ref(false)
const current = ref(null)
const reviewForm = reactive({ rating: 5, content: '' })
const reason = ref('')

const openReview = order => {
  current.value = order
  reviewForm.rating = 5
  reviewForm.content = ''
  showReview.value = true
}

const openAfterSale = order => {
  current.value = order
  reason.value = ''
  showAfterSale.value = true
}

const submitReview = async () => {
  submitting.value = true
  try {
    await reviewOrder(current.value.id, { rating: reviewForm.rating, content: reviewForm.content })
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
  if (!reason.value.trim()) return showToast('请填写售后原因')
  submitting.value = true
  try {
    await applyAfterSale(current.value.id, reason.value.trim())
    showToast('售后申请已提交')
    showAfterSale.value = false
    emit('done')
  } catch (e) {
    showToast(e.message)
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
    <div class="popup-actions">
      <van-button block round type="danger" :loading="submitting" @click="submitReview">提交评价</van-button>
    </div>
  </van-popup>

  <van-popup v-model:show="showAfterSale" position="bottom" round class="action-popup">
    <div class="popup-title">申请售后</div>
    <div class="popup-tip">支持 7 天无理由退换，提交后客服会尽快处理，退款金额以订单实付为准。</div>
    <van-field
      v-model="reason"
      type="textarea"
      rows="3"
      maxlength="255"
      show-word-limit
      placeholder="请填写售后原因，如：商品破损 / 与描述不符"
    />
    <div class="popup-actions">
      <van-button block round type="danger" :loading="submitting" @click="submitAfterSale">提交申请</van-button>
    </div>
  </van-popup>
</template>

<style scoped>
.action-popup {
  padding-bottom: 16px;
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
  padding: 0 16px 8px;
  line-height: 1.6;
}
.rate-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  font-size: 14px;
}
.popup-actions {
  padding: 16px;
}
</style>
