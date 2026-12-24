<script setup>
import { useRouter } from 'vue-router'
import EditorialIcon from './EditorialIcon.vue'
import MusicToggle from './MusicToggle.vue'
import ThemeToggle from './ThemeToggle.vue'

defineProps({
  title: { type: String, default: '' },
  back: { type: Boolean, default: true },
  music: { type: Boolean, default: true }
})

const router = useRouter()
const goBack = () => {
  if (window.history.length > 1) router.back()
  else router.push('/')
}
</script>

<template>
  <header class="ed-nav">
    <div class="ed-nav__inner">
      <div class="ed-nav__left">
        <button v-if="back" class="ed-nav__back" type="button" aria-label="返回" @click="goBack">
          <EditorialIcon name="arrow-left" :size="18" />
          <span>返回</span>
        </button>
      </div>
      <h1 class="ed-nav__title">{{ title }}</h1>
      <div class="ed-nav__right">
        <slot name="right">
          <MusicToggle v-if="music" inline />
          <ThemeToggle />
        </slot>
      </div>
    </div>
  </header>
</template>

<style scoped>
.ed-nav {
  position: sticky;
  top: 0;
  z-index: 45;
  background: rgba(247, 245, 241, 0.94);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border-1);
}
[data-theme='dark'] .ed-nav {
  background: rgba(23, 21, 15, 0.94);
}
.ed-nav__inner {
  height: 52px;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 0 var(--gutter);
  max-width: var(--container-max);
  margin-inline: auto;
}
.ed-nav__left {
  justify-self: start;
}
.ed-nav__right {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 2px;
}
.ed-nav__back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0;
  background: none;
  border: 0;
  color: var(--text-1);
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  cursor: pointer;
  transition: color var(--duration-base) ease;
}
.ed-nav__back:hover {
  color: var(--accent);
}
.ed-nav__title {
  margin: 0;
  font-family: var(--font-serif);
  font-weight: 400;
  font-size: 16px;
  letter-spacing: 0.02em;
  color: var(--text-1);
  white-space: nowrap;
}
.ed-nav__icon {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  padding: 0;
  background: none;
  border: 0;
  color: var(--text-1);
  cursor: pointer;
}
.ed-nav__icon:hover {
  color: var(--accent);
}
@media (min-width: 768px) {
  .ed-nav__inner {
    height: 56px;
  }
}
</style>
