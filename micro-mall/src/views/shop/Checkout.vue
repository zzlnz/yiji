<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getProduct, createOrder } from '@/api/shop'
import { useCartStore } from '@/stores/cart'
import { formatPrice } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const cart = useCartStore()

const receiver = ref('')
const address = ref('')
const lines = ref([])
const loading = ref(true)
const submitting = ref(false)

const isDirect = computed(() => !!route.query.productId)
const goods = computed(() => lines.value.reduce((s, l) => s + Number(l.price) * l.quantity, 0))
const freight = computed(() => lines.value.reduce((s, l) => Math.max(s, Number(l.freight || 0)), 0))
const total = computed(() => goods.value + freight.value)

const onSubmit = async () => {
  if (!receiver.value.trim() || !address.value.trim()) {
    showToast('请填写收货人和收货地址')
    return
  }
  submitting.value = true
  try {
    const payload = { receiver: receiver.value.trim(), address: address.value.trim() }
    if (isDirect.value) {
      payload.items = [{ productId: Number(route.query.productId), quantity: Number(route.query.quantity || 1) }]
    }
    const order = await createOrder(payload)
    localStorage.setItem('lastAddress', JSON.stringify({ receiver: receiver.value, address: address.value }))
    if (!isDirect.value) await cart.init()
    router.replace(`/pay/${order.id}`)
  } catch (e) {
    showToast(e.message)
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  try {
    const saved = JSON.parse(localStorage.getItem('lastAddress') || 'null')
    if (saved) {
      receiver.value = saved.receiver
      address.value = saved.address
    }
    if (isDirect.value) {
      const p = await getProduct(route.query.productId)
      lines.value = [{ ...p, quantity: Number(route.query.quantity || 1) }]
    } else {
      await cart.init()
      lines.value = cart.checkedList
      if (!lines.value.length) {
        showToast('请先勾选要结算的商品')
        router.replace('/cart')
      }
    }
  } catch (e) {
    showToast(e.message)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="checkout">
    <van-nav-bar title="订单结算" left-arrow fixed placeholder @click-left="router.back()" />

    <van-loading v-if="loading" class="loading" />
    <template v-else>
      <van-cell-group inset class="address-card">
        <van-field v-model="receiver" label="收货人" placeholder="请输入收货人姓名" />
        <van-field v-model="address" label="收货地址" type="textarea" rows="2" autosize placeholder="请输入收货地址" />
      </van-cell-group>

      <div class="goods-card">
        <div v-for="l in lines" :key="l.id" class="goods-item">
          <img :src="l.image" :alt="l.name" />
          <div class="info">
            <div class="name">{{ l.name }}</div>
            <div class="sub">{{ formatPrice(l.price) }} × {{ l.quantity }}</div>
          </div>
        </div>
        <van-cell title="商品金额" :value="formatPrice(goods)" />
        <van-cell title="运费" :value="freight > 0 ? formatPrice(freight) : '包邮'" />
      </div>

      <van-submit-bar
        :price="Math.round(total * 100)"
        button-text="提交订单"
        :loading="submitting"
        @submit="onSubmit"
      />
    </template>
  </div>
</template>

<style scoped>
.checkout {
  padding-bottom: 60px;
}
.loading {
  margin: 60px auto;
}
.address-card {
  margin-top: 12px;
}
.goods-card {
  background: #fff;
  border-radius: 8px;
  margin: 12px;
  overflow: hidden;
}
.goods-item {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid #f2f3f5;
}
.goods-item img {
  width: 64px;
  height: 64px;
  border-radius: 6px;
  object-fit: cover;
  background: #f2f3f5;
}
.info {
  flex: 1;
  min-width: 0;
}
.info .name {
  font-size: 14px;
  line-height: 1.4;
}
.info .sub {
  font-size: 12px;
  color: #969799;
  margin-top: 4px;
}
</style>
