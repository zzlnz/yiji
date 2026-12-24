import { defineStore } from 'pinia'
import { getNotifications } from '@/api/shop'

// 系统通知 store：只关心未读数，供底部 tabbar 和消息页角标使用
export const useNotificationStore = defineStore('notification', {
  state: () => ({
    unread: 0,
    list: [],
    total: 0,
    page: 1,
    pageSize: 20,
    loading: false
  }),
  actions: {
    async refresh() {
      const token = localStorage.getItem('token')
      let role = ''
      try { role = JSON.parse(localStorage.getItem('userInfo') || 'null')?.role || '' } catch {}
      if (!token || role !== 'user') { this.unread = 0; return }
      try {
        const data = await getNotifications({ page: 1, pageSize: 1 })
        this.unread = data.unread || 0
      } catch {
        this.unread = 0
      }
    },
    async loadList({ type, page = 1 } = {}) {
      this.loading = true
      try {
        const data = await getNotifications({ type, page, pageSize: this.pageSize })
        this.list = data.list || []
        this.total = data.total || 0
        this.page = data.page || page
        this.unread = data.unread ?? this.unread
        return data
      } finally {
        this.loading = false
      }
    },
    // 标记单条已读（乐观更新）
    markRead(id) {
      const item = this.list.find(n => n.id === id)
      if (item && !item.is_read) {
        item.is_read = 1
        this.unread = Math.max(0, this.unread - 1)
      }
    },
    markAllRead() {
      this.list.forEach(n => (n.is_read = 1))
      this.unread = 0
    }
  }
})
