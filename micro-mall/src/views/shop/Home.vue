<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getProducts } from '@/api/shop'
import { formatPrice } from '@/utils/format'
import ProductCard from '@/components/ProductCard.vue'

const router = useRouter()
const keyword = ref('')
const banners = ['/images/banners/b1.jpg', '/images/banners/b2.jpg', '/images/banners/b3.jpg']
const newProducts = ref([])
const hotProducts = ref([])
const loading = ref(true)

const grids = [
  { icon: 'calendar-o', text: '签到领券' },
  { icon: 'video-o', text: '直播' },
  { icon: 'gold-coin-o', text: '充值中心' },
  { icon: 'edit', text: '购物心得' },
  { icon: 'new-arrival-o', text: '新品首发' },
  { icon: 'fire-o', text: '热销榜单' },
  { icon: 'coupon-o', text: '优惠券' },
  { icon: 'orders-o', text: '我的订单', to: '/orders' }
]

const onSearch = () => {
  const kw = keyword.value.trim()
  if (!kw) return
  router.push({ path: '/search', query: { keyword: kw } })
}

const onGrid = g => {
  if (g.to) router.push(g.to)
  else showToast('演示功能，仅供展示')
}

onMounted(async () => {
  try {
    const [news, hots] = await Promise.all([
      getProducts({ isNew: 1 }),
      getProducts({ isHot: 1, limit: 5 })
    ])
    newProducts.value = news
    hotProducts.value = hots
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="home">
    <van-search v-model="keyword" placeholder="搜索商品" clearable @search="onSearch" />

    <van-swipe class="banner" :autoplay="4000" indicator-color="#fff">
      <van-swipe-item v-for="b in banners" :key="b">
        <img :src="b" alt="促销轮播" />
      </van-swipe-item>
    </van-swipe>

    <van-grid :column-num="4" :border="false" class="grid">
      <van-grid-item v-for="g in grids" :key="g.text" :icon="g.icon" :text="g.text" @click="onGrid(g)" />
    </van-grid>

    <van-skeleton title :row="3" :loading="loading">
      <section class="section">
        <div class="section-title">每周上新</div>
        <div class="new-scroll">
          <div v-for="p in newProducts" :key="p.id" class="new-item">
            <ProductCard :product="p" />
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-title">人气推荐 TOP5</div>
        <div class="hot-list">
          <div
            v-for="(p, i) in hotProducts"
            :key="p.id"
            class="hot-item"
            @click="router.push(`/product/${p.id}`)"
          >
            <span class="rank" :class="{ top: i < 3 }">{{ i + 1 }}</span>
            <img :src="p.image" :alt="p.name" loading="lazy" />
            <div class="info">
              <div class="name">{{ p.name }}</div>
              <div class="desc">{{ p.description }}</div>
              <div class="price-row">
                <span class="price">{{ formatPrice(p.price) }}</span>
                <span v-if="p.original_price" class="origin">{{ formatPrice(p.original_price) }}</span>
                <span class="sales">已售{{ p.sales }}件</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </van-skeleton>
  </div>
</template>

<style scoped>
.home {
  padding-bottom: 12px;
}
.banner {
  margin: 8px 12px;
  border-radius: 8px;
  overflow: hidden;
}
.banner img {
  width: 100%;
  height: 150px;
  object-fit: cover;
  display: block;
}
.grid {
  margin: 0 12px;
  border-radius: 8px;
  overflow: hidden;
}
.section {
  margin: 12px;
}
.section-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 8px;
}
.new-scroll {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
}
.new-item {
  flex: 0 0 130px;
}
.hot-list {
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}
.hot-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid #f2f3f5;
  cursor: pointer;
}
.hot-item:last-child {
  border-bottom: none;
}
.rank {
  flex: 0 0 22px;
  height: 22px;
  line-height: 22px;
  text-align: center;
  border-radius: 6px;
  background: #f2f3f5;
  color: #969799;
  font-size: 13px;
  font-weight: 600;
}
.rank.top {
  background: #ee0a24;
  color: #fff;
}
.hot-item img {
  width: 64px;
  height: 64px;
  border-radius: 6px;
  object-fit: cover;
  background: #f2f3f5;
}
.info {
  flex: 1;
  min-width: 0;
}
.info .name {
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.info .desc {
  font-size: 12px;
  color: #969799;
  margin: 2px 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.price-row {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.price {
  color: #ee0a24;
  font-weight: 600;
}
.origin {
  color: #c8c9cc;
  font-size: 12px;
  text-decoration: line-through;
}
.sales {
  margin-left: auto;
  font-size: 11px;
  color: #c8c9cc;
}
</style>
