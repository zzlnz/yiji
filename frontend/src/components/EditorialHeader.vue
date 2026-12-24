<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import EditorialIcon from './EditorialIcon.vue'
import MusicToggle from './MusicToggle.vue'
import ThemeToggle from './ThemeToggle.vue'

const router = useRouter()
const keyword = ref('')
const showMenu = ref(false)

const onSearch = () => {
  const kw = keyword.value.trim()
  if (!kw) return
  router.push({ path: '/search', query: { keyword: kw } })
  keyword.value = ''
}

const services = [
  { index: '01', label: '首页', to: '/' },
  { index: '02', label: '分类', to: '/category' },
  { index: '03', label: '限时', to: '/seckill' },
  { index: '04', label: '专题', to: '/topics' },
  { index: '05', label: '品牌馆', to: '/brands' },
  { index: '06', label: '资讯', to: '/articles' },
  { index: '07', label: '签到', to: '/checkin' },
  { index: '08', label: '钱包', to: '/wallet' },
  { index: '09', label: '积分', to: '/points-mall' },
  { index: '10', label: '我的订单', to: '/orders' },
  { index: '11', label: '购物袋', to: '/cart' },
  { index: '12', label: '我的', to: '/mine' },
  { index: '13', label: '在线客服', to: '/message' }
]

const go = to => {
  showMenu.value = false
  router.push(to)
}
</script>

<template>
  <header class="ed-header">
    <div class="ed-header__inner">
      <button class="ed-icon-btn" type="button" aria-label="打开菜单" @click="showMenu = true">
        <EditorialIcon name="menu" :size="19" />
      </button>

      <form class="ed-search" @submit.prevent="onSearch">
        <EditorialIcon name="search" :size="16" class="ed-search__ico" />
        <input
          v-model="keyword"
          type="search"
          placeholder="搜索大衣、针织、连衣裙…"
          autocomplete="off"
          aria-label="搜索商品"
        />
      </form>

      <div class="ed-header__actions">
        <MusicToggle inline />
        <ThemeToggle />
      </div>
    </div>

    <van-popup v-model:show="showMenu" position="left" teleport="body" class="ed-menu">
      <div class="ed-menu__head">
        <div class="eyebrow">JINGWU · INDEX</div>
        <div class="ed-menu__title font-display">服务</div>
      </div>
      <nav class="ed-menu__list">
        <button v-for="s in services" :key="s.to" type="button" class="ed-menu__item" @click="go(s.to)">
          <span class="ed-menu__no">{{ s.index }}</span>
          <span class="ed-menu__label">{{ s.label }}</span>
          <EditorialIcon name="arrow-right" :size="15" />
        </button>
      </nav>
      <div class="ed-menu__foot">
        <span>静物 JINGWU</span>
        <span>© 2026</span>
      </div>
    </van-popup>
  </header>
</template>

<style scoped>
.ed-header {
  position: sticky;
  top: 0;
  z-index: 50;
  background: rgba(247, 245, 241, 0.94);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border-1);
}
[data-theme='dark'] .ed-header {
  background: rgba(23, 21, 15, 0.94);
}
.ed-header__inner {
  height: 56px;
  padding: 0 var(--gutter);
  display: flex;
  align-items: center;
  gap: 10px;
}
.ed-icon-btn {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  padding: 0;
  background: none;
  border: 0;
  color: var(--text-1);
  cursor: pointer;
  transition: color var(--duration-base) ease;
}
.ed-icon-btn:hover {
  color: var(--accent);
}
.ed-search {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid var(--border-2);
  padding: 4px 0;
  transition: border-color var(--duration-base) ease;
}
.ed-search:focus-within {
  border-color: var(--accent);
}
.ed-search__ico {
  color: var(--text-3);
}
.ed-search input {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: 0;
  outline: none;
  font-size: 13px;
  color: var(--text-1);
  line-height: 1.4;
}
.ed-search input::placeholder {
  color: var(--text-3);
  opacity: 0.9;
}
.ed-search input::-webkit-search-cancel-button {
  -webkit-appearance: none;
}
.ed-header__actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

/* 菜单抽屉 */
.ed-menu {
  width: 82vw;
  max-width: 360px;
  height: 100%;
  background: var(--fill-1);
  display: flex;
  flex-direction: column;
}
.ed-menu__head {
  padding: 28px 24px 20px;
  border-bottom: 1px solid var(--border-1);
}
.ed-menu__title {
  font-size: 28px;
  margin-top: 8px;
  color: var(--text-1);
}
.ed-menu__list {
  flex: 1;
  padding: 8px 24px;
}
.ed-menu__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 15px 0;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--border-1);
  color: var(--text-1);
  text-align: left;
  cursor: pointer;
}
.ed-menu__no {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--text-4);
  width: 18px;
}
.ed-menu__label {
  flex: 1;
  font-family: var(--font-serif);
  font-size: 15px;
}
.ed-menu__item :deep(.ed-ico) {
  color: var(--text-4);
}
.ed-menu__foot {
  display: flex;
  justify-content: space-between;
  padding: 18px 24px calc(22px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--border-1);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  color: var(--text-4);
}

@media (min-width: 768px) {
  .ed-header__inner {
    height: 64px;
    gap: 18px;
  }
  .ed-search input {
    font-size: 14px;
  }
  .ed-menu {
    max-width: 420px;
  }
}
</style>
