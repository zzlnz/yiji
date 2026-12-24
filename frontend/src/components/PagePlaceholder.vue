<script setup>
defineProps({
  title: { type: String, required: true },
  note: { type: String, default: 'P1 骨架占位，后续阶段实现' }
})
</script>

<template>
  <div class="page-placeholder">
    <h2>{{ title }}</h2>
    <p>{{ note }}</p>
  </div>
</template>

<style scoped>
.page-placeholder {
  padding: 48px 16px;
  text-align: center;
}
h2 {
  font-size: 16px;
  font-weight: 500;
  margin: 0 0 8px;
}
p {
  font-size: 12px;
  color: var(--text-4);
  margin: 0;
}
</style>
