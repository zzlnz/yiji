<script setup>
defineProps({
  eyebrow: { type: String, default: '' },
  title: { type: String, required: true },
  subtitle: { type: String, default: '' }
})
</script>

<template>
  <header class="admin-page-header">
    <div class="aph-copy">
      <div v-if="eyebrow" class="aph-eyebrow">{{ eyebrow }}</div>
      <h2>{{ title }}</h2>
      <p v-if="subtitle" class="aph-sub">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="aph-actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.admin-page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}
.aph-copy { min-width: 0; }
.aph-eyebrow {
  margin-bottom: 6px;
  color: var(--admin-text-2);
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}
h2 {
  margin: 0;
  color: var(--admin-text-1);
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 500;
  line-height: 1.2;
}
.aph-sub {
  margin: 6px 0 0;
  color: var(--admin-text-2);
  font-size: 13px;
}
.aph-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
}
@media (max-width: 767px) {
  .admin-page-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 14px;
  }
  h2 { font-size: 24px; }
  .aph-actions { width: 100%; }
  .aph-actions :deep(.el-button) { flex: 1; }
}
</style>
