import { defineStore } from 'pinia'

const KEY = 'browseHistory'

// 浏览历史：本地持久化，最新在前，上限 50 条
export const useHistoryStore = defineStore('history', {
  state: () => ({ items: JSON.parse(localStorage.getItem(KEY) || '[]') }),
  getters: {
    count: s => s.items.length
  },
  actions: {
    save() {
      localStorage.setItem(KEY, JSON.stringify(this.items))
    },
    add(id) {
      this.items = [{ id, time: Date.now() }, ...this.items.filter(i => i.id !== id)].slice(0, 50)
      this.save()
    },
    remove(id) {
      this.items = this.items.filter(i => i.id !== id)
      this.save()
    },
    clear() {
      this.items = []
      this.save()
    }
  }
})
