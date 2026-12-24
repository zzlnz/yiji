<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCartStore } from '@/stores/cart'
import { useMessageStore } from '@/stores/message'
import { useNotificationStore } from '@/stores/notification'
import EditorialIcon from './EditorialIcon.vue'
import { warmHomeHero } from '@/utils/heroPreload'
import { warmCategoryData } from '@/utils/categoryCache'

const route = useRoute()
const router = useRouter()
const cart = useCartStore()
const msg = useMessageStore()
const notif = useNotificationStore()

const tabs = [
  { name: 'home', label: '首页', icon: 'home', path: '/' },
  { name: 'category', label: '分类', icon: 'grid', path: '/category' },
  { name: 'message', label: '消息', icon: 'chat', path: '/message' },
  { name: 'cart', label: '购物袋', icon: 'bag', path: '/cart' },
  { name: 'mine', label: '我的', icon: 'user', path: '/mine' }
]

const activeName = computed(() => (tabs.some(t => t.name === route.name) ? route.name : 'home'))
const activeIndex = computed(() => Math.max(0, tabs.findIndex(t => t.name === activeName.value)))
const cartBadge = computed(() => (cart.count > 0 ? cart.count : ''))
const msgBadge = computed(() => {
  const n = (msg.unread || 0) + (notif.unread || 0)
  return n > 0 ? (n > 99 ? '99+' : n) : ''
})

const warmTab = tab => {
  if (tab.path === '/') warmHomeHero()
  else if (tab.path === '/category') warmCategoryData()
}

const go = tab => {
  warmTab(tab)
  if (route.path !== tab.path) router.replace(tab.path)
}
</script>

<template>
  <nav class="ed-tabbar" aria-label="主导航">
    <span class="ed-tabbar__indicator" :style="{ transform: `translateX(${activeIndex * 100}%)` }" aria-hidden="true" />
    <button
      v-for="tab in tabs"
      :key="tab.name"
      type="button"
      class="ed-tab"
      :class="{ 'is-active': activeName === tab.name }"
      :aria-current="activeName === tab.name ? 'page' : undefined"
      @click="go(tab)"
      @pointerdown="warmTab(tab)"
      @mouseenter="warmTab(tab)"
      @focus="warmTab(tab)"
    >
      <span class="ed-tab__icon">
        <EditorialIcon :name="tab.icon" :size="20" />
        <span v-if="tab.name === 'cart' && cartBadge" class="ed-tab__badge">{{ cartBadge }}</span>
        <span v-else-if="tab.name === 'message' && msgBadge" class="ed-tab__badge">{{ msgBadge }}</span>
      </span>
      <span class="ed-tab__label">{{ tab.label }}</span>
    </button>
  </nav>
</template>

<style scoped>
.ed-tabbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 55;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  height: calc(62px + env(safe-area-inset-bottom, 0px));
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: rgba(247, 245, 241, 0.96);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--border-1);
}
[data-theme='dark'] .ed-tabbar {
  background: rgba(23, 21, 15, 0.96);
}
.ed-tabbar__indicator {
  position: absolute;
  top: 0;
  left: 0;
  width: 20%;
  height: 1px;
  pointer-events: none;
  transition: transform 0.45s var(--ease-out);
}
.ed-tabbar__indicator::after {
  content: '';
  position: absolute;
  top: 0;
  left: calc(50% - 12px);
  width: 24px;
  height: 1px;
  background: var(--accent);
}
.ed-tab {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 6px 0;
  background: none;
  border: 0;
  color: var(--text-3);
  cursor: pointer;
  transition: color var(--duration-base) ease;
}
.ed-tab.is-active {
  color: var(--accent);
}
.ed-tab__icon {
  position: relative;
  display: block;
}
.ed-tab__label {
  font-size: 10px;
  line-height: 1.2;
  letter-spacing: 0.1em;
}
.ed-tab__badge {
  position: absolute;
  top: -4px;
  right: -8px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  background: var(--accent);
  color: var(--on-brand);
  font-family: var(--font-mono);
  font-size: 9px;
  line-height: 14px;
  text-align: center;
}
@media (min-width: 1024px) {
  .ed-tabbar { display: none; }
}
@media (min-width: 768px) {
  .ed-tabbar {
    left: 50%;
    right: auto;
    width: 100%;
    max-width: var(--container-max);
    transform: translateX(-50%);
    height: 58px;
    border-left: 1px solid var(--border-1);
    border-right: 1px solid var(--border-1);
  }
}
</style>
