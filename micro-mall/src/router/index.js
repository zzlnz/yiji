import { createRouter, createWebHistory } from 'vue-router'
import { shopRoutes } from './shop'
import { adminRoutes } from './admin'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    ...shopRoutes,
    ...adminRoutes,
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ],
  scrollBehavior: () => ({ top: 0 })
})

// 路由守卫：meta.requiresAuth = 'admin' | 'user'，未登录或角色不符重定向到对应登录页
router.beforeEach(to => {
  const required = to.meta.requiresAuth
  const token = localStorage.getItem('token')
  let role = ''
  try {
    role = JSON.parse(localStorage.getItem('userInfo') || 'null')?.role || ''
  } catch {
    role = ''
  }
  if (required) {
    if (!token || (required !== true && role !== required)) {
      return { path: required === 'admin' ? '/admin/login' : '/login', query: { redirect: to.fullPath } }
    }
    return true
  }
  // 已登录再访问登录页，直接回对应端首页
  if (to.path === '/login' && token && role === 'user') return '/'
  if (to.path === '/admin/login' && token && role === 'admin') return '/admin/dashboard'
  return true
})

router.afterEach(to => {
  document.title = to.meta.title ? `${to.meta.title} · 微商城` : '微商城'
})

export default router
