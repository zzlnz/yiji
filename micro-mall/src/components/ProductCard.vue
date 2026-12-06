<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { formatPriceEditorial } from '@/utils/format'
import { splitName } from '@/constants/fashion'
import { useCartStore } from '@/stores/cart'
import EditorialIcon from './EditorialIcon.vue'

const props = defineProps({ product: { type: Object, required: true } })
const router = useRouter()
const cart = useCartStore()
const imgRef = ref(null)
const loaded = ref(false)
const adding = ref(false)
const removing = ref(false)
const feedback = ref('') // 'added' | 'removed'
const celebrating = computed(() => feedback.value === 'added')
const removed = computed(() => feedback.value === 'removed')
let feedbackTimer = 0

// 以购物袋为准：离开页面再回来，已加购商品仍显示勾
const inCart = computed(() => cart.list.some(i => Number(i.productId) === Number(props.product.id)))

const go = () => router.push(`/product/${props.product.id}`)
const parts = splitName(props.product.name)

const setFeedback = value => {
  feedback.value = value
  clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => { feedback.value = '' }, 1200)
}

const addToBag = async () => {
  if (adding.value || removing.value) return
  feedback.value = ''
  adding.value = true
  try {
    await cart.add(props.product, 1)
    // 先完整展示「已加入」，再收成持续保留的小勾
    setFeedback('added')
  } catch (e) {
    showToast(e?.message || '加入失败，请稍后重试')
  } finally {
    adding.value = false
  }
}

const removeFromBag = async () => {
  if (adding.value || removing.value) return
  const items = cart.list.filter(i => Number(i.productId) === Number(props.product.id))
  if (!items.length) return
  feedback.value = ''
  removing.value = true
  try {
    for (const item of items) await cart.remove(item)
    // 取消后先显示「已取消」，再缩回加号
    setFeedback('removed')
  } catch (e) {
    showToast(e?.message || '取消失败，请稍后重试')
  } finally {
    removing.value = false
  }
}

const toggleBag = () => {
  if (inCart.value) removeFromBag()
  else addToBag()
}

onBeforeUnmount(() => clearTimeout(feedbackTimer))
</script>

<template>
  <article class="product-card" @click="go">
    <div class="media">
      <img
        ref="imgRef" :src="product.image" :alt="product.name"
        loading="lazy" decoding="async"
        class="fade-img" :class="{ loaded }" @load="loaded = true"
      />
      <span v-if="product.is_new" class="badge">NEW</span>
      <button
        class="add"
        :class="{ 'is-celebrating': celebrating, 'is-removed': removed, 'is-in-cart': inCart && !removed }"
        type="button"
        :aria-label="removed ? '已取消加入购物袋' : inCart ? '移出购物袋' : '加入购物袋'"
        :aria-disabled="adding || removing ? 'true' : 'false'"
        @click.stop="toggleBag"
      >
        <span class="add-inner">
          <EditorialIcon :name="removed ? 'minus' : inCart ? 'check' : 'plus'" :size="15" />
          <span class="add-label">{{ removed ? '已取消' : '已加入' }}</span>
        </span>
      </button>
      <span class="sr-only" aria-live="polite">
        {{ celebrating ? '已加入购物袋' : removed ? '已从购物袋移除' : '' }}
      </span>
    </div>
    <div class="info">
      <div v-if="product.brand" class="brand">{{ product.brand }}</div>
      <h3 class="name">{{ parts.base }}</h3>
      <div v-if="parts.color" class="note">{{ parts.color }}</div>
      <div class="price-row">
        <span class="price">{{ formatPriceEditorial(product.price) }}</span>
        <span v-if="product.original_price" class="origin">{{ formatPriceEditorial(product.original_price) }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.product-card {
  background: transparent;
  cursor: pointer;
  min-width: 0;
}
.media {
  position: relative;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  background: var(--fill-2);
}
.media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: opacity var(--duration-base) var(--ease-out), transform 0.9s var(--ease-out);
}
@media (hover: hover) {
  .product-card:hover img.loaded {
    transform: scale(1.04);
  }
}
.badge {
  position: absolute;
  top: 10px;
  left: 10px;
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.16em;
  color: var(--text-2);
}
.add {
  position: absolute;
  right: 10px;
  bottom: 10px;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  overflow: hidden;
  border-radius: 0;
  border: 1px solid var(--border-3);
  background: var(--surface-glass);
  color: var(--text-1);
  cursor: pointer;
  -webkit-backdrop-filter: blur(4px);
  backdrop-filter: blur(4px);
  transition: width 0.24s var(--ease-out), background var(--duration-base) ease,
    border-color var(--duration-base) ease;
}
.add-inner {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-width: 32px;
  gap: 0;
  white-space: nowrap;
  transition: gap 0.2s ease;
}
.add-label {
  max-width: 0;
  opacity: 0;
  overflow: hidden;
  font-size: 9px;
  letter-spacing: 0.08em;
  transition: max-width 0.24s var(--ease-out), opacity 0.18s ease 0.04s;
}
.add.is-in-cart {
  border-color: var(--brand-deep);
  color: var(--text-1);
}
.add.is-celebrating {
  width: 70px;
  background: var(--surface-glass);
  border-color: var(--brand-deep);
  color: var(--text-1);
}
.add.is-celebrating .add-inner { gap: 4px; }
.add.is-celebrating .add-label {
  max-width: 42px;
  opacity: 1;
}
.add.is-removed {
  width: 70px;
  background: var(--surface-glass);
  border-color: var(--border-2);
  color: var(--text-2);
}
.add.is-removed .add-inner { gap: 4px; }
.add.is-removed .add-label {
  max-width: 42px;
  opacity: 1;
}
/* 深色模式：图标一律保持白色，避免切换主题或悬停过渡时出现黑图标 */
[data-theme='dark'] .add,
[data-theme='dark'] .add:hover,
[data-theme='dark'] .add.is-in-cart,
[data-theme='dark'] .add.is-celebrating,
[data-theme='dark'] .add.is-removed {
  color: #fff;
}
.add:hover {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--on-brand);
}
.add.is-in-cart:hover,
.add.is-celebrating:hover,
.add.is-removed:hover {
  background: var(--surface-glass);
  border-color: var(--brand-deep);
  color: var(--text-1);
}
.add.is-removed:hover {
  border-color: var(--border-2);
  color: var(--text-2);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.info {
  padding: 12px 0 0;
}
.brand {
  font-family: var(--font-serif);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-3);
  margin-bottom: 5px;
}
.name {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 15px;
  font-weight: 400;
  line-height: 1.5;
  color: var(--text-1);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.note {
  margin-top: 3px;
  font-size: 10px;
  letter-spacing: 0.04em;
  color: var(--text-4);
}
.price-row {
  margin-top: 8px;
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
.price {
  color: var(--text-1);
  font-size: 13px;
}
.origin {
  color: var(--text-4);
  font-size: 11px;
  text-decoration: line-through;
}
@media (min-width: 768px) {
  .add {
    width: 36px;
    height: 36px;
    opacity: 0;
    transform: translateY(4px);
    transition: width 0.24s var(--ease-out), opacity var(--duration-base) ease,
      transform var(--duration-base) ease, background var(--duration-base) ease;
  }
  .product-card:hover .add,
  .add.is-in-cart,
  .add.is-celebrating,
  .add.is-removed {
    opacity: 1;
    transform: translateY(0);
  }
  .name {
    font-size: 16px;
  }
}
</style>
