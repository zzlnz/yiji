<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'
import { formatPrice } from '@/utils/format'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const cart = useCartStore()
const user = useUserStore()

const loading = ref(false)
const error = ref(false)
const load = async () => {
  loading.value = true
  error.value = false
  try {
    await cart.init()
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  if (user.isUser && !cart.ready) load()
})

const allChecked = computed(() => cart.validList.length > 0 && cart.validList.every(i => i.checked))

const toggleAll = async () => {
  const target = allChecked.value ? 0 : 1
  for (const item of cart.validList) {
    if (item.checked !== target) await cart.toggleCheck(item)
  }
}

const onClearInvalid = async () => {
  try {
    await cart.clearInvalid()
    showToast('已清空失效商品')
  } catch (e) {
    showToast(e.message)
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
      <van-checkbox v-if="cart.validList.length" :model-value="allChecked" @click="toggleAll">全选</van-checkbox>
    </div>

    <div v-if="loading" class="cart-skeleton">
      <van-skeleton v-for="n in 3" :key="n" title :row="1" avatar />
    </div>
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!cart.list.length" scene="cart" description="购物车还是空的" action-text="去逛逛" @action="router.push('/')" />

    <div v-else class="cart-list stagger">
      <van-swipe-cell v-for="(item, i) in cart.validList" :key="item.id" :style="{ '--i': i }">
        <div class="cart-item">
          <van-checkbox :model-value="!!item.checked" @click="cart.toggleCheck(item)" />
          <img :src="item.image" :alt="item.name" loading="lazy" @click="router.push(`/product/${item.productId}`)" />
          <div class="info">
            <div class="name">{{ item.name }}</div>
            <div v-if="item.skuSpecsText" class="specs">{{ item.skuSpecsText }}</div>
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

    <div v-if="!loading && !error && cart.invalidList.length" class="invalid-section">
      <div class="invalid-header">
        <span>失效商品（{{ cart.invalidList.length }}）</span>
        <span class="clear" @click="onClearInvalid">清空</span>
      </div>
      <van-swipe-cell v-for="item in cart.invalidList" :key="item.id">
        <div class="cart-item invalid">
          <van-tag type="default" class="invalid-tag">已下架</van-tag>
          <img :src="item.image" :alt="item.name" loading="lazy" />
          <div class="info">
            <div class="name">{{ item.name }}</div>
            <div class="invalid-price">{{ formatPrice(item.price) }}</div>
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
/* 结算栏与 tabbar 默认都固定在 bottom:0 且结算栏 z-index 更高，会整条盖住页签导致无法离开购物车；
   将结算栏上移到 tabbar 正上方（tabbar 高 50px + 安全区） */
.cart-page :deep(.van-submit-bar) {
  bottom: calc(50px + env(safe-area-inset-bottom));
}
.cart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  font-weight: 500;
  background: var(--surface);
}
.cart-skeleton {
  margin: 8px 12px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 12px;
}
.cart-list {
  margin: 8px 12px;
}
.cart-item {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--surface);
  border-radius: var(--radius-md);
  border: 1px solid var(--border-1);
  padding: 12px;
  margin-bottom: var(--space-3);
}
.cart-item img {
  width: 72px;
  height: 90px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--fill-2);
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
.info .specs {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 2px;
}
.bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
}
.price {
  color: var(--text-1);
  font-family: var(--font-mono);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.del-btn {
  height: 100%;
}
.invalid-section {
  margin: 16px 12px 8px;
}
.invalid-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
  padding: 0 4px 8px;
}
.clear {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-4);
  cursor: pointer;
}
.cart-item.invalid img {
  filter: grayscale(1);
  opacity: 0.6;
}
.cart-item.invalid .name {
  color: var(--text-4);
}
.invalid-tag {
  flex-shrink: 0;
}
.invalid-price {
  font-size: 12px;
  color: var(--text-5);
  margin-top: 6px;
}
</style>
