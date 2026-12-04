<script setup>
defineProps({
  loading: { type: Boolean, default: false }
})
</script>

<template>
  <section class="admin-table-card">
    <div v-if="$slots.header" class="atc-head">
      <slot name="header" />
    </div>
    <div class="atc-body" v-loading="loading">
      <slot />
    </div>
    <footer v-if="$slots.footer" class="atc-foot">
      <slot name="footer" />
    </footer>
  </section>
</template>

<style scoped>
.admin-table-card {
  overflow: hidden;
  border: 1px solid var(--admin-border);
  border-radius: var(--radius-xs);
  background: var(--admin-surface);
}
.atc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--admin-border);
}
.atc-body { overflow-x: auto; }
.atc-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 12px 16px;
  border-top: 1px solid var(--admin-border);
}
.atc-body :deep(.el-table) {
  --el-table-border-color: var(--admin-border);
  --el-table-header-bg-color: var(--admin-fill);
}
.atc-foot :deep(.el-pagination) { margin: 0; }
@media (max-width: 767px) {
  .atc-head { padding: 12px 14px; }
  .atc-foot { padding: 10px 12px; justify-content: center; overflow-x: auto; }
}
</style>
