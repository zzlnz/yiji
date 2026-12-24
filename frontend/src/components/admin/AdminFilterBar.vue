<script setup>
import { computed, ref, useSlots } from 'vue'

const props = defineProps({
  moreCount: { type: Number, default: 0 },
  collapsible: { type: Boolean, default: true }
})

const slots = useSlots()
const expanded = ref(false)
const hasMore = computed(() => !!slots.more)
</script>

<template>
  <div class="admin-filter-bar">
    <div class="afb-primary">
      <slot name="primary" />
    </div>

    <div v-if="hasMore" class="afb-more" :class="{ 'is-open': expanded }">
      <slot name="more" />
    </div>

    <div class="afb-actions">
      <el-button
        v-if="hasMore && collapsible"
        class="afb-toggle"
        text
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? '收起' : '筛选' }}<span v-if="moreCount" class="afb-count">{{ moreCount }}</span>
      </el-button>
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.admin-filter-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  padding: 11px 0;
  border-top: 1px solid var(--admin-border);
  border-bottom: 1px solid var(--admin-border);
}
.afb-primary,
.afb-more {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.afb-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.afb-toggle { display: none; color: var(--admin-text-2); }
.afb-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  margin-left: 4px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--admin-primary);
  color: var(--admin-on-primary);
  font-size: 10px;
  line-height: 16px;
}
@media (max-width: 767px) {
  .admin-filter-bar { align-items: stretch; gap: 8px; }
  .afb-primary { flex: 1; min-width: 0; }
  .afb-primary :deep(.el-input) { width: 100% !important; }
  .afb-more { display: none; width: 100%; }
  .afb-more.is-open { display: flex; }
  .afb-more :deep(.el-select),
  .afb-more :deep(.el-input) { flex: 1; width: auto !important; }
  .afb-actions { width: 100%; justify-content: flex-end; margin-left: 0; }
  .afb-toggle { display: inline-flex; }
}
</style>
