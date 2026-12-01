<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getProducts } from '@/api/shop'
import { formatPrice } from '@/utils/format'
import ProductCard from '@/components/ProductCard.vue'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const keyword = ref('')
const banners = ['/images/banners/b1.jpg', '/images/banners/b2.jpg', '/images/banners/b3.jpg']
const newProducts = ref([])
const hotProducts = ref([])
const loading = ref(true)
const error = ref(false)
const refreshing = ref(false)

const onRefresh = async () => {
  await load()
  refreshing.value = false
  showToast('已刷新')
}

const grids = [
  { icon: 'calendar-o', text: '签到领券', to: '/checkin' },
  { icon: 'video-o', text: '直播' },
  { icon: 'gold-coin-o', text: '充值中心', to: '/wallet' },
  { icon: 'edit', text: '购物心得', to: '/reviews' },
  { icon: 'new-arrival-o', text: '新品首发', to: '/search?filter=new' },
  { icon: 'fire-o', text: '热销榜单', to: '/search?filter=hot' },
  { icon: 'coupon-o', text: '优惠券', to: '/coupons' },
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

const load = async () => {
  loading.value = true
  error.value = false
  try {
    const [news, hots] = await Promise.all([
      getProducts({ isNew: 1 }),
      getProducts({ isHot: 1, limit: 5 })
    ])
    newProducts.value = news
    hotProducts.value = hots
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="home">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
    <van-search v-model="keyword" placeholder="搜索商品" clearable @search="onSearch" />

    <van-swipe class="banner" :autoplay="4000" indicator-color="var(--surface)">
      <van-swipe-item v-for="b in banners" :key="b">
        <img :src="b" alt="促销轮播" />
      </van-swipe-item>
    </van-swipe>

    <van-grid :column-num="4" :border="false" class="grid">
      <van-grid-item v-for="g in grids" :key="g.text" :icon="g.icon" :text="g.text" @click="onGrid(g)" />
    </van-grid>

    <PageState v-if="error" type="error" action-text="重试" @action="load" />
    <van-skeleton v-else title :row="3" :loading="loading">
      <section class="section">
        <div class="section-title">每周上新</div>
        <div class="new-scroll stagger">
          <div v-for="(p, i) in newProducts" :key="p.id" class="new-item" :style="{ '--i': i }">
            <ProductCard :product="p" />
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-title">人气推荐 TOP5</div>
        <div class="hot-list stagger">
          <div
            v-for="(p, i) in hotProducts"
            :key="p.id"
            class="hot-item"
            :style="{ '--i': i }"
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
    </van-pull-refresh>
  </div>
</template>

<style scoped>
.home {
  padding-bottom: 12px;
}
.banner {
  margin: 8px 12px;
  border-radius: var(--radius-md);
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
  border-radius: var(--radius-md);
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
  background: var(--surface);
  border-radius: var(--radius-md);
  overflow: hidden;
}
.hot-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--fill-2);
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
  border-radius: var(--radius-sm);
  background: var(--fill-2);
  color: var(--text-4);
  font-size: 13px;
  font-weight: 600;
}
.rank.top {
  background: var(--brand);
  color: var(--on-brand);
}
.hot-item img {
  width: 64px;
  height: 64px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--fill-2);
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
  color: var(--text-4);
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
  color: var(--brand);
  font-weight: 600;
}
.origin {
  color: var(--text-5);
  font-size: 12px;
  text-decoration: line-through;
}
.sales {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-5);
}
</style>
