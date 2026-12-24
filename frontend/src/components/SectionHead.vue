<script setup>
import { useRouter } from 'vue-router'
import EditorialIcon from './EditorialIcon.vue'

const props = defineProps({
  index: { type: String, default: '' },
  en: { type: String, default: '' },
  title: { type: String, required: true },
  linkText: { type: String, default: '' },
  to: { type: [String, Object], default: '' }
})
const emit = defineEmits(['link'])
const router = useRouter()

const onLink = () => {
  if (props.to) router.push(props.to)
  emit('link')
}
</script>

<template>
  <div class="sec-head">
    <div class="sec-head__main">
      <div v-if="index || en" class="sec-head__eyebrow eyebrow">
        <span v-if="index">{{ index }}</span>
        <span v-if="index && en" class="sec-head__slash">/</span>
        <span v-if="en">{{ en }}</span>
      </div>
      <h2 class="sec-head__title">{{ title }}</h2>
    </div>
    <div class="sec-head__side">
      <slot name="side" />
      <button v-if="linkText" class="sec-head__link" type="button" @click="onLink">
        <span>{{ linkText }}</span>
        <EditorialIcon name="arrow-right" :size="14" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.sec-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 28px;
}
.sec-head__eyebrow {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
}
.sec-head__slash {
  color: var(--text-4);
}
.sec-head__title {
  margin: 0;
  font-family: var(--font-serif);
  font-weight: 400;
  font-size: 28px;
  line-height: 1.2;
  letter-spacing: -0.01em;
  color: var(--text-1);
}
.sec-head__link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  padding: 0 0 4px;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--border-2);
  color: var(--text-3);
  font-size: 11px;
  letter-spacing: 0.08em;
  cursor: pointer;
  transition: color var(--duration-base) ease, border-color var(--duration-base) ease;
}
.sec-head__side {
  display: flex;
  align-items: center;
  gap: 18px;
  flex: none;
  padding-bottom: 4px;
}
.sec-head__link:hover {
  color: var(--accent);
  border-color: var(--accent);
}
@media (min-width: 768px) {
  .sec-head {
    margin-bottom: 36px;
  }
  .sec-head__title {
    font-size: 34px;
  }
}
</style>
