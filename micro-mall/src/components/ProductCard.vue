<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { formatPrice } from '@/utils/format'
import { pushWithSharedElement } from '@/utils/motion'
import { splitName } from '@/constants/fashion'

const props = defineProps({ product: { type: Object, required: true } })
const router = useRouter()
const imgRef = ref(null)
const loaded = ref(false)
const go = () => pushWithSharedElement(router, `/product/${props.product.id}`, imgRef.value)
const parts = splitName(props.product.name)
</script>

<template>
  <div class="product-card" @click="go">
    <div class="media">
      <img
        ref="imgRef" :src="product.image" :alt="product.name"
        loading="lazy" decoding="async"
        class="fade-img" :class="{ loaded }" @load="loaded = true"
      />
      <span v-if="product.is_new" class="badge">NEW</span>
    </div>
    <div class="info">
      <div v-if="product.brand" class="brand">{{ product.brand }}</div>
      <div class="name">{{ parts.base }}<span v-if="parts.color" class="color"> · {{ parts.color }}</span></div>
      <div class="price-row">
        <span class="price">{{ formatPrice(product.price) }}</span>
        <span v-if="product.original_price" class="origin">{{ formatPrice(product.original_price) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.product-card {
  background: var(--surface);
  border-radius: var(--radius-lg);
  overflow: hidden;
  cursor: pointer;
  border: 1px solid var(--border-1);
  transition: transform var(--duration-fast) var(--ease-out), border-color var(--duration-base) ease;
}
.product-card:active {
  transform: scale(0.98);
}
@media (hover: hover) {
  .product-card:hover {
    border-color: var(--border-2);
  }
  .product-card:hover img.loaded {
    transform: scale(1.03);
  }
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
}
.badge {
  position: absolute;
  top: 8px;
  left: 8px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  padding: 2px 6px;
  background: var(--surface-glass);
  color: var(--text-2);
  border: 1px solid var(--border-1);
}
.info {
  padding: 10px 12px 12px;
}
.brand {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--text-4);
  margin-bottom: 4px;
}
.name {
  font-size: var(--fs-14);
  font-weight: 500;
  color: var(--text-1);
  line-height: 1.4;
  min-height: 2.8em;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.name .color {
  color: var(--text-3);
  font-weight: 400;
  font-size: var(--fs-12);
}
.price-row {
  margin-top: 6px;
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.price {
  color: var(--accent);
  font-size: var(--fs-16);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  font-family: var(--font-mono);
}
.origin {
  color: var(--text-5);
  font-size: 11px;
  text-decoration: line-through;
  font-variant-numeric: tabular-nums;
}
</style>