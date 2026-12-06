import { getBanners } from '@/api/shop'

// 首屏 hero 的兜底图与接口图目前是同一组 URL，先按本地图预热，
// 接口返回后再按真实顺序补一次，避免从详情返回首页时重新经历 0 透明度淡入。
export const FALLBACK_BANNERS = [
  { image: '/images/fashion/editorial/topic-cream-sand.jpg', title: '奶油与沙 · 奶油白与沙色的柔软组合', link: '/topics/4' },
  { image: '/images/fashion/editorial/topic-olive-weekend.jpg', title: '橄榄周末 · 工装与原色牛仔的松弛周末', link: '/topics/5' },
  { image: '/images/fashion/editorial/topic-deep-silence.jpg', title: '深色留白 · 酒红与炭灰的冬季层次', link: '/topics/6' },
  { image: '/images/fashion/banners/b1.jpg', title: '羊毛的重量 · 秋冬大衣系列', link: '/topics/1' },
  { image: '/images/fashion/banners/b2.jpg', title: '织物的温度 · 针织特辑', link: '/topics/2' },
  { image: '/images/fashion/banners/b3.jpg', title: '城市与身体 · 通勤系列', link: '/topics/3' }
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

// 轮播数据允许复用的时间：太短会重复请求，太长会让后台改动迟迟不生效
const BANNER_TTL = 30 * 1000
let bannersFetchedAt = 0

/**
 * 预热首页 hero：本地兜底图先开始，同时拉取轮播接口并按真实顺序补图。
 * 30 秒内复用同一个 Promise；超过则重新拉取，避免首页一直停留在旧轮播。
 * force = true 用于下拉刷新，强制重新请求。
 */
export function warmHomeHero(force = false) {
  if (bannersPromise && !force && Date.now() - bannersFetchedAt < BANNER_TTL) return bannersPromise

  preloadFallbackHero()
  bannersFetchedAt = Date.now()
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

/** 供 Home 的 load() 复用，未预热或已过期时自动重新请求 */
export function getHeroBanners(force = false) {
  return warmHomeHero(force)
}
