<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { formatPrice } from '@/utils/format'
import { pushWithSharedElement } from '@/utils/motion'

const props = defineProps({ product: { type: Object, required: true } })
const router = useRouter()
const imgRef = ref(null)
const go = () => pushWithSharedElement(router, `/product/${props.product.id}`, imgRef.value)
</script>

<template>
  <div class="product-card" @click="go">
    <img ref="imgRef" :src="product.image" :alt="product.name" loading="lazy" decoding="async" />
    <div class="name">{{ product.name }}</div>
    <div class="price-row">
      <span class="price">{{ formatPrice(product.price) }}</span>
      <span v-if="product.original_price" class="origin">{{ formatPrice(product.original_price) }}</span>
    </div>
  </div>
</template>

<style scoped>
.product-card {
  background: var(--surface);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  cursor: pointer;
  transition: transform var(--duration-fast) var(--ease-out);
}
.product-card:active {
  transform: scale(0.97);
}
.product-card img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  display: block;
  background: var(--fill-2);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  animation: img-fade 0.3s var(--ease-out) both;
}
.name {
  padding: 6px 8px 0;
  font-size: var(--fs-14);
  font-weight: 500;
  color: var(--text-1);
  line-height: 1.4;
  height: 2.8em;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.price-row {
  padding: 4px 8px 8px;
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.price {
  color: var(--brand);
  font-size: var(--fs-16);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.origin {
  color: var(--text-5);
  font-size: 12px;
  text-decoration: line-through;
}
</style>
