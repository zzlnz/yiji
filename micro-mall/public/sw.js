// 微商城 Service Worker：离线可用的资源缓存与接口兜底
const CACHE_NAME = 'micro-mall-v4'
const PRECACHE = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg']
// 仅缓存明确的公开只读 GET 接口，避免私有认证数据和错误响应进入 CacheStorage
const PUBLIC_API_RE = /^\/api\/(categories|products|banners|articles|topics|brands)(\/|$)/

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE)).catch(() => {})
  )
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // 公开只读接口：网络优先，仅缓存 2xx 且不含鉴权头的响应
  if (url.pathname.startsWith('/api/')) {
    const canCache = PUBLIC_API_RE.test(url.pathname) && !req.headers.has('Authorization')
    if (!canCache) return
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone()
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {})
          }
          return res
        })
        .catch(() => caches.match(req).then(r => r || Response.error()))
    )
    return
  }

  // 页面导航：网络优先，避免旧 HTML 一直被缓存命中
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone()
          caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {})
          return res
        })
        .catch(() => caches.match(req).then(r => r || caches.match('/')))
    )
    return
  }

  // 静态资源：缓存优先，更新缓存
  event.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req)
        .then(res => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone()
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {})
          }
          return res
        })
        .catch(() => cached)
      return cached || network
    })
  )
})
