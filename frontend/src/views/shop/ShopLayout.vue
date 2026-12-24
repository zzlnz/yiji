<script setup>
import { computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'
import { useMessageStore } from '@/stores/message'
import { useNotificationStore } from '@/stores/notification'
import EditorialHeader from '@/components/EditorialHeader.vue'
import ShopTabBar from '@/components/ShopTabBar.vue'
import { transitionName } from '@/utils/transition'

const route = useRoute()
const cart = useCartStore()
const user = useUserStore()
const msg = useMessageStore()
const notif = useNotificationStore()
const showTab = computed(() => route.meta.tab === true)

let unreadTimer = null
const refreshUnread = () => {
  if (document.visibilityState === 'hidden') return
  msg.refresh()
  notif.refresh()
}
const onVisibilityChange = () => {
  if (document.visibilityState === 'visible') refreshUnread()
}

// 初始化失败由购物车页展示重试态，这里静默避免未捕获 rejection
onMounted(() => {
  cart.init().catch(() => {})
  refreshUnread()
  // 后台客服回复没有推送通道，轮询群组未读数，保证前台能及时出现红点
  unreadTimer = window.setInterval(refreshUnread, 10000)
  document.addEventListener('visibilitychange', onVisibilityChange)
})
onBeforeUnmount(() => {
  if (unreadTimer) clearInterval(unreadTimer)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
watch(() => user.isLogin, () => {
  cart.init().catch(() => {})
  refreshUnread()
})
</script>

<template>
  <div class="shop-layout" :style="{ paddingBottom: showTab ? 'calc(var(--tabbar-h) + env(safe-area-inset-bottom))' : '0' }">
    <EditorialHeader />
    <div class="page-stage">
      <router-view v-slot="{ Component }">
        <!-- 页面与底部 Tabbar 作为同一层一起淡入淡出，避免切页时底栏突然消失/出现 -->
        <transition :name="transitionName">
          <div class="page-shell" :key="route.path">
            <component :is="Component" :key="route.path" />
            <ShopTabBar v-if="showTab" />
          </div>
        </transition>
      </router-view>
    </div>
  </div>
</template>

<style scoped>
.shop-layout {
  min-height: 100vh;
  background: var(--fill-1);
}
.page-stage {
  position: relative;
  isolation: isolate;
}
.page-shell {
  min-height: calc(100vh - var(--header-h, 56px));
}
@media (min-width: 1024px) {
  .shop-layout { padding-bottom: 0 !important; }
}
</style>
