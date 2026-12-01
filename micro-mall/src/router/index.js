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

// 懒加载 chunk 失败（发版后旧页面引用失效资源等）：整页刷新目标路由一次，sessionStorage 防死循环
router.onError((error, to) => {
  const msg = String(error?.message || '')
  if (/Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|Unable to preload CSS/i.test(msg)) {
    const target = to?.fullPath || window.location.pathname
    const key = `chunk-reload:${target}`
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1')
      window.location.assign(target)
    }
  }
})

router.afterEach(to => {
  document.title = to.meta.title ? `${to.meta.title} · 微商城` : '微商城'
  sessionStorage.removeItem(`chunk-reload:${to.fullPath}`)
})

export default router
