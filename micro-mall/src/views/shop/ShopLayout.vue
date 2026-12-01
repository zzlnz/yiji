<script setup>
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'
import { useMessageStore } from '@/stores/message'
import MusicToggle from '@/components/MusicToggle.vue'

const route = useRoute()
const router = useRouter()
const cart = useCartStore()
const user = useUserStore()
const msg = useMessageStore()
const showTab = computed(() => route.meta.tab === true)
const cartBadge = computed(() => (cart.count > 0 ? cart.count : ''))
const msgBadge = computed(() => (msg.unread > 0 ? msg.unread : ''))

// 不用 van-tabbar 的 route 模式：所有页签都是 / 的子路由，
// route 模式按 matched 判断会把「首页」误判为始终激活，导致点击不跳转
const TAB_PATHS = { home: '/', category: '/category', message: '/message', cart: '/cart', mine: '/mine' }
const activeTab = computed(() => (TAB_PATHS[route.name] ? route.name : 'home'))
const onTabChange = name => {
  if (TAB_PATHS[name] && route.path !== TAB_PATHS[name]) router.replace(TAB_PATHS[name])
}

onMounted(() => {
  cart.init()
  msg.refresh()
})
watch(() => user.isLogin, () => {
  cart.init()
  msg.refresh()
})
</script>

<template>
  <div class="shop-layout" :style="{ paddingBottom: showTab ? '50px' : '0' }">
    <router-view v-slot="{ Component }">
      <transition name="page" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>
    <MusicToggle />
    <van-tabbar v-if="showTab" :model-value="activeTab" @change="onTabChange">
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
</style>
