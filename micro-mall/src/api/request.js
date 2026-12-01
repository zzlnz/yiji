import axios from 'axios'

const request = axios.create({
  baseURL: '/api',
  timeout: 10000
})

request.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

request.interceptors.response.use(
  res => {
    const body = res.data
    if (body.code !== 0) return Promise.reject(new Error(body.message || '请求失败'))
    return body.data
  },
  err => {
    // 401：token 失效，清会话并回对应端登录页
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('userInfo')
      const isAdmin = window.location.pathname.startsWith('/admin')
      window.location.href = isAdmin ? '/admin/login' : '/login'
    }
    return Promise.reject(new Error(err.response?.data?.message || '网络错误，请稍后重试'))
  }
)

export default request
