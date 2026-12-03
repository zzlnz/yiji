<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getProducts, getSeckillList, getBanners, getRecommend } from '@/api/shop'
import { useHistoryStore } from '@/stores/history'
import { formatPrice } from '@/utils/format'
import ProductCard from '@/components/ProductCard.vue'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const keyword = ref('')
const FALLBACK_BANNERS = ['/images/banners/b1.jpg', '/images/banners/b2.jpg', '/images/banners/b3.jpg']
const banners = ref(FALLBACK_BANNERS.map(image => ({ image })))

// 轮播点击跳转：http(s) 外链用新窗口，否则站内路由
const onBanner = b => {
  if (!b || !b.link) return
  if (/^https?:\/\//i.test(b.link)) { window.open(b.link, '_blank'); return }
  try { router.push(b.link) } catch { showToast('链接无效') }
}
const newProducts = ref([])
const hotProducts = ref([])
const guessLike = ref([])
const historyStore = useHistoryStore()
const loading = ref(true)
const error = ref(false)
const refreshing = ref(false)

// 榜单丰富化：4 个榜单 tabs
const rankTab = ref('hot') // hot / spike / rating / new
const rankLabels = { hot: '热销榜', spike: '飙升榜', rating: '好评榜', new: '新品榜' }
const rankProducts = ref([]) // 当前 tab 数据
const rankChanges = ref({}) // { [id]: { change: +3, reason: '618大促' } }

// 真实榜单请求（后端已有）
const fetchRank = async tab => {
  if (tab === 'hot') return getProducts({ sort: 'sales', limit: 5 })
  if (tab === 'new') return getProducts({ sort: 'newest', limit: 5 })
  // 飙升/好评榜没有后端字段，复用热销榜 + 前端 mock
  const hots = await getProducts({ sort: 'sales', limit: 10 })
  if (tab === 'spike') {
    const cuts = [2, 4, 1, 7, 0, -3, 5, 9, -2, 11]
    rankChanges.value = {}
    const reasons = ['首页力推', '618大促', '限时秒杀', '短视频爆火', '直播爆款', '好评反哺', '热搜加持', '跨店满减', '新品首发', '明星推荐']
    hots.forEach((p, i) => {
      rankChanges.value[p.id] = { change: cuts[i % cuts.length], reason: reasons[i % reasons.length] }
    })
    return hots.slice(0, 5)
  }
  if (tab === 'rating') {
    // 好评榜：mock 好评率和上榜理由
    rankChanges.value = {}
    const reasons = ['好评率 98.6%', '晒图量破千', '老客复购率 62%', '短视频种草王', '小红书热评']
    hots.slice(0, 5).forEach((p, i) => {
      rankChanges.value[p.id] = { change: 0, reason: reasons[i] }
    })
    return hots.slice(0, 5)
  }
  return []
}

const loadRank = async () => {
  try { rankProducts.value = await fetchRank(rankTab.value) } catch { rankProducts.value = [] }
}
watch(rankTab, loadRank)

// 秒杀楼层
const seckillList = ref([])
const activeList = computed(() => seckillList.value.filter(s => s.status === 'active'))
const endCountdown = ref(0)
let timer = null
const fmtCd = sec => {
  sec = Math.max(0, Math.floor(sec))
  const h = String(Math.floor(sec / 3600)).padStart(2, '0')
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}
const tick = () => {
  const ends = activeList.value.map(s => s.countdown).filter(c => c > 0)
  endCountdown.value = ends.length ? Math.min(...ends) : 0
  activeList.value.forEach(s => { if (s.countdown > 0) s.countdown -= 1 })
}
const goSeckill = s => router.push(`/product/${s.product_id}?seckill=${s.id}`)

const onRefresh = async () => {
  await load()
  refreshing.value = false
  showToast('已刷新')
}

// 宫格拆分：7 个高频主入口 + 第 8 格「更多」，4 个低频入口收进抽屉（字段 icon/text/to 原样保留）
const primaryGrids = [
  { icon: 'calendar-o', text: '签到领券', to: '/checkin' },
  { icon: 'coupon-o', text: '优惠券', to: '/coupons' },
  { icon: 'fire-o', text: '热销榜单', to: '/search?filter=hot' },
  { icon: 'new-arrival-o', text: '新品首发', to: '/search?filter=new' },
  { icon: 'video-o', text: '直播', to: '/live' },
  { icon: 'orders-o', text: '我的订单', to: '/orders' },
  { icon: 'gift-o', text: '专题活动', to: '/topics' }
]
const moreGrids = [
  { icon: 'newspaper-o', text: '资讯攻略', to: '/articles' },
  { icon: 'edit', text: '购物心得', to: '/reviews' },
  { icon: 'gold-coin-o', text: '充值中心', to: '/wallet' },
  { icon: 'medal-o', text: '品牌馆', to: '/brands' }
]
// 纯 UI 状态：更多服务抽屉
const showMore = ref(false)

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
    const viewedIds = historyStore.items.slice(0, 20).map(i => i.id).join(',')
    const [news, hots, seckills, bs, recs] = await Promise.all([
      getProducts({ isNew: 1 }),
      getProducts({ isHot: 1, limit: 5 }),
      getSeckillList().catch(() => []),
      getBanners().catch(() => []),
      getRecommend({ viewedIds, limit: 8 }).catch(() => [])
    ])
    newProducts.value = news
    hotProducts.value = hots
    seckillList.value = seckills || []
    guessLike.value = Array.isArray(recs) ? recs : []
    if (Array.isArray(bs) && bs.length) banners.value = bs
    tick()
    loadRank()
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(() => { load(); timer = setInterval(tick, 1000) })
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<template>
  <div class="home">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
    <van-search v-model="keyword" placeholder="搜索商品" clearable @search="onSearch" />

    <van-swipe class="banner" :autoplay="4000" indicator-color="var(--surface)">
      <van-swipe-item v-for="b in banners" :key="b.id || b.image" @click="onBanner(b)">
        <img :src="b.image" :alt="b.title || '促销轮播'" fetchpriority="high" decoding="async" />
      </van-swipe-item>
    </van-swipe>

    <van-grid :column-num="4" :border="false" class="grid">
      <van-grid-item v-for="g in primaryGrids" :key="g.text" :icon="g.icon" :text="g.text" @click="onGrid(g)" />
      <van-grid-item icon="more-o" text="更多" class="grid-more" @click="showMore = true" />
    </van-grid>

    <PageState v-if="error" type="error" action-text="重试" @action="load" />
    <van-skeleton v-else title :row="3" :loading="loading">
      <section v-if="seckillList.length" class="section seckill-floor">
        <div class="sec-head">
          <span class="sec-title">限时秒杀</span>
          <span v-if="endCountdown > 0" class="cd">距结束 {{ fmtCd(endCountdown) }}</span>
          <span class="more" @click="router.push('/seckill')">更多 ›</span>
        </div>
        <div class="seckill-scroll">
          <div v-for="s in activeList" :key="s.id" class="sk-card" @click="goSeckill(s)">
            <img :src="s.product_image" :alt="s.product_name" loading="lazy" />
            <div class="sk-name">{{ s.product_name }}</div>
            <div class="sk-price">
              <span class="now">¥{{ Number(s.seckill_price).toFixed(2) }}</span>
              <span class="old">¥{{ Number(s.original_price).toFixed(2) }}</span>
            </div>
            <div class="sk-bar"><div class="sk-bar-inner" :style="{ width: s.progress + '%' }"></div></div>
            <div class="sk-tip">已抢{{ s.progress }}% · 剩{{ s.remain }}</div>
          </div>
          <div v-if="!activeList.length" class="sk-empty">暂无进行中的秒杀</div>
        </div>
      </section>

      <!-- 拼团 / 砍价 快捷入口 -->
      <section class="section group-bargain-entry">
        <div class="gb-card gb-group" @click="router.push('/group-buy')">
          <div class="gb-text">
            <div class="gb-title">拼团专区</div>
            <div class="gb-sub">2 人成团 · 立省 50+</div>
          </div>
          <van-icon name="friends-o" class="gb-icon" />
        </div>
        <div class="gb-card gb-bargain" @click="router.push('/bargain')">
          <div class="gb-text">
            <div class="gb-title">好友砍价</div>
            <div class="gb-sub">砍到底价免费拿</div>
          </div>
          <van-icon name="balance-o" class="gb-icon" />
        </div>
      </section>

      <section class="section">
        <div class="section-title">每周上新</div>
        <div class="new-scroll stagger">
          <div v-for="(p, i) in newProducts" :key="p.id" class="new-item" :style="{ '--i': i }">
            <ProductCard :product="p" />
          </div>
        </div>
      </section>

      <section class="section rank-section">
        <div class="section-title rank-head">
          <span>榜单速递</span>
        </div>
        <van-tabs v-model:active="rankTab" animated class="rank-tabs">
          <van-tab v-for="(label, key) in rankLabels" :key="key" :name="key" :title="label" />
        </van-tabs>
        <div class="hot-list stagger">
          <div
            v-for="(p, i) in rankProducts"
            :key="p.id"
            class="hot-item"
            :style="{ '--i': i }"
            @click="router.push(`/product/${p.id}`)"
          >
            <span class="rank" :class="{ top: i < 3 }">{{ i + 1 }}</span>
            <!-- 飙升榜/好评榜：排名变化 -->
            <span v-if="rankChanges[p.id]" class="rank-change"
              :class="{ up: rankChanges[p.id].change > 0, down: rankChanges[p.id].change < 0 }">
              {{ rankChanges[p.id].change > 0 ? '↑' : rankChanges[p.id].change < 0 ? '↓' : '↔' }}
              {{ Math.abs(rankChanges[p.id].change) || '' }}
            </span>
            <img :src="p.image" :alt="p.name" loading="lazy" />
            <div class="info">
              <div class="name">{{ p.name }}</div>
              <div class="desc">{{ p.description }}</div>
              <!-- 飙升榜：上榜理由 -->
              <div v-if="rankChanges[p.id]?.reason" class="rank-reason">{{ rankChanges[p.id].reason }}</div>
              <div class="price-row">
                <span class="price">{{ formatPrice(p.price) }}</span>
                <span v-if="p.original_price" class="origin">{{ formatPrice(p.original_price) }}</span>
                <span class="sales">已售{{ p.sales }}件</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section v-if="guessLike.length" class="section">
        <div class="section-title">猜你喜欢</div>
        <div class="guess-grid stagger">
          <ProductCard v-for="(p, i) in guessLike" :key="p.id" :product="p" :style="{ '--i': i }" />
        </div>
      </section>
    </van-skeleton>
    </van-pull-refresh>

    <!-- 更多服务抽屉：低频入口全部保留，可点击跳转 -->
    <van-popup v-model:show="showMore" position="bottom" round class="more-popup">
      <div class="more-title">更多服务</div>
      <van-grid :column-num="4" :border="false">
        <van-grid-item
          v-for="g in moreGrids"
          :key="g.text"
          :icon="g.icon"
          :text="g.text"
          @click="onGrid(g); showMore = false"
        />
      </van-grid>
    </van-popup>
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
  cursor: pointer;
}
.grid {
  margin: 0 var(--space-3);
  border-radius: var(--radius-lg);
  overflow: hidden;
}
.grid :deep(.van-grid-item__icon) {
  font-size: 24px;
  color: var(--brand);
}
.grid :deep(.van-grid-item__text) {
  font-size: var(--fs-12);
  color: var(--text-2);
}
/* 「更多」入口视觉弱于主入口（DESIGN.md §8.1） */
.grid :deep(.grid-more .van-grid-item__content) {
  background: var(--fill-1);
  border-radius: var(--radius-lg);
}
.grid :deep(.grid-more .van-grid-item__icon) {
  font-size: 20px;
  color: var(--text-2);
}
.section {
  /* 上下区块间隔用 space-5，左右保持 space-3 安全边距（DESIGN.md §5.1/§5.2） */
  margin: var(--space-5) var(--space-3);
}
.section-title {
  font-size: var(--fs-16);
  font-weight: 600;
  margin-bottom: var(--space-2);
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
.guess-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.hot-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--fill-2);
  border-radius: var(--radius-lg);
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
/* 拼团砍价入口 */
.group-bargain-entry {
  margin-top: 4px; padding: 0 12px;
  display: flex; gap: 10px;
}
.group-bargain-entry .gb-card {
  flex: 1; border-radius: var(--radius-lg);
  padding: 14px; display: flex; align-items: center; gap: 10px;
  position: relative; overflow: hidden;
  color: var(--brand); background: var(--brand-soft);
  cursor: pointer; transition: transform var(--duration-fast) var(--ease-out);
}
.group-bargain-entry .gb-card:active { transform: scale(0.97); }
.group-bargain-entry .gb-text { padding-right: 30px; }
.group-bargain-entry .gb-title { font-size: var(--fs-16); font-weight: 700; }
.group-bargain-entry .gb-sub { font-size: var(--fs-11); opacity: 0.9; margin-top: 2px; color: var(--text-3); }
.group-bargain-entry .gb-icon {
  font-size: 32px; position: absolute; right: 10px; bottom: 6px; opacity: 0.85;
  color: var(--brand);
}
.seckill-floor {
  background: var(--brand-soft);
  border-radius: var(--radius-lg);
  padding: 10px 12px;
}
/* 榜单丰富化 */
.rank-section { padding-top: 4px; }
.rank-head { margin-bottom: 0; }
.rank-tabs { margin-top: 4px; }
.rank-tabs .van-tabs__nav { background: var(--surface); border-radius: var(--radius-md); padding: 4px; }
.rank-tabs .van-tab { font-size: 13px; }
.hot-item .rank-change {
  position: absolute; top: 8px; right: 8px;
  font-size: 11px; font-weight: 600;
  padding: 1px 4px; border-radius: 8px;
  background: rgba(0,0,0,0.05);
}
.hot-item .rank-change.up { color: var(--danger); background: var(--brand-soft); }
.hot-item .rank-change.down { color: var(--success); background: var(--brand-soft); }
.hot-item .rank-change:empty { display: none; }
.hot-item .rank-reason {
  font-size: 11px; color: var(--brand); margin-top: 2px;
  background: var(--brand-soft); padding: 1px 6px; border-radius: 6px;
  display: inline-block;
}
.sec-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.sec-title {
  font-size: var(--fs-16);
  font-weight: 700;
  color: var(--brand);
}
.cd {
  font-size: var(--fs-12);
  color: var(--on-brand);
  background: var(--brand);
  padding: 1px 6px;
  border-radius: var(--radius-xs);
  font-variant-numeric: tabular-nums;
}
.more {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-4);
}
.seckill-scroll {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
}
.sk-card {
  flex: 0 0 100px;
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 6px;
  cursor: pointer;
  box-shadow: var(--shadow-sm);
}
.sk-card img {
  width: 100%;
  height: 88px;
  object-fit: cover;
  border-radius: 4px;
  background: var(--fill-2);
}
.sk-name {
  font-size: 12px;
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sk-price {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin-top: 2px;
}
.sk-price .now {
  color: var(--brand);
  font-weight: 700;
  font-size: var(--fs-16);
}
.sk-price .old {
  color: var(--text-5);
  font-size: 11px;
  text-decoration: line-through;
}
.sk-bar {
  height: 6px;
  background: var(--fill-3);
  border-radius: var(--radius-xs);
  margin-top: 4px;
  overflow: hidden;
}
.sk-bar-inner {
  height: 100%;
  background: var(--brand-gradient);
  border-radius: var(--radius-xs);
}
.sk-tip {
  font-size: var(--fs-11);
  color: var(--brand);
  margin-top: 2px;
  text-align: center;
}
.sk-empty {
  font-size: var(--fs-12);
  color: var(--text-4);
  padding: 20px 0;
  text-align: center;
  width: 100%;
}
/* 更多服务抽屉 */
.more-popup {
  border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  padding-bottom: var(--space-4);
}
.more-popup .more-title {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--text-1);
  text-align: center;
  padding: var(--space-4) 0 var(--space-2);
}
</style>
