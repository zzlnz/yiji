import { defineStore } from 'pinia'
import { adminLogin, userLogin, userRegister, getProfile } from '@/api/auth'

export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('token') || '',
    userInfo: JSON.parse(localStorage.getItem('userInfo') || 'null'),
    lastLoginPlaceChanged: false
  }),
  getters: {
    isLogin: s => !!s.token,
    // 前台用户会话（admin 会话逛商城时按未登录处理，避免调用用户接口）
    isUser: s => !!s.token && s.userInfo?.role === 'user',
    role: s => s.userInfo?.role || ''
  },
  actions: {
    setSession(token, userInfo, refreshToken) {
      this.token = token
      this.userInfo = userInfo
      localStorage.setItem('token', token)
      localStorage.setItem('userInfo', JSON.stringify(userInfo))
      if (refreshToken) localStorage.setItem('refreshToken', refreshToken)
    },
    // role: 'admin' | 'user'，双端共用一个会话
    async login(form, role) {
      const data = role === 'admin' ? await adminLogin(form) : await userLogin(form)
      this.setSession(data.token, data.userInfo, data.refreshToken)
      this.lastLoginPlaceChanged = !!data.loginPlaceChanged
      return data
    },
    async register(form) {
      const data = await userRegister(form)
      this.setSession(data.token, data.userInfo, data.refreshToken)
      this.lastLoginPlaceChanged = false
      return data
    },
    async fetchProfile() {
      const p = await getProfile()
      this.userInfo = {
        ...this.userInfo,
        id: p.id,
        username: p.username,
        nickname: p.nickname,
        avatar: p.avatar,
        role: p.role || this.userInfo?.role,
        loginTime: p.login_time,
        loginPlace: p.login_place,
        phone: p.phone
      }
      localStorage.setItem('userInfo', JSON.stringify(this.userInfo))
    },
    logout() {
      this.token = ''
      this.userInfo = null
      localStorage.removeItem('token')
      localStorage.removeItem('refreshToken')
      localStorage.removeItem('userInfo')
    }
  }
})
