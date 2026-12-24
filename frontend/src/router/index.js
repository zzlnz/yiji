import { createRouter, createWebHistory } from 'vue-router'
import { shopRoutes } from './shop'
import { adminRoutes } from './admin'
import { trackRouteDirection } from '@/utils/transition'
import { warmHomeHero } from '@/utils/heroPreload'
import { trackEvent } from '@/utils/analytics'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    ...shopRoutes,
    ...adminRoutes,
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ],
  // 列表 → 详情 → 返回时恢复滚动位置；其余情况回到顶部。
  // 返回 Promise：等目标页内容渲染到足够高度再滚动，避免异步数据加载期间被截断。
  scrollBehavior(to, from, savedPosition) {
    if (!savedPosition) return { top: 0 }
    const top = savedPosition.top || 0
    return new Promise(resolve => {
      let tries = 0
      const tick = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        if (max >= top - 1 || tries > 50) return resolve({ top, left: 0 })
        tries++
        setTimeout(tick, 50)
      }
      tick()
    })
  }
})

// 后台合法角色集合（与后端 ADMIN_ROLES 同步）
const ADMIN_ROLES = new Set(['admin', 'operator', 'service', 'readonly'])

// 路由守卫：meta.requiresAuth = 'admin' | 'user'，未登录或角色不符重定向到对应登录页
router.beforeEach((to, from) => {
  // 转场方向在渲染前确定，避免首帧误用旧方向
  trackRouteDirection(to, from)
  // 只在真正去首页时预热 hero；分类/商品/购物袋页不再被 3 张首屏大图抢占带宽
  if (to.name === 'home' && from.name !== 'home') warmHomeHero()
  const required = to.meta.requiresAuth
  const token = localStorage.getItem('token')
  let role = ''
  try {
    role = JSON.parse(localStorage.getItem('userInfo') || 'null')?.role || ''
  } catch {
    role = ''
  }
  if (required) {
    let ok = !!token
    if (required === 'admin') ok = ok && ADMIN_ROLES.has(role)
    else if (required === 'user') ok = ok && role === 'user'
    if (!ok) {
      return { path: required === 'admin' ? '/admin/login' : '/login', query: { redirect: to.fullPath } }
    }
    // 具体模块权限：菜单/路由/接口同一套 roles
    if (required === 'admin' && Array.isArray(to.meta.roles) && !to.meta.roles.includes(role)) {
      return { path: '/admin/dashboard', query: { denied: to.fullPath } }
    }
    return true
  }
  // 已登录再访问登录页，直接回对应端首页
  if (to.path === '/login' && token && role === 'user') return '/'
  if (to.path === '/admin/login' && token && ADMIN_ROLES.has(role)) return '/admin/dashboard'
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
  document.title = to.meta.title ? `${to.meta.title} · 衣集` : '衣集'
  sessionStorage.removeItem(`chunk-reload:${to.fullPath}`)

  // 只统计前台页面，后台操作不计入商城转化漏斗
  if (!to.path.startsWith('/admin') && !to.path.startsWith('/login')) {
    trackEvent('page_view', { path: to.fullPath })
    const productMatch = /^\/product\/(\d+)/.exec(to.path)
    if (productMatch) {
      trackEvent('product_view', { path: to.fullPath, productId: Number(productMatch[1]) })
    }
  }
})

// 路由预取（文档 2.4.2）：首屏渲染完成后，在浏览器空闲时段预加载各懒加载页面 chunk，
// 后续跳转命中缓存即可秒开。不阻塞首屏，失败静默。
export function prefetchRoutes() {
  const ric = window.requestIdleCallback || (cb => setTimeout(() => cb(), 1500))
  ric(
    () => {
      const loaders = []
      const walk = routes =>
        routes.forEach(r => {
          if (typeof r.component === 'function') loaders.push(r.component)
          if (r.children) walk(r.children)
        })
      walk(router.options.routes)
      loaders.forEach(fn => {
        try {
          Promise.resolve(fn()).catch(() => {})
        } catch {
          /* 忽略预取失败 */
        }
      })
    },
    { timeout: 4000 }
  )
}

export default router
