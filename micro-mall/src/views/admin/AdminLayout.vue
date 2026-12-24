<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { getChatSessions } from '@/api/admin'
import MusicToggle from '@/components/MusicToggle.vue'
import { transitionName } from '@/utils/transition'
import { theme, applyTheme, THEME_LABELS } from '@/utils/theme'
import { ADMIN_NAV_GROUPS, canAccess } from '@/constants/admin'
import { ElMessage } from 'element-plus'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const currentRole = computed(() => user.role || 'admin')

const navGroups = computed(() =>
  ADMIN_NAV_GROUPS
    .map(g => ({ ...g, items: g.items.filter(i => canAccess(currentRole.value, i.key)) }))
    .filter(g => g.items.length)
)
const currentTitle = computed(() => route.meta.title || '后台')
const themeLabel = computed(() => THEME_LABELS[theme.value] || '跟随系统')

// 无模块权限时由路由守卫回首页，并说明原因
watch(
  () => route.query.denied,
  denied => {
    if (!denied) return
    ElMessage.warning('当前账号无权访问该模块')
    const query = { ...route.query }
    delete query.denied
    router.replace({ path: route.path, query })
  },
  { immediate: true }
)
// 客服未读消息角标（仅 admin/service 查询，其他角色 403）
const unreadChat = ref(0)
const canSeeChat = computed(() => ['admin', 'service'].includes(currentRole.value))
const loadUnread = async () => {
  if (!canSeeChat.value) return
  try {
    const list = await getChatSessions()
    unreadChat.value = list.reduce((s, x) => s + (Number(x.unread) || 0), 0)
  } catch { /* 忽略 */ }
}
let unreadTimer = null

// 窄屏侧栏改为 off-canvas 抽屉
const isMobile = ref(window.innerWidth < 768)
const drawer = ref(false)
const onResize = () => {
  isMobile.value = window.innerWidth < 768
  if (!isMobile.value) drawer.value = false
}
onMounted(() => {
  window.addEventListener('resize', onResize)
  if (canSeeChat.value) {
    loadUnread()
    unreadTimer = setInterval(loadUnread, 30000)
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  if (unreadTimer) clearInterval(unreadTimer)
})
// 进入客服页后清掉角标（读取消息会标记已读）
watch(() => route.path, p => { if (p === '/admin/service') unreadChat.value = 0 })

const onMenuSelect = () => {
  if (isMobile.value) drawer.value = false
}

const onCommand = cmd => {
  if (cmd === 'theme') {
    const order = ['light', 'dark', 'system']
    const next = order[(order.indexOf(theme.value) + 1) % order.length]
    applyTheme(next)
    ElMessage.success(`外观已切换：${THEME_LABELS[next]}`)
  }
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
    <el-aside width="224px" :class="{ 'aside-mobile': isMobile, 'aside-open': drawer }" aria-label="后台导航">
      <div class="logo">
        <span class="logo-mark">衣集</span>
        <span class="logo-sub">STUDIO / ADMIN</span>
      </div>
      <el-menu
        :default-active="route.path"
        router
        background-color="var(--admin-sidebar)"
        text-color="var(--admin-sidebar-text)"
        active-text-color="var(--on-brand)"
        @select="onMenuSelect"
      >
        <div v-for="group in navGroups" :key="group.label" class="nav-group">
          <div class="nav-group-label">{{ group.label }}</div>
          <el-menu-item v-for="n in group.items" :key="n.path" :index="n.path">
            {{ n.label }}
            <span v-if="n.key === 'service' && unreadChat > 0" class="nav-badge">{{ unreadChat > 99 ? '99+' : unreadChat }}</span>
          </el-menu-item>
        </div>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="admin-header">
        <button v-if="isMobile" type="button" class="hamburger" aria-label="打开导航菜单" @click="drawer = true">☰</button>
        <div class="header-crumb"><span>ADMIN</span><i>/</i>{{ currentTitle }}</div>
        <div v-if="!route.meta.pageHeader" class="header-title">{{ currentTitle }}</div>
        <el-dropdown trigger="click" @command="onCommand">
          <button type="button" class="admin-user" aria-label="账户菜单" aria-haspopup="menu">
            <el-avatar :size="28" :src="user.userInfo?.avatar || undefined">
              {{ (user.userInfo?.nickname || '管')[0] }}
            </el-avatar>
            {{ user.userInfo?.nickname || user.userInfo?.username || '管理员' }}
            <span class="caret">▾</span>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="theme">外观 · {{ themeLabel }}</el-dropdown-item>
              <el-dropdown-item command="profile" divided>个人中心</el-dropdown-item>
              <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </el-header>
      <el-main>
        <router-view v-slot="{ Component }">
          <transition :name="transitionName" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </el-main>
    </el-container>
    <MusicToggle />
  </el-container>
</template>

<style scoped>
.admin-layout {
  background: #ff4d4f;
  background: var(--admin-fill);
}
.el-aside {
  background: var(--admin-sidebar);
}
.logo {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 20px 20px 16px;
  border-bottom: 1px solid rgba(216, 210, 200, 0.12);
}
.logo-mark {
  color: #f7f2e7;
  font-family: var(--font-display);
  font-size: 22px;
  letter-spacing: 0.08em;
}
.logo-sub {
  color: rgba(244, 239, 230, 0.5);
  font-size: 8px;
  letter-spacing: 0.22em;
}
.el-menu {
  border-right: none;
}
.nav-group { margin-bottom: 8px; }
.el-menu-item {
  height: 42px;
  line-height: 42px;
  font-size: 13px;
}
.el-menu-item.is-active {
  background: rgba(255, 255, 255, 0.07);
}
.admin-layout :deep(.el-main) {
  padding: 24px 28px 40px;
}
.nav-group-label {
  padding: 12px 20px 6px;
  font-size: 10px;
  letter-spacing: 0.16em;
  color: color-mix(in srgb, var(--admin-sidebar-text) 48%, transparent);
  text-transform: uppercase;
}
.nav-badge {
  margin-left: 6px;
  background: var(--admin-primary);
  color: var(--admin-on-primary);
  font-size: 10px;
  padding: 0 5px;
  border-radius: 8px;
  line-height: 16px;
  vertical-align: middle;
}
.admin-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--admin-surface);
  border-bottom: 1px solid var(--admin-border);
  font-size: 14px;
}
.header-crumb {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--admin-text-2);
  font-size: 11px;
  letter-spacing: 0.06em;
}
.header-crumb span { color: var(--admin-text-3); letter-spacing: 0.16em; }
.header-crumb i { font-style: normal; color: var(--admin-border); }
.header-title {
  display: none;
  margin-right: auto;
  font-family: var(--font-display);
  font-size: 20px;
  letter-spacing: 0.01em;
  color: var(--admin-text-1);
}
.hamburger {
  margin-right: 8px;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  color: var(--admin-text-1);
  padding: 4px 8px;
  background: transparent;
  border: 0;
  border-radius: var(--radius-xs);
}
.admin-header :deep(.el-dropdown) {
  margin-left: auto;
}
.admin-user {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  padding: 4px 6px;
  border: 0;
  border-radius: var(--radius-xs);
  background: transparent;
  cursor: pointer;
  color: var(--admin-text-1);
  outline: none;
  font: inherit;
}
.admin-user:focus-visible,
.hamburger:focus-visible {
  outline: 2px solid var(--admin-primary);
  outline-offset: 2px;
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
  .header-title { display: block; }
  .header-crumb { display: none; }
}
</style>
