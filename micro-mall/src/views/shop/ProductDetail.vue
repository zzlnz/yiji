<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getProduct } from '@/api/shop'
import { formatPrice } from '@/utils/format'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const cart = useCartStore()
const user = useUserStore()

const product = ref(null)
const loading = ref(true)
const showSku = ref(false)
const skuMode = ref('cart')
const quantity = ref(1)
const activeTab = ref(0)

const images = computed(() => {
  if (!product.value) return []
  return product.value.album?.length ? product.value.album : [product.value.image]
})

const openSku = mode => {
  skuMode.value = mode
  quantity.value = 1
  showSku.value = true
}

const onSkuConfirm = async () => {
  showSku.value = false
  if (skuMode.value === 'cart') {
    try {
      await cart.add(product.value, quantity.value)
      showToast('已加入购物车')
    } catch (e) {
      showToast(e.message)
    }
  } else {
    router.push({ path: '/checkout', query: { productId: product.value.id, quantity: quantity.value } })
  }
}

onMounted(async () => {
  try {
    product.value = await getProduct(route.params.id)
  } catch (e) {
    showToast(e.message)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="detail">
    <van-nav-bar title="商品详情" left-arrow fixed placeholder @click-left="router.back()" />

    <van-loading v-if="loading" class="loading" />
    <template v-else-if="product">
      <van-swipe class="album" :autoplay="0" indicator-color="#ee0a24">
        <van-swipe-item v-for="img in images" :key="img">
          <img :src="img" :alt="product.name" />
        </van-swipe-item>
      </van-swipe>

      <div class="price-block">
        <div class="price-row">
          <span class="price">{{ formatPrice(product.price) }}</span>
          <span v-if="product.original_price" class="origin">{{ formatPrice(product.original_price) }}</span>
        </div>
        <div class="meta">
          <span>运费：{{ Number(product.freight) > 0 ? formatPrice(product.freight) : '包邮' }}</span>
          <span>剩余{{ product.stock }}件</span>
        </div>
        <div class="title">{{ product.name }}</div>
        <div class="specs">规格：{{ product.specs || '默认' }}</div>
      </div>

      <van-cell-group inset class="cells">
        <van-cell title="发货" :value="`48小时内发货 · ${Number(product.freight) > 0 ? '运费' + formatPrice(product.freight) : '包邮'}`" />
        <van-cell title="保障" value="正品保证 · 7天无理由退换" />
      </van-cell-group>

      <van-tabs v-model:active="activeTab" class="tabs">
        <van-tab title="参数">
          <van-cell-group inset>
            <van-cell title="品牌" :value="product.brand || '—'" />
            <van-cell title="价格" :value="formatPrice(product.price)" />
            <van-cell title="规格" :value="product.specs || '—'" />
            <van-cell title="分类" :value="product.category_name" />
          </van-cell-group>
        </van-tab>
        <van-tab title="宝贝详情">
          <div class="desc">{{ product.description }}</div>
          <img v-for="img in images" :key="img" :src="img" class="desc-img" :alt="product.name" loading="lazy" />
        </van-tab>
      </van-tabs>

      <van-action-bar>
        <van-action-bar-icon icon="chat-o" text="客服" @click="router.push('/message')" />
        <van-action-bar-icon icon="cart-o" text="购物车" :badge="cart.count > 0 ? cart.count : ''" @click="router.push('/cart')" />
        <van-action-bar-button type="warning" text="加入购物车" @click="openSku('cart')" />
        <van-action-bar-button type="danger" text="立即购买" @click="openSku('buy')" />
      </van-action-bar>

      <van-popup v-model:show="showSku" position="bottom" round class="sku-popup">
        <div class="sku-head">
          <img :src="product.image" :alt="product.name" />
          <div>
            <div class="sku-price">{{ formatPrice(product.price) }}</div>
            <div class="sku-stock">库存{{ product.stock }}件 · 规格：{{ product.specs || '默认' }}</div>
          </div>
        </div>
        <van-cell title="购买数量">
          <template #value>
            <van-stepper v-model="quantity" :min="1" :max="product.stock" integer />
          </template>
        </van-cell>
        <div class="sku-actions">
          <van-button block round type="danger" @click="onSkuConfirm">
            {{ skuMode === 'cart' ? '加入购物车' : '立即购买' }}
          </van-button>
        </div>
      </van-popup>
    </template>
  </div>
</template>

<style scoped>
.detail {
  padding-bottom: 60px;
}
.loading {
  margin: 60px auto;
}
.album img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  display: block;
  background: #f2f3f5;
}
.price-block {
  background: #fff;
  padding: 12px;
}
.price-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.price {
  color: #ee0a24;
  font-size: 24px;
  font-weight: 700;
}
.origin {
  color: #c8c9cc;
  text-decoration: line-through;
}
.meta {
  display: flex;
  justify-content: space-between;
  color: #969799;
  font-size: 12px;
  margin: 6px 0;
}
.title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
}
.specs {
  font-size: 12px;
  color: #969799;
  margin-top: 4px;
}
.cells {
  margin-top: 10px;
}
.tabs {
  margin-top: 10px;
}
.desc {
  padding: 12px;
  font-size: 13px;
  color: #646566;
  line-height: 1.6;
}
.desc-img {
  width: 100%;
  display: block;
}
.sku-popup {
  padding-bottom: 16px;
}
.sku-head {
  display: flex;
  gap: 12px;
  padding: 16px;
}
.sku-head img {
  width: 80px;
  height: 80px;
  border-radius: 8px;
  object-fit: cover;
}
.sku-price {
  color: #ee0a24;
  font-size: 20px;
  font-weight: 700;
}
.sku-stock {
  font-size: 12px;
  color: #969799;
  margin-top: 6px;
}
.sku-actions {
  padding: 16px;
}
</style>
