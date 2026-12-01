<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'
import { formatPrice } from '@/utils/format'

const router = useRouter()
const cart = useCartStore()
const user = useUserStore()

const allChecked = computed(() => cart.list.length > 0 && cart.list.every(i => i.checked))

const toggleAll = async () => {
  const target = allChecked.value ? 0 : 1
  for (const item of cart.list) {
    if (item.checked !== target) await cart.toggleCheck(item)
  }
}

const onQtyChange = async (item, val) => {
  try {
    await cart.updateQty(item, val)
  } catch (e) {
    showToast(e.message)
    await cart.init()
  }
}

const onCheckout = () => {
  if (!cart.checkedList.length) return
  if (!user.isUser) {
    router.push({ path: '/login', query: { redirect: '/checkout' } })
    return
  }
  router.push('/checkout')
}
</script>

<template>
  <div class="cart-page">
    <div class="cart-header">
      <span>购物车</span>
      <van-checkbox v-if="cart.list.length" :model-value="allChecked" @click="toggleAll">全选</van-checkbox>
    </div>

    <van-empty v-if="!cart.list.length" description="购物车还是空的">
      <van-button round type="danger" size="small" @click="router.push('/')">去逛逛</van-button>
    </van-empty>

    <div v-else class="cart-list">
      <van-swipe-cell v-for="item in cart.list" :key="item.id">
        <div class="cart-item">
          <van-checkbox :model-value="!!item.checked" @click="cart.toggleCheck(item)" />
          <img :src="item.image" :alt="item.name" @click="router.push(`/product/${item.productId}`)" />
          <div class="info">
            <div class="name">{{ item.name }}</div>
            <div class="bottom">
              <span class="price">{{ formatPrice(item.price) }}</span>
              <van-stepper
                :model-value="item.quantity"
                :min="1"
                :max="item.stock"
                integer
                @change="onQtyChange(item, $event)"
              />
            </div>
          </div>
        </div>
        <template #right>
          <van-button square type="danger" text="删除" class="del-btn" @click="cart.remove(item)" />
        </template>
      </van-swipe-cell>
    </div>

    <van-submit-bar
      :price="Math.round(cart.totalAmount * 100)"
      :button-text="`结算(${cart.checkedList.length})`"
      :disabled="!cart.checkedList.length"
      @submit="onCheckout"
    />
  </div>
</template>

<style scoped>
.cart-page {
  padding-bottom: 60px;
}
.cart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  font-size: 16px;
  font-weight: 600;
  background: #fff;
}
.cart-list {
  margin: 8px 12px;
}
.cart-item {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #fff;
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 8px;
}
.cart-item img {
  width: 80px;
  height: 80px;
  border-radius: 6px;
  object-fit: cover;
  background: #f2f3f5;
  cursor: pointer;
}
.info {
  flex: 1;
  min-width: 0;
}
.info .name {
  font-size: 14px;
  line-height: 1.4;
  height: 2.8em;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
}
.price {
  color: #ee0a24;
  font-weight: 600;
}
.del-btn {
  height: 100%;
}
</style>
