<script setup>
import { formatPriceEditorial } from '@/utils/format'

const props = defineProps({
  value: { type: [Number, String], required: true },
  original: { type: [Number, String], default: '' },
  size: { type: String, default: 'md' }
})

const text = () => formatPriceEditorial(props.value)
</script>

<template>
  <span class="price-tag" :class="`price-tag--${size}`">
    <span class="price-tag__main">{{ text() }}</span>
    <span v-if="original" class="price-tag__was">{{ formatPriceEditorial(original) }}</span>
  </span>
</template>

<style scoped>
.price-tag {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  color: var(--text-1);
  letter-spacing: -0.01em;
}
.price-tag__main {
  font-size: 13px;
}
.price-tag__was {
  font-size: 11px;
  color: var(--text-4);
  text-decoration: line-through;
}
.price-tag--lg .price-tag__main {
  font-size: 22px;
  letter-spacing: -0.02em;
}
.price-tag--lg .price-tag__was {
  font-size: 12px;
}
.price-tag--sm .price-tag__main {
  font-size: 12px;
}
</style>
