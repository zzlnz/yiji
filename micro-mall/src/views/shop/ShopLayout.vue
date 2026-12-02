<script setup>
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'
import { useMessageStore } from '@/stores/message'
import { useNotificationStore } from '@/stores/notification'
import MusicToggle from '@/components/MusicToggle.vue'
import FloatingWidget from '@/components/FloatingWidget.vue'
import { vtActive } from '@/utils/motion'
import { transitionName } from '@/utils/transition'

const route = useRoute()
const router = useRouter()
const cart = useCartStore()
const user = useUserStore()
const msg = useMessageStore()
const notif = useNotificationStore()
const showTab = computed(() => route.meta.tab === true)
const cartBadge = computed(() => (cart.count > 0 ? cart.count : ''))
// 消息 tab 角标 = 客服未读 + 系统通知未读之和
const msgBadge = computed(() => {
  const n = (msg.unread || 0) + (notif.unread || 0)
  return n > 0 ? n : ''
})

// 不用 van-tabbar 的 route 模式：所有页签都是 / 的子路由，
// route 模式按 matched 判断会把「首页」误判为始终激活，导致点击不跳转
const TAB_PATHS = { home: '/', category: '/category', message: '/message', cart: '/cart', mine: '/mine' }
const activeTab = computed(() => (TAB_PATHS[route.name] ? route.name : 'home'))
const onTabChange = name => {
  if (TAB_PATHS[name] && route.path !== TAB_PATHS[name]) router.replace(TAB_PATHS[name])
}

// 初始化失败由购物车页展示重试态，这里静默避免未捕获 rejection
onMounted(() => {
  cart.init().catch(() => {})
  msg.refresh()
  notif.refresh()
})
watch(() => user.isLogin, () => {
  cart.init().catch(() => {})
  msg.refresh()
  notif.refresh()
})
</script>

<template>
  <div class="shop-layout" :style="{ paddingBottom: showTab ? 'calc(50px + env(safe-area-inset-bottom))' : '0' }">
    <router-view v-slot="{ Component }">
      <!-- 共享元素转场期间关闭 CSS 过渡（:css=false 即时切换），避免与浏览器快照动画叠加 -->
      <transition :name="vtActive ? 'page' : transitionName" mode="out-in" :css="!vtActive">
        <component :is="Component" />
      </transition>
    </router-view>
    <MusicToggle />
    <FloatingWidget />
    <van-tabbar v-if="showTab" safe-area-inset-bottom :model-value="activeTab" @change="onTabChange">
      <van-tabbar-item name="home" icon="home-o">首页</van-tabbar-item>
      <van-tabbar-item name="category" icon="apps-o">分类</van-tabbar-item>
      <van-tabbar-item name="message" icon="chat-o" :badge="msgBadge">消息</van-tabbar-item>
      <van-tabbar-item name="cart" icon="cart-o" :badge="cartBadge">购物车</van-tabbar-item>
      <van-tabbar-item name="mine" icon="user-o">我的</van-tabbar-item>
    </van-tabbar>
  </div>
</template>

<style scoped>
.shop-layout {
  min-height: 100%;
}
@media (min-width: 768px) {
  .shop-layout {
    max-width: var(--shop-max-width);
    margin: 0 auto;
    min-height: 100vh;
    background: var(--fill-1);
    box-shadow: var(--shadow-lg);
  }
}
</style>
