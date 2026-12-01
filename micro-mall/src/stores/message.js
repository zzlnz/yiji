import { defineStore } from 'pinia'
import { getMessageGroups } from '@/api/shop'

export const useMessageStore = defineStore('message', {
  state: () => ({ unread: 0 }),
  actions: {
    // 角标：群组摘要时间晚于上次阅读时间的数量
    async refresh() {
      const token = localStorage.getItem('token')
      let role = ''
      try {
        role = JSON.parse(localStorage.getItem('userInfo') || 'null')?.role || ''
      } catch {
        role = ''
      }
      if (!token || role !== 'user') {
        this.unread = 0
        return
      }
      try {
        const groups = await getMessageGroups()
        const readTime = localStorage.getItem('msgReadTime') || ''
        this.unread = groups.filter(g => g.last_time && String(g.last_time) > readTime).length
      } catch {
        this.unread = 0
      }
    },
    markRead() {
      localStorage.setItem('msgReadTime', new Date().toISOString())
      this.unread = 0
    }
  }
})
