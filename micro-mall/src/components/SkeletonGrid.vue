<script setup>
defineProps({ count: { type: Number, default: 4 } })
</script>

<template>
  <div class="skeleton-grid">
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
.sk-img {
  aspect-ratio: 1;
}
.sk-line {
  height: 12px;
  margin: 8px 8px 0;
  border-radius: var(--radius-xs);
}
.sk-line.short {
  width: 50%;
}
</style>
