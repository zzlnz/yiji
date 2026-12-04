import { getCategories, getProducts } from '@/api/shop'

// 分类页数据在本次会话内复用：再次切回分类时先显示上次内容，再静默刷新，
// 避免每次都重新经历 100 条商品 + 分类接口的骨架屏。
const CACHE_TTL = 60 * 1000
let cache = null
let inflight = null

export function getCachedCategoryData() {
  return cache
}

export function loadCategoryData({ force = false } = {}) {
  if (!force && cache && Date.now() - cache.at < CACHE_TTL) {
    return Promise.resolve(cache)
  }
  if (inflight) return inflight

  inflight = Promise.all([getCategories(), getProducts({ limit: 100 })])
    .then(([tree, products]) => {
      cache = { tree, products, at: Date.now() }
      return cache
    })
    .finally(() => {
      inflight = null
    })

  return inflight
}

// 悬停 / 按下分类 tab 时提前拉取，路由切换后直接命中同一个 Promise。
export function warmCategoryData() {
  if (cache || inflight) return
  loadCategoryData().catch(() => {})
}
