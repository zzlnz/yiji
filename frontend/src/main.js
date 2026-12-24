import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { showToast, showSuccessToast } from 'vant'
import vant from './plugins/vant'
import App from './App.vue'
import router, { prefetchRoutes } from './router'
import './assets/styles/tokens.css'
import './assets/styles/base.css'
import './assets/styles/editorial.css'
import './utils/theme'

// 图片加载失败兜底：统一替换为内联 SVG 占位图（离线可用，避免破图）
const IMG_PLACEHOLDER =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#f2f3f5"/><g fill="none" stroke="#c8c9cc" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><rect x="55" y="65" width="90" height="70" rx="8"/><circle cx="80" cy="88" r="7"/><path d="M60 125l25-22 18 15 20-18 17 15"/></g></svg>'
  )
window.addEventListener(
  'error',
  e => {
    const el = e.target
    if (el && el.tagName === 'IMG' && el.src !== IMG_PLACEHOLDER) {
      el.src = IMG_PLACEHOLDER
    }
  },
  true
)

// 全局提示：后台用 Element 消息，商城用 Vant 轻提示。Element 按需动态引入，避免拖慢商城首屏。
const notify = async (message, type = 'warning') => {
  if (window.location.pathname.startsWith('/admin')) {
    const { ElMessage } = await import('element-plus')
    ElMessage({ message, type })
  } else if (type === 'success') {
    showSuccessToast(message)
  } else {
    showToast(message)
  }
}

// 网络状态变化提示
window.addEventListener('offline', () => notify('网络已断开，部分功能可能不可用'))
window.addEventListener('online', () => notify('网络已恢复', 'success'))

const app = createApp(App)

// 全局异常兜底：记录日志并提示用户，节流避免异常风暴刷屏
let lastErrorAt = 0
app.config.errorHandler = (err, instance, info) => {
  console.error('[全局异常]', err, info)
  const now = Date.now()
  if (now - lastErrorAt > 3000) {
    lastErrorAt = now
    notify('页面出现异常，请刷新重试')
  }
}

app.use(createPinia())
app.use(router)
app.use(vant)

// Element Plus 仅后台使用：首次进入 /admin 路由时再动态加载并注册，
// 商城首屏不加载 Element 及其样式，显著减小初始包体积。
let elementInstalled = false
router.beforeEach(async to => {
  if (to.path.startsWith('/admin') && !elementInstalled) {
    elementInstalled = true
    const element = (await import('./plugins/element')).default
    app.use(element)
  }
})

app.mount('#app')

// 首屏渲染后，空闲时段预取各懒加载页面 chunk（文档 2.4.2）
prefetchRoutes()

// PWA：仅生产环境注册 Service Worker；开发环境主动清理旧缓存，避免验收时看到旧页面
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    })
  } else {
    navigator.serviceWorker.getRegistrations()
      .then(list => Promise.all(list.map(reg => reg.unregister())))
      .catch(() => {})
    if ('caches' in window) {
      caches.keys()
        .then(keys => Promise.all(keys.filter(k => k.startsWith('micro-mall')).map(k => caches.delete(k))))
        .catch(() => {})
    }
  }
}
