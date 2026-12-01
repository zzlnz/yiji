<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import MusicToggle from '@/components/MusicToggle.vue'

const route = useRoute()
const router = useRouter()
const user = useUserStore()

const navItems = [
  { path: '/admin/dashboard', label: '首页' },
  { path: '/admin/categories', label: '分类管理' },
  { path: '/admin/products', label: '商品管理' },
  { path: '/admin/orders', label: '订单管理' },
  { path: '/admin/after-sales', label: '售后管理' },
  { path: '/admin/users', label: '用户管理' },
  { path: '/admin/coupons', label: '优惠券管理' },
  { path: '/admin/seckill', label: '秒杀活动' },
  { path: '/admin/profile', label: '个人中心' }
]

// 窄屏侧栏改为 off-canvas 抽屉
const isMobile = ref(window.innerWidth < 768)
const drawer = ref(false)
const onResize = () => {
  isMobile.value = window.innerWidth < 768
  if (!isMobile.value) drawer.value = false
}
onMounted(() => window.addEventListener('resize', onResize))
onBeforeUnmount(() => window.removeEventListener('resize', onResize))

const onMenuSelect = () => {
  if (isMobile.value) drawer.value = false
}

const onCommand = cmd => {
  if (cmd === 'profile') router.push('/admin/profile')
  if (cmd === 'logout') {
    user.logout()
    router.push('/admin/login')
  }
}
</script>

<template>
  <el-container class="admin-layout">
    <div v-if="isMobile && drawer" class="aside-mask" @click="drawer = false"></div>
    <el-aside width="200px" :class="{ 'aside-mobile': isMobile, 'aside-open': drawer }">
      <div class="logo">“微商城”后台管理系统</div>
      <el-menu
        :default-active="route.path"
        router
        background-color="var(--admin-sidebar)"
        text-color="var(--admin-sidebar-text)"
        active-text-color="var(--on-brand)"
        @select="onMenuSelect"
      >
        <el-menu-item v-for="n in navItems" :key="n.path" :index="n.path">{{ n.label }}</el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="admin-header">
        <span v-if="isMobile" class="hamburger" @click="drawer = true">☰</span>
        <el-dropdown @command="onCommand">
          <span class="admin-user">
            <el-avatar :size="28" :src="user.userInfo?.avatar || undefined">
              {{ (user.userInfo?.nickname || '管')[0] }}
            </el-avatar>
            {{ user.userInfo?.nickname || user.userInfo?.username || '管理员' }}
            <span class="caret">▾</span>
          </span>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="profile">个人中心</el-dropdown-item>
              <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </el-header>
      <el-main>
        <router-view v-slot="{ Component }">
          <transition name="page" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
        <MusicToggle />
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped>
.admin-layout {
  height: 100%;
  background: var(--admin-fill);
}
.el-aside {
  background: var(--admin-sidebar);
}
.logo {
  color: var(--on-brand);
  font-size: 14px;
  padding: 16px 12px;
}
.el-menu {
  border-right: none;
}
.admin-header {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  background: var(--admin-surface);
  border-bottom: 1px solid var(--admin-border);
  font-size: 14px;
}
.hamburger {
  margin-right: auto;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  color: var(--admin-text-1);
  padding: 4px 8px;
}
.admin-user {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: var(--admin-text-1);
  outline: none;
}
.caret {
  font-size: 12px;
  color: var(--admin-text-2);
}
.aside-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 199;
}
.aside-mobile {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 200;
  transform: translateX(-100%);
  transition: transform var(--duration-base) var(--ease-out);
}
.aside-mobile.aside-open {
  transform: translateX(0);
}
@media (max-width: 767px) {
  .admin-layout :deep(.el-main) {
    padding: 12px;
  }
}
</style>
