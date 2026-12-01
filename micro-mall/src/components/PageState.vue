<script setup>
defineProps({
  type: { type: String, default: 'empty' }, // empty | error
  description: { type: String, default: '' },
  actionText: { type: String, default: '' }
})
defineEmits(['action'])
</script>

<template>
  <div class="page-state">
    <svg v-if="type === 'error'" class="illus" viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <ellipse cx="60" cy="100" rx="30" ry="5" fill="var(--fill-2)" />
      <circle cx="60" cy="56" r="30" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3" />
      <path d="M60 40v20" stroke="var(--brand)" stroke-width="5" stroke-linecap="round" />
      <circle cx="60" cy="70" r="3.5" fill="var(--brand)" />
      <path d="M22 30l6 6M98 30l-6 6M60 12v8" stroke="var(--text-5)" stroke-width="3" stroke-linecap="round" />
    </svg>
    <svg v-else class="illus" viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <ellipse cx="60" cy="100" rx="34" ry="6" fill="var(--fill-2)" />
      <path d="M30 52l30-14 30 14v34l-30 14-30-14z" fill="var(--fill-1)" stroke="var(--text-5)" stroke-width="3" stroke-linejoin="round" />
      <path d="M30 52l30 14 30-14M60 66v34" stroke="var(--text-5)" stroke-width="3" stroke-linejoin="round" />
      <path d="M22 40l8 8M98 40l-8 8M60 20v10" stroke="var(--brand)" stroke-width="3" stroke-linecap="round" opacity="0.55" />
    </svg>
    <p class="desc">{{ description || (type === 'error' ? '加载失败，请检查网络后重试' : '这里空空如也') }}</p>
    <van-button
      v-if="actionText"
      round
      size="small"
      :type="type === 'error' ? 'danger' : 'default'"
      :plain="type !== 'error'"
      @click="$emit('action')"
    >
      {{ actionText }}
    </van-button>
  </div>
</template>

<style scoped>
.page-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 24px;
  animation: fade-up var(--duration-slow) var(--ease-out) both;
}
.illus {
  width: 120px;
  height: 120px;
}
.desc {
  margin: 12px 0 16px;
  font-size: 13px;
  color: var(--text-4);
  text-align: center;
}
</style>
