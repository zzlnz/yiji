<script setup>
import { computed } from 'vue'
import { passwordStrength } from '@/utils/password'

const props = defineProps({ value: { type: String, default: '' } })
const s = computed(() => passwordStrength(props.value))
</script>

<template>
  <div v-if="value" class="pwd-strength">
    <div class="bar">
      <span
        v-for="i in 3" :key="i" class="seg"
        :style="{ background: i <= s.level ? s.color : 'var(--fill-2, #eee)' }"
      />
    </div>
    <span class="label" :style="{ color: s.color }">{{ s.label }}</span>
  </div>
</template>

<style scoped>
.pwd-strength { display: flex; align-items: center; gap: 8px; padding: 4px 0; }
.bar { display: flex; gap: 3px; flex: 1; }
.seg { height: 4px; flex: 1; border-radius: 2px; transition: background 0.3s; }
.label { font-size: 12px; font-weight: 600; min-width: 18px; }
</style>
