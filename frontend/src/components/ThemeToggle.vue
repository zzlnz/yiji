<script setup>
import { computed } from 'vue'
import { showToast } from 'vant'
import { applyTheme, effectiveTheme, THEME_LABELS } from '@/utils/theme'
import EditorialIcon from './EditorialIcon.vue'

const isDark = computed(() => effectiveTheme.value === 'dark')
const nextLabel = computed(() => (isDark.value ? '暖纸' : '暖墨'))
const ariaLabel = computed(() => `切换为${nextLabel.value}模式`)

const toggle = () => {
  const next = isDark.value ? 'light' : 'dark'
  applyTheme(next)
  showToast(`已切换：${THEME_LABELS[next]}`)
}
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :aria-label="ariaLabel"
    :title="ariaLabel"
    @click="toggle"
  >
    <EditorialIcon :name="isDark ? 'sun' : 'moon'" :size="18" />
  </button>
</template>

<style scoped>
.theme-toggle {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: none;
  color: var(--text-1);
  cursor: pointer;
  transition: color var(--duration-base) ease;
}
.theme-toggle:hover { color: var(--accent); }
</style>
