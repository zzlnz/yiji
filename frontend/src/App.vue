<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { transitionName } from '@/utils/transition'

const route = useRoute()
const isAdmin = computed(() => route.path.startsWith('/admin'))
// 只按一级路由分组做顶层换页：子路由切换由 ShopLayout 内部处理，避免整层布局重挂载；
// 顶层动态详情页按实际 path 重挂载，确保 /topics/1 → /topics/2 重新拉取数据
const rootPath = computed(() => (route.matched.length > 1 ? route.matched[0].path : route.path))
</script>

<template>
  <div class="app-shell" :class="{ 'app-shell--admin': isAdmin }">
    <router-view v-slot="{ Component }">
      <transition :name="transitionName">
        <component :is="Component" :key="rootPath" />
      </transition>
    </router-view>
  </div>
</template>

<style>
.app-shell {
  width: 100%;
  max-width: var(--container-max);
  margin-inline: auto;
  min-height: 100%;
  position: relative;
  isolation: isolate;
}
.app-shell--admin {
  max-width: none;
}
/* 桌面端：纸面容器两侧留出呼吸，不拉满整屏 */
@media (min-width: 1440px) {
  .app-shell:not(.app-shell--admin) {
    border-left: 1px solid var(--border-1);
    border-right: 1px solid var(--border-1);
  }
}
</style>
