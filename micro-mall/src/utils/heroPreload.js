import { getBanners } from '@/api/shop'

// 首屏 hero 的兜底图与接口图目前是同一组 URL，先按本地图预热，
// 接口返回后再按真实顺序补一次，避免从详情返回首页时重新经历 0 透明度淡入。
export const FALLBACK_BANNERS = [
  { image: '/images/fashion/banners/b2.jpg', title: '织物的温度 · 美利奴与羊绒的柔软日常', link: '/topics/2' },
  { image: '/images/fashion/banners/b3.jpg', title: '城市与身体 · 利落通勤，从西装到阔腿裤', link: '/topics/3' }
]

const loadedImages = new Set()
const pendingImages = new Map()
let bannersPromise = null

const canUseDom = typeof window !== 'undefined' && typeof document !== 'undefined'

const runWhenIdle = (fn, timeout = 1200) => {
  if (!canUseDom) return
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(fn, { timeout })
  } else {
    window.setTimeout(fn, 120)
  }
}

/** 图片是否已经在本次会话里完成过预加载，可同步用于首帧判断 */
export function isHeroImageLoaded(src) {
  return !!src && loadedImages.has(src)
}

/** 页面自身的 img 加载完成后也记入共享状态，避免下一次挂载又从透明开始 */
export function markHeroImageLoaded(src) {
  if (src) loadedImages.add(src)
}

/**
 * 预热单张 hero 图。
 * 用 new Image() 触发浏览器缓存；优先队列只给当前第一张，其余图延迟加载。
 */
export function preloadHeroImage(src, priority = 'auto') {
  if (!src) return Promise.resolve(false)
  if (loadedImages.has(src)) return Promise.resolve(true)
  if (pendingImages.has(src)) return pendingImages.get(src)
  if (!canUseDom) return Promise.resolve(false)

  const task = new Promise(resolve => {
    const img = new Image()
    img.decoding = 'async'
    try {
      img.fetchPriority = priority
    } catch {
      /* 老浏览器忽略 fetchPriority */
    }
    img.onload = async () => {
      try {
        await img.decode?.()
      } catch {
        /* decode 失败不影响浏览器已有缓存 */
      }
      markHeroImageLoaded(src)
      resolve(true)
    }
    img.onerror = () => resolve(false)
    img.src = src
  })

  pendingImages.set(src, task)
  return task
}

function preloadFallbackHero() {
  // 只有第一张是确定会出现的 LCP 图，先按高优先级预热；
  // 其余图片等接口返回真实列表后再补，避免后台改图时白下载旧图。
  preloadHeroImage(FALLBACK_BANNERS[0].image, 'high')
}

/**
 * 预热首页 hero：本地兜底图先开始，同时拉取轮播接口并按真实顺序补图。
 * 只发一次请求，Home 复用同一个 Promise，避免接口和图片各加载两遍。
 */
export function warmHomeHero() {
  if (bannersPromise) return bannersPromise

  preloadFallbackHero()
  bannersPromise = getBanners()
    .then(list => {
      if (!Array.isArray(list) || !list.length) return []
      list.forEach((banner, index) => {
        if (!banner?.image) return
        if (index === 0) preloadHeroImage(banner.image, 'high')
        else runWhenIdle(() => preloadHeroImage(banner.image, 'low'))
      })
      return list
    })
    .catch(() => {
      // 失败后允许下一次进入首页或下拉刷新重试；兜底图已经预热，不影响首屏
      bannersPromise = null
      return []
    })

  return bannersPromise
}

/** 供 Home 的 load() 复用，未预热时自动开始 */
export function getHeroBanners() {
  return bannersPromise || warmHomeHero()
}
