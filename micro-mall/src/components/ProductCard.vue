<script setup>
import { formatPrice } from '@/utils/format'

defineProps({ product: { type: Object, required: true } })
</script>

<template>
  <div class="product-card" @click="$router.push(`/product/${product.id}`)">
    <img :src="product.image" :alt="product.name" loading="lazy" />
    <div class="name">{{ product.name }}</div>
    <div class="price-row">
      <span class="price">{{ formatPrice(product.price) }}</span>
      <span v-if="product.original_price" class="origin">{{ formatPrice(product.original_price) }}</span>
    </div>
  </div>
</template>

<style scoped>
.product-card {
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
}
.product-card img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  display: block;
  background: #f2f3f5;
}
.name {
  padding: 6px 8px 0;
  font-size: 13px;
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
  color: #ee0a24;
  font-size: 15px;
  font-weight: 600;
}
.origin {
  color: #c8c9cc;
  font-size: 12px;
  text-decoration: line-through;
}
</style>
