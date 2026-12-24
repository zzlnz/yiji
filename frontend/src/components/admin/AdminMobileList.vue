<script setup>
defineProps({
  loading: { type: Boolean, default: false },
  empty: { type: Boolean, default: false },
  emptyText: { type: String, default: '暂无数据' }
})
</script>

<template>
  <section class="admin-mobile-list" v-loading="loading">
    <slot />
    <el-empty v-if="empty && !loading" :description="emptyText" :image-size="64" />
  </section>
</template>

