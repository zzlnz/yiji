import axios from 'axios'
import { showToast } from 'vant'

const request = axios.create({
  baseURL: '/api',
  timeout: 10000
})

// 401 无感续期：同一时刻只刷新一次，并发请求排队等待新 token
let refreshing = false
let pendingQueue = []

const loginPath = () => (window.location.pathname.startsWith('/admin') ? '/admin/login' : '/login')

const clearSession = () => {
  localStorage.removeItem('token')
  localStorage.removeItem('refreshToken')
  localStorage.removeItem('userInfo')
  const target = loginPath()
  if (!window.location.pathname.startsWith(target)) {
    showToast('登录已过期，请重新登录')
    const redirect = encodeURIComponent(window.location.pathname + window.location.search)
    window.location.href = `${target}?redirect=${redirect}`
  }
}

const tryRefresh = async () => {
  try {
    const rt = localStorage.getItem('refreshToken')
    if (!rt) throw new Error('missing refresh token')
    const { data } = await axios.post('/api/auth/refresh', { refreshToken: rt })
    if (data.code === 0) {
      localStorage.setItem('token', data.data.token)
      localStorage.setItem('refreshToken', data.data.refreshToken)
      const q = pendingQueue
      pendingQueue = []
      q.forEach(item => item.resolve())
      return true
    }
    throw new Error('refresh failed')
  } catch (e) {
    const q = pendingQueue
    pendingQueue = []
    q.forEach(item => item.reject(new Error('登录已过期，请重新登录')))
    clearSession()
    return false
  } finally {
    refreshing = false
  }
}

request.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

request.interceptors.response.use(
  res => {
    // 文件下载（订单 CSV 等）不做业务包解包
    if (res.config?.responseType === 'blob') return res.data
    const body = res.data
    if (body.code !== 0) return Promise.reject(new Error(body.message || '请求失败'))
    return body.data
  },
  async err => {
    const original = err.config
    // 401：尝试用 refreshToken 续期后重放原请求（只重放一次）
    if (err.response?.status === 401 && original && !original._retried) {
      if (!refreshing) {
        refreshing = true
        const ok = await tryRefresh()
        if (!ok) return Promise.reject(new Error('登录已过期，请重新登录'))
      } else {
        await new Promise((resolve, reject) => pendingQueue.push({ resolve, reject }))
      }
      original._retried = true
      original.headers.Authorization = `Bearer ${localStorage.getItem('token')}`
      return request(original)
    }
    if (err.response?.status === 401) clearSession()
    let message = err.response?.data?.message
    if (!message && err.response?.data instanceof Blob) {
      try {
        const text = await err.response.data.text()
        const json = JSON.parse(text)
        message = json?.message
      } catch { /* 非 JSON Blob */ }
    }
    return Promise.reject(new Error(message || '网络错误，请稍后重试'))
  }
)

export default request
