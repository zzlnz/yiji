<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showImagePreview, showToast } from 'vant'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'
import { formatPrice } from '@/utils/format'
import PageState from '@/components/PageState.vue'
import EditorialIcon from '@/components/EditorialIcon.vue'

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
const totalCount = computed(() => cart.validList.reduce((n, i) => n + Number(i.quantity || 0), 0))

const toggleAll = async () => {
  const target = allChecked.value ? 0 : 1
  for (const item of cart.validList) {
    if (item.checked !== target) await cart.toggleCheck(item)
  }
}

const previewImage = (item) => {
  if (!item?.image) return
  // 不跳商品详情，直接在当前购物袋页叠加可缩放大图
  showImagePreview({
    images: [item.image],
    closeable: true,
    zoom: true
  })
}

const removingId = ref(null)
const onRemove = async (item) => {
  if (removingId.value) return
  removingId.value = item.id
  try {
    await cart.remove(item)
    showToast('已移除')
  } catch (e) {
    showToast(e.message || '移除失败')
  } finally {
    removingId.value = null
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
    <header class="cart-head">
      <div>
        <span class="eyebrow">BAG / 购物袋</span>
        <h1 class="cart-head__title font-display">已选单品</h1>
      </div>
      <span class="cart-head__count">{{ totalCount }} 件</span>
    </header>

    <div v-if="cart.validList.length" class="cart-tools">
      <button type="button" class="cart-select-all" @click="toggleAll">
        <span class="ed-check" :class="{ on: allChecked }">
          <EditorialIcon v-if="allChecked" name="check" :size="11" />
        </span>
        <span>全选</span>
      </button>
      <span class="cart-tools__note">未选中商品不参与结算</span>
    </div>

    <div v-if="loading" class="cart-skeleton">
      <van-skeleton v-for="n in 3" :key="n" title :row="1" avatar />
    </div>
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!cart.list.length" scene="cart" description="购物袋还是空的" action-text="去逛逛" @action="router.push('/')" />

    <div v-else class="cart-list stagger">
      <van-swipe-cell v-for="(item, i) in cart.validList" :key="item.id" :style="{ '--i': i }">
        <div class="cart-item">
          <button type="button" class="ed-check" :class="{ on: item.checked }" aria-label="选择商品" @click="cart.toggleCheck(item)">
            <EditorialIcon v-if="item.checked" name="check" :size="11" />
          </button>
          <button
            type="button"
            class="cart-item__media"
            :aria-label="`查看 ${item.name} 大图`"
            @click="previewImage(item)"
          >
            <img :src="item.image" :alt="item.name" loading="lazy" />
          </button>
          <div class="cart-item__info">
            <div class="cart-item__top">
              <span class="cart-item__brand">JINGWU</span>
              <button
                type="button"
                class="cart-item__remove"
                :aria-label="`移除 ${item.name}`"
                :disabled="removingId === item.id"
                @click.stop="onRemove(item)"
              >{{ removingId === item.id ? '移除中' : '移除' }}</button>
            </div>
            <div class="cart-item__name" @click="router.push(`/product/${item.productId}`)">{{ item.name }}</div>
            <div v-if="item.skuSpecsText" class="cart-item__spec">{{ item.skuSpecsText }}</div>
            <div class="cart-item__foot">
              <span class="cart-item__price">{{ formatPrice(item.price) }}</span>
              <van-stepper
                :model-value="item.quantity"
                :min="1"
                :max="item.stock"
                integer
                class="cart-stepper"
                @change="onQtyChange(item, $event)"
              />
            </div>
          </div>
        </div>
        <template #right>
          <button type="button" class="cart-del" :disabled="removingId === item.id" @click="onRemove(item)">移除</button>
        </template>
      </van-swipe-cell>
    </div>

    <div v-if="!loading && !error && cart.invalidList.length" class="invalid-section">
      <div class="invalid-header">
        <span>失效商品 · {{ cart.invalidList.length }}</span>
        <button type="button" class="invalid-clear" @click="onClearInvalid">清空</button>
      </div>
      <van-swipe-cell v-for="item in cart.invalidList" :key="item.id">
        <div class="cart-item cart-item--invalid">
          <span class="invalid-tag">已下架</span>
          <button
            type="button"
            class="cart-item__media"
            :aria-label="`查看 ${item.name} 大图`"
            @click="previewImage(item)"
          >
            <img :src="item.image" :alt="item.name" loading="lazy" />
          </button>
          <div class="cart-item__info">
            <div class="cart-item__name">{{ item.name }}</div>
            <div class="cart-item__price">{{ formatPrice(item.price) }}</div>
          </div>
          <button
            type="button"
            class="cart-item__remove cart-item__remove--invalid"
            :aria-label="`移除 ${item.name}`"
            :disabled="removingId === item.id"
            @click.stop="onRemove(item)"
          >{{ removingId === item.id ? '移除中' : '移除' }}</button>
        </div>
        <template #right>
          <button type="button" class="cart-del" :disabled="removingId === item.id" @click="onRemove(item)">移除</button>
        </template>
      </van-swipe-cell>
    </div>

    <div v-if="cart.list.length" class="cart-bar">
      <div class="cart-bar__total">
        <span class="cart-bar__label">合计</span>
        <span class="cart-bar__amount">{{ formatPrice(cart.totalAmount) }}</span>
      </div>
      <button
        type="button"
        class="cart-bar__submit"
        :disabled="!cart.checkedList.length"
        @click="onCheckout"
      >
        去结算（{{ cart.checkedList.length }}）
      </button>
    </div>

  </div>
</template>

<style scoped>
.cart-page {
  background: var(--bg);
  min-height: 70vh;
  /* 结算条 + 底部 Tabbar + 安全区 */
  padding-bottom: calc(150px + env(safe-area-inset-bottom, 0px));
}
.cart-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding: 24px var(--gutter) 18px;
}
.cart-head__title {
  margin: 8px 0 0;
  font-size: 28px;
  font-weight: 300;
  line-height: 1.15;
  letter-spacing: -0.01em;
  color: var(--text-1);
}
.cart-head__count {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--text-4);
  padding-bottom: 4px;
}
.cart-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px var(--gutter);
  border-top: 1px solid var(--border-1);
  border-bottom: 1px solid var(--border-1);
}
.cart-select-all {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 0;
  background: transparent;
  padding: 2px 0;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: 0.1em;
  color: var(--text-2);
  cursor: pointer;
}
.cart-tools__note {
  font-size: 10px;
  letter-spacing: 0.04em;
  color: var(--text-5);
}
.ed-check {
  width: 17px;
  height: 17px;
  border: 1px solid var(--border-3);
  border-radius: 50%;
  background: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 17px;
  padding: 0;
  color: var(--bg);
  cursor: pointer;
  transition: background 0.18s var(--ease-out), border-color 0.18s var(--ease-out);
}
.ed-check.on {
  background: var(--brand-deep);
  border-color: var(--brand-deep);
  color: #fff;
}
[data-theme='dark'] .ed-check.on {
  background: #a6532f;
  border-color: #a6532f;
  color: #fff;
}
.cart-skeleton {
  padding: 16px var(--gutter);
}
.cart-list {
  border-top: 1px solid var(--border-1);
}
.cart-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px var(--gutter);
  background: var(--bg);
  border-bottom: 1px solid var(--border-1);
}
.cart-item__media {
  width: 86px;
  height: 108px;
  flex: 0 0 86px;
  padding: 0;
  border: 0;
  background: var(--fill-2);
  overflow: hidden;
  cursor: pointer;
}
.cart-item__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.cart-item__info {
  flex: 1;
  min-width: 0;
  align-self: stretch;
  display: flex;
  flex-direction: column;
}
.cart-item__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.cart-item__brand {
  font-size: 9px;
  letter-spacing: 0.2em;
  color: var(--text-5);
}
.cart-item__remove {
  flex: none;
  border: 0;
  border-bottom: 1px solid var(--border-2);
  background: transparent;
  padding: 0 0 2px;
  font-family: inherit;
  font-size: 9px;
  letter-spacing: 0.08em;
  color: var(--text-4);
  cursor: pointer;
}
.cart-item__remove:hover {
  color: var(--brand-deep);
  border-color: var(--brand-deep);
}
.cart-item__remove:disabled {
  opacity: 0.45;
  cursor: default;
}
.cart-item__remove--invalid {
  position: absolute;
  top: 14px;
  right: var(--gutter);
}
.cart-item__name {
  margin-top: 5px;
  font-size: 14px;
  line-height: 1.45;
  letter-spacing: 0.01em;
  color: var(--text-1);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  cursor: pointer;
}
.cart-item__spec {
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-4);
}
.cart-item__foot {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.cart-item__price {
  font-family: var(--font-display);
  font-size: 15px;
  font-weight: 400;
  color: var(--text-1);
  font-variant-numeric: lining-nums tabular-nums;
}
.cart-stepper :deep(.van-stepper__minus),
.cart-stepper :deep(.van-stepper__plus) {
  width: 24px;
  height: 24px;
  border: 1px solid var(--border-2);
  border-radius: 0;
  background: transparent;
  color: var(--text-2);
}
.cart-stepper :deep(.van-stepper__input) {
  width: 30px;
  height: 24px;
  background: transparent;
  font-size: 12px;
  color: var(--text-1);
}
.cart-del:disabled { opacity: 0.55; cursor: default; }
.cart-del {
  height: 100%;
  width: 72px;
  border: 0;
  background: var(--brand-deep);
  color: var(--bg);
  font-family: inherit;
  font-size: 11px;
  letter-spacing: 0.16em;
  cursor: pointer;
}
.invalid-section {
  margin-top: 8px;
  border-top: 1px solid var(--border-1);
}
.invalid-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px var(--gutter);
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--text-4);
}
.invalid-clear {
  border: 0;
  background: transparent;
  font-family: inherit;
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--text-3);
  cursor: pointer;
}
.cart-item--invalid { opacity: 0.55; }
.cart-item--invalid { position: relative; }
.invalid-tag {
  position: absolute;
  z-index: 1;
  top: 14px;
  left: calc(var(--gutter) + 4px);
  font-size: 9px;
  letter-spacing: 0.08em;
  padding: 1px 5px;
  background: var(--text-3);
  color: var(--bg);
}
.cart-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px));
  z-index: 50;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px var(--gutter);
  background: rgba(247, 245, 241, 0.97);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--border-1);
}
[data-theme='dark'] .cart-bar { background: rgba(23, 21, 15, 0.97); }
.cart-bar__total {
  flex: 1;
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.cart-bar__label {
  font-size: 10px;
  letter-spacing: 0.16em;
  color: var(--text-4);
}
.cart-bar__amount {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 300;
  color: var(--text-1);
  font-variant-numeric: lining-nums tabular-nums;
}
.cart-bar__submit {
  flex: 0 0 46%;
  height: 46px;
  border: 1px solid var(--border-3);
  background: transparent;
  color: var(--text-1);
  font-family: inherit;
  font-size: 12px;
  letter-spacing: 0.18em;
  border-radius: var(--radius-xs);
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-out), color var(--duration-fast) var(--ease-out);
}
.cart-bar__submit:hover:not(:disabled) {
  border-color: var(--text-3);
}
.cart-bar__submit:disabled {
  border-color: var(--border-1);
  background: transparent;
  color: var(--text-5);
  cursor: not-allowed;
}
.cart-bar__submit:focus-visible {
  outline: none;
  border-color: var(--brand-deep);
}
@media (min-width: 768px) {
  .cart-bar {
    left: 50%;
    right: auto;
    width: 100%;
    max-width: var(--container-max);
    transform: translateX(-50%);
  }
  .cart-bar__submit {
    flex: 0 0 240px;
  }
}

</style>
