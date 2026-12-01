import { defineStore } from 'pinia'
import { getCart, addCart, mergeCart, updateCartItem, removeCartItem } from '@/api/shop'
import { useUserStore } from './user'

const LOCAL_KEY = 'localCart'

// 未登录用本地临时车（localStorage），登录后合并入服务端车
export const useCartStore = defineStore('cart', {
  state: () => ({
    items: [],
    local: JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]')
  }),
  getters: {
    list: s => {
      const user = useUserStore()
      return user.isUser ? s.items : s.local
    },
    count() {
      return this.list.reduce((n, i) => n + i.quantity, 0)
    },
    checkedList() {
      return this.list.filter(i => i.checked)
    },
    totalAmount() {
      return this.checkedList.reduce((s, i) => s + Number(i.price) * i.quantity, 0)
    }
  },
  actions: {
    saveLocal() {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(this.local))
    },
    async init() {
      const user = useUserStore()
      if (user.isUser) this.items = await getCart()
      else this.items = []
    },
    async add(product, quantity = 1) {
      const user = useUserStore()
      if (user.isUser) {
        await addCart({ productId: product.id, quantity })
        this.items = await getCart()
      } else {
        const hit = this.local.find(i => i.productId === product.id)
        if (hit) hit.quantity = Math.min(hit.quantity + quantity, product.stock)
        else this.local.push({
          id: `local-${product.id}`,
          productId: product.id,
          quantity,
          checked: 1,
          name: product.name,
          image: product.image,
          price: product.price,
          stock: product.stock,
          freight: product.freight
        })
        this.saveLocal()
      }
    },
    async updateQty(item, quantity) {
      const user = useUserStore()
      if (user.isUser) {
        await updateCartItem(item.id, { quantity })
        item.quantity = quantity
      } else {
        item.quantity = quantity
        this.saveLocal()
      }
    },
    async toggleCheck(item) {
      const user = useUserStore()
      const checked = item.checked ? 0 : 1
      if (user.isUser) {
        await updateCartItem(item.id, { checked })
        item.checked = checked
      } else {
        item.checked = checked
        this.saveLocal()
      }
    },
    async remove(item) {
      const user = useUserStore()
      if (user.isUser) {
        await removeCartItem(item.id)
        this.items = this.items.filter(i => i.id !== item.id)
      } else {
        this.local = this.local.filter(i => i.productId !== item.productId)
        this.saveLocal()
      }
    },
    // 登录/注册成功后调用：合并本地车并清空
    async mergeIfNeeded() {
      if (this.local.length) {
        this.items = await mergeCart(this.local.map(i => ({ productId: i.productId, quantity: i.quantity })))
        this.local = []
        this.saveLocal()
      } else {
        await this.init()
      }
    }
  }
})
