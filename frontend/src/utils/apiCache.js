/**
 * 轻量内存请求缓存（文档 2.4.2）
 * 用于分类、轮播、筛选项等低频变动数据，TTL 内直接命中内存，避免重复请求。
 * 不做持久化，刷新即失效；写操作后可调用 clearCache 主动失效。
 */

const cache = new Map() // key -> { data, expireAt }

/**
 * 包装一个返回 Promise 的函数，带内存缓存
 * @param {string} key 缓存键
 * @param {Function} fn 原始请求函数
 * @param {number} ttl 存活毫秒，默认 5 分钟
 */
export function withCache(key, fn, ttl = 5 * 60 * 1000) {
  return async (...args) => {
    const hit = cache.get(key)
    if (hit && hit.expireAt > Date.now()) return hit.data
    const data = await fn(...args)
    cache.set(key, { data, expireAt: Date.now() + ttl })
    return data
  }
}

/** 清除缓存：不传 key 则清空全部 */
export function clearCache(key) {
  if (key) cache.delete(key)
  else cache.clear()
}
