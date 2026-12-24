import { defineStore } from 'pinia'
import { getCart, addCart, mergeCart, updateCartItem, removeCartItem } from '@/api/shop'
import { trackEvent } from '@/utils/analytics'
import { useUserStore } from './user'

const LOCAL_KEY = 'localCart'

// 未登录用本地临时车（localStorage），登录后合并入服务端车
export const useCartStore = defineStore('cart', {
  state: () => ({
    items: [],
    local: JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'),
    ready: false
  }),
  getters: {
    list: s => {
      const user = useUserStore()
      return user.isUser ? s.items : s.local
    },
    // 失效商品（已下架）单独分区，不参与勾选/结算/角标
    validList() {
      return this.list.filter(i => i.onSale !== 0)
    },
    invalidList() {
      return this.list.filter(i => i.onSale === 0)
    },
    count() {
      return this.validList.reduce((n, i) => n + i.quantity, 0)
    },
    checkedList() {
      return this.validList.filter(i => i.checked)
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
      this.ready = true
    },
    async add(product, quantity = 1, sku = null) {
      const user = useUserStore()
      const skuId = sku?.id || 0
      const effPrice = sku && sku.price != null ? sku.price : product.price
      const effStock = sku && sku.stock != null ? sku.stock : product.stock
      const effImage = sku?.image || product.image
      if (user.isUser) {
        await addCart({ productId: product.id, quantity, skuId })
        this.items = await getCart()
      } else {
        const hit = this.local.find(i => i.productId === product.id && (i.skuId || 0) === skuId)
        if (hit) hit.quantity = Math.min(hit.quantity + quantity, effStock)
        else this.local.push({
          id: `local-${product.id}-${skuId}`,
          productId: product.id,
          skuId,
          quantity,
          checked: 1,
          name: product.name,
          image: effImage,
          price: effPrice,
          stock: effStock,
          freight: product.freight,
          skuSpecsText: sku?.specsText || ''
        })
        this.saveLocal()
      }
      trackEvent('add_cart', {
        productId: product.id,
        metadata: { quantity, skuId, price: effPrice }
      })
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
        this.local = this.local.filter(i => i.id !== item.id)
        this.saveLocal()
      }
    },
    async clearInvalid() {
      const user = useUserStore()
      if (user.isUser) {
        for (const i of this.invalidList) await removeCartItem(i.id)
        this.items = this.items.filter(i => i.onSale !== 0)
      } else {
        this.local = this.local.filter(i => i.onSale !== 0)
        this.saveLocal()
      }
    },
    // 登录/注册成功后调用：合并本地车并清空
    async mergeIfNeeded() {
      if (this.local.length) {
        this.items = await mergeCart(this.local.map(i => ({
          productId: i.productId,
          quantity: i.quantity,
          skuId: i.skuId || 0,
          checked: i.checked ? 1 : 0
        })))
        this.local = []
        this.saveLocal()
      } else {
        await this.init()
      }
    }
  }
})
