<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showImagePreview } from 'vant'
import { getProduct, getProductReviews } from '@/api/shop'
import { formatPrice, formatTime } from '@/utils/format'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'
import { useFavoritesStore } from '@/stores/favorites'
import { useHistoryStore } from '@/stores/history'
import PageState from '@/components/PageState.vue'
import { flyToCart, vtActive } from '@/utils/motion'

const route = useRoute()
const router = useRouter()
const cart = useCartStore()
const user = useUserStore()
const fav = useFavoritesStore()
const history = useHistoryStore()

const product = ref(null)
const loading = ref(true)
const error = ref(false)
const showSku = ref(false)
const skuMode = ref('cart')
const quantity = ref(1)
const activeTab = ref(0)
const reviews = ref({ list: [], count: 0, avg: 0 })

const isFav = computed(() => !!product.value && fav.isFav(product.value.id))
const reviewTabTitle = computed(() => (reviews.value.count ? `评价(${reviews.value.count})` : '评价'))
const toggleFav = () => {
  showToast(fav.toggle(product.value.id) ? '已收藏' : '已取消收藏')
}
const previewImage = idx => showImagePreview({ images: images.value, startPosition: idx })

const images = computed(() => {
  if (!product.value) return []
  return product.value.album?.length ? product.value.album : [product.value.image]
})

const openSku = mode => {
  skuMode.value = mode
  quantity.value = 1
  showSku.value = true
}

const skuImgRef = ref(null)
const onSkuConfirm = async () => {
  // 弹层关闭前先记录商品图位置，作为加购飞入动画起点
  const rect = skuImgRef.value?.getBoundingClientRect()
  const image = product.value.image
  showSku.value = false
  if (skuMode.value === 'cart') {
    try {
      await cart.add(product.value, quantity.value)
      flyToCart(rect, image)
      showToast('已加入购物车')
    } catch (e) {
      showToast(e.message)
    }
  } else {
    router.push({ path: '/checkout', query: { productId: product.value.id, quantity: quantity.value } })
  }
}

const load = async () => {
  loading.value = true
  error.value = false
  try {
    const [p, rv] = await Promise.all([
      getProduct(route.params.id),
      getProductReviews(route.params.id).catch(() => null)
    ])
    product.value = p
    history.add(p.id)
    if (rv) reviews.value = rv
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="detail">
    <van-nav-bar title="商品详情" left-arrow fixed placeholder @click-left="router.back()" />

    <div v-if="loading" class="detail-skeleton">
      <div class="sk-album shimmer" />
      <van-skeleton title :row="6" class="sk-body" />
    </div>
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <template v-else-if="product">
      <van-swipe class="album" :autoplay="0" indicator-color="var(--brand)">
        <van-swipe-item v-for="(img, idx) in images" :key="img">
          <img
            :src="img"
            :alt="product.name"
            :style="idx === 0 && vtActive ? { viewTransitionName: 'product-hero' } : {}"
            @click="previewImage(idx)"
          />
        </van-swipe-item>
      </van-swipe>

      <div class="price-block">
        <div class="price-row">
          <span class="price">{{ formatPrice(product.price) }}</span>
          <span v-if="product.original_price" class="origin">{{ formatPrice(product.original_price) }}</span>
        </div>
        <div class="meta">
          <span>运费：{{ Number(product.freight) > 0 ? formatPrice(product.freight) : '包邮' }}</span>
          <span :class="{ 'low-stock': product.stock > 0 && product.stock < 10 }">
            {{ product.stock === 0 ? '已售罄' : product.stock < 10 ? `仅剩${product.stock}件，抢购从速` : `剩余${product.stock}件` }}
          </span>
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
        <van-tab :title="reviewTabTitle">
          <div class="review-box">
            <div v-if="reviews.list.length" class="review-summary">
              <span class="avg">{{ reviews.avg.toFixed(1) }}</span>
              <van-rate :model-value="Math.round(reviews.avg)" readonly :size="14" color="var(--brand)" void-color="var(--border-1)" />
              <span class="cnt">共{{ reviews.count }}条评价</span>
            </div>
            <div v-for="r in reviews.list" :key="r.id" class="review-item">
              <div class="r-head">
                <img v-if="r.avatar" :src="r.avatar" class="r-avatar" loading="lazy" />
                <van-icon v-else name="manager" class="r-avatar r-avatar-ph" />
                <span class="r-name">{{ r.nickname || '匿名用户' }}</span>
                <van-rate :model-value="r.rating" readonly :size="12" color="var(--brand)" void-color="var(--border-1)" />
              </div>
              <div class="r-content">{{ r.content || '用户未填写评价内容' }}</div>
              <div class="r-time">{{ formatTime(r.created_at) }}</div>
            </div>
            <div v-if="!reviews.list.length" class="no-review">暂无评价，购买后快来抢首评</div>
          </div>
        </van-tab>
      </van-tabs>

      <van-action-bar>
        <van-action-bar-icon icon="chat-o" text="客服" @click="router.push('/message')" />
        <van-action-bar-icon icon="cart-o" text="购物车" :badge="cart.count > 0 ? cart.count : ''" @click="router.push('/cart')" />
        <van-action-bar-icon :icon="isFav ? 'like' : 'like-o'" :text="isFav ? '已收藏' : '收藏'" :class="{ 'fav-on': isFav }" @click="toggleFav" />
        <van-action-bar-button type="warning" text="加入购物车" :disabled="product.stock === 0" @click="openSku('cart')" />
        <van-action-bar-button type="danger" text="立即购买" :disabled="product.stock === 0" @click="openSku('buy')" />
      </van-action-bar>

      <van-popup v-model:show="showSku" position="bottom" round class="sku-popup">
        <div class="sku-head">
          <img ref="skuImgRef" :src="product.image" :alt="product.name" loading="lazy" />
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
.detail-skeleton {
  background: var(--surface);
}
.sk-album {
  aspect-ratio: 1;
}
.sk-body {
  padding: 16px 12px;
}
.album img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  display: block;
  background: var(--fill-2);
}
.price-block {
  background: var(--surface);
  padding: 12px;
}
.price-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.price {
  color: var(--brand);
  font-size: 24px;
  font-weight: 700;
}
.origin {
  color: var(--text-5);
  text-decoration: line-through;
}
.meta {
  display: flex;
  justify-content: space-between;
  color: var(--text-4);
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
  color: var(--text-4);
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
  color: var(--text-3);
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
  border-radius: var(--radius-md);
  object-fit: cover;
}
.sku-price {
  color: var(--brand);
  font-size: 20px;
  font-weight: 700;
}
.sku-stock {
  font-size: 12px;
  color: var(--text-4);
  margin-top: 6px;
}
.sku-actions {
  padding: 16px;
}
.low-stock {
  color: var(--brand);
  font-weight: 600;
}
.fav-on {
  color: var(--brand);
}
.fav-on :deep(.van-action-bar-icon__text) {
  color: var(--brand);
}
.review-box {
  padding: 12px;
}
.review-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 12px;
  margin-bottom: 10px;
}
.avg {
  color: var(--brand);
  font-size: 22px;
  font-weight: 700;
}
.cnt {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-4);
}
.review-item {
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 12px;
  margin-bottom: 10px;
}
.r-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.r-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--fill-2);
}
.r-avatar-ph {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-5);
  font-size: 18px;
}
.r-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.r-content {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
  margin-top: 8px;
}
.r-time {
  font-size: 11px;
  color: var(--text-5);
  margin-top: 6px;
}
.no-review {
  text-align: center;
  color: var(--text-4);
  font-size: 13px;
  padding: 32px 0;
}
</style>
