<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showSuccessToast } from 'vant'
import { getOrder, payOrder } from '@/api/shop'
import { formatPrice, orderStatusText } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const order = ref(null)
const loading = ref(true)
const paying = ref(false)

const onPay = async () => {
  paying.value = true
  try {
    await payOrder(order.value.id)
    showSuccessToast('支付成功')
    setTimeout(() => router.replace(`/order/${order.value.id}`), 800)
  } catch (e) {
    showToast(e.message)
  } finally {
    paying.value = false
  }
}

onMounted(async () => {
  try {
    order.value = await getOrder(route.params.id)
  } catch (e) {
    showToast(e.message)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="pay-page">
    <van-nav-bar title="模拟支付" left-arrow fixed placeholder @click-left="router.back()" />
    <van-loading v-if="loading" class="loading" />
    <template v-else-if="order">
      <div class="pay-card">
        <div class="label">订单编号 {{ order.order_no }}</div>
        <div class="amount">{{ formatPrice(order.total_amount) }}</div>
        <div class="status">当前状态：{{ orderStatusText[order.status] }}</div>
      </div>
      <div class="pay-actions">
        <template v-if="order.status === 'pending_payment'">
          <van-button block round type="danger" :loading="paying" @click="onPay">
            模拟支付（演示环境，不产生真实扣款）
          </van-button>
          <van-button block round plain class="cancel" @click="router.replace('/orders?status=pending_payment')">
            暂不支付
          </van-button>
        </template>
        <van-button v-else block round type="primary" @click="router.replace(`/order/${order.id}`)">
          查看订单
        </van-button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.loading {
  margin: 60px auto;
}
.pay-card {
  background: #fff;
  margin: 16px 12px;
  border-radius: 12px;
  padding: 32px 16px;
  text-align: center;
}
.label {
  font-size: 12px;
  color: #969799;
}
.amount {
  font-size: 36px;
  font-weight: 700;
  color: #ee0a24;
  margin: 12px 0;
}
.status {
  font-size: 13px;
  color: #646566;
}
.pay-actions {
  margin: 24px 16px;
}
.cancel {
  margin-top: 12px;
}
</style>
