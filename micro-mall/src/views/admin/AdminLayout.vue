<script setup>
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import MusicToggle from '@/components/MusicToggle.vue'

const route = useRoute()
const router = useRouter()
const user = useUserStore()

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
    <el-aside width="200px">
      <div class="logo">“微商城”后台管理系统</div>
      <el-menu
        :default-active="route.path"
        router
        background-color="#2b303b"
        text-color="#cfd3dc"
        active-text-color="#ffffff"
      >
        <el-menu-item index="/admin/dashboard">首页</el-menu-item>
        <el-menu-item index="/admin/categories">分类管理</el-menu-item>
        <el-menu-item index="/admin/products">商品管理</el-menu-item>
        <el-menu-item index="/admin/orders">订单管理</el-menu-item>
        <el-menu-item index="/admin/profile">个人中心</el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="admin-header">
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
}
.el-aside {
  background: #2b303b;
}
.logo {
  color: #fff;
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
  background: #fff;
  border-bottom: 1px solid #e5e6eb;
  font-size: 14px;
}
.admin-user {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: #303133;
  outline: none;
}
.caret {
  font-size: 12px;
  color: #909399;
}
</style>
