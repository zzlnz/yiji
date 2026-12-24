<script setup>
defineProps({ count: { type: Number, default: 4 } })
</script>

<template>
  <div class="skeleton-grid" role="status" aria-live="polite" aria-label="正在加载商品">
    <p class="sk-note"><span>LOADING</span>正在整理这一季的单品</p>
    <div v-for="n in count" :key="n" class="sk-card">
      <div class="sk-img shimmer" />
      <div class="sk-line shimmer" />
      <div class="sk-line short shimmer" />
    </div>
  </div>
</template>

<style scoped>
.skeleton-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 12px;
}
.sk-card {
  background: var(--surface);
  border-radius: var(--radius-md);
  overflow: hidden;
  padding-bottom: 10px;
}
.sk-note {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 2px;
  font-family: var(--font-mono);
  font-size: 9px;
  line-height: 1;
  letter-spacing: 0.14em;
  color: var(--text-4);
}
.sk-note span {
  color: var(--text-3);
}
.sk-note::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--border-1);
}
.sk-img {
  aspect-ratio: 4 / 5;
}
.sk-line {
  height: 12px;
  margin: 8px 8px 0;
  border-radius: var(--radius-xs);
}
.sk-line.short {
  width: 50%;
}
@media (prefers-reduced-motion: reduce) {
  .shimmer { animation: none; }
}
</style>
