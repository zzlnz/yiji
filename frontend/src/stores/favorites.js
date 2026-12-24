import { defineStore } from 'pinia'

const KEY = 'favorites'

// 收藏：本地持久化，游客/登录均可用
export const useFavoritesStore = defineStore('favorites', {
  state: () => ({ ids: JSON.parse(localStorage.getItem(KEY) || '[]') }),
  getters: {
    isFav: s => id => s.ids.includes(id),
    count: s => s.ids.length
  },
  actions: {
    toggle(id) {
      this.ids = this.ids.includes(id) ? this.ids.filter(i => i !== id) : [...this.ids, id]
      localStorage.setItem(KEY, JSON.stringify(this.ids))
      return this.ids.includes(id)
    }
  }
})
