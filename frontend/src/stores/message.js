import { defineStore } from 'pinia'
import { getMessageGroups } from '@/api/shop'

export const useMessageStore = defineStore('message', {
  state: () => ({ unread: 0 }),
  actions: {
    // 角标：当前用户所有群组中未读客服消息总数（后端按 chat_record.is_read 统计）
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
        this.unread = groups.reduce((sum, g) => sum + (Number(g.unread) || 0), 0)
      } catch {
        // 网络抖动时保留上一次角标，不把未读误清空
      }
    },
    // 让消息列表页用自己刚拉到的 groups 直接同步角标，避免重复请求
    setUnread(count) {
      this.unread = Math.max(0, Number(count) || 0)
    },
    markRead() {
      this.unread = 0
    }
  }
})
