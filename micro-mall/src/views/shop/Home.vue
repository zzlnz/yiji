<script setup>
import { computed, onMounted, onUnmounted, ref, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getProducts, getSeckillList, getBanners, getRecommend, getTopics } from '@/api/shop'
import { useHistoryStore } from '@/stores/history'
import { formatPrice } from '@/utils/format'
import { entrance, scrollReveal, killScrollTriggers } from '@/utils/gsapMotion'
import ProductCard from '@/components/ProductCard.vue'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const keyword = ref('')
const FALLBACK_BANNERS = ['/images/fashion/banners/b1.jpg', '/images/fashion/banners/b2.jpg', '/images/fashion/banners/b3.jpg']
const banners = ref(FALLBACK_BANNERS.map(image => ({ image })))

const onBanner = b => {
  if (!b || !b.link) return
  if (/^https?:\/\//i.test(b.link)) { window.open(b.link, '_blank'); return }
  try { router.push(b.link) } catch { showToast('链接无效') }
}
const editorPicks = ref([])
const guessLike = ref([])
const topics = ref([])
const historyStore = useHistoryStore()
const loading = ref(true)
const error = ref(false)
const refreshing = ref(false)

// 榜单：4 tabs（飙升/好评为前端 mock，理由改服饰语境）
const rankTab = ref('hot')
const rankLabels = { hot: '热销榜', spike: '飙升榜', rating: '好评榜', new: '新品榜' }
const rankProducts = ref([])
const rankChanges = ref({})

const fetchRank = async tab => {
  if (tab === 'hot') return getProducts({ sort: 'sales', limit: 5 })
  if (tab === 'new') return getProducts({ sort: 'newest', limit: 5 })
  const hots = await getProducts({ sort: 'sales', limit: 10 })
  if (tab === 'spike') {
    const cuts = [2, 4, 1, 7, 0, -3, 5, 9, -2, 11]
    rankChanges.value = {}
    const reasons = ['编辑力荐', '秋冬上新', '限时秒杀', '穿搭种草', '通勤热销', '好评反哺', '面料口碑', '满减加持', '新品首发', '经典回购']
    hots.forEach((p, i) => { rankChanges.value[p.id] = { change: cuts[i % cuts.length], reason: reasons[i % reasons.length] } })
    return hots.slice(0, 5)
  }
  if (tab === 'rating') {
    rankChanges.value = {}
    const reasons = ['好评率 98.6%', '晒图量破千', '老客复购率 62%', '穿搭种草王', '面料口碑佳']
    hots.slice(0, 5).forEach((p, i) => { rankChanges.value[p.id] = { change: 0, reason: reasons[i] } })
    return hots.slice(0, 5)
  }
  return []
}
const loadRank = async () => { try { rankProducts.value = await fetchRank(rankTab.value) } catch { rankProducts.value = [] } }
watch(rankTab, loadRank)

// 安静秒杀楼层（逻辑不变，去进度条/已抢%）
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

const onRefresh = async () => { await load(); refreshing.value = false; showToast('已刷新') }

// 首屏高频入口 4 + 「更多」；低频全部收进抽屉（路由不变，真实可达）
const primaryGrids = [
  { icon: 'clock-o', text: '限时秒杀', to: '/seckill' },
  { icon: 'fire-o', text: '热销榜单', to: '/search?filter=hot' },
  { icon: 'new-arrival-o', text: '新品首发', to: '/search?filter=new' },
  { icon: 'coupon-o', text: '领券中心', to: '/coupons' }
]
const moreGrids = [
  { icon: 'calendar-o', text: '签到领券', to: '/checkin' },
  { icon: 'video-o', text: '直播', to: '/live' },
  { icon: 'gift-o', text: '专题活动', to: '/topics' },
  { icon: 'orders-o', text: '我的订单', to: '/orders' },
  { icon: 'newspaper-o', text: '资讯攻略', to: '/articles' },
  { icon: 'edit', text: '购物心得', to: '/reviews' },
  { icon: 'gold-coin-o', text: '充值中心', to: '/wallet' },
  { icon: 'medal-o', text: '品牌馆', to: '/brands' },
  { icon: 'diamond-o', text: '积分商城', to: '/points-mall' },
  { icon: 'friends-o', text: '拼团', to: '/group-buy' },
  { icon: 'balance-o', text: '砍价', to: '/bargain' }
]
const showMore = ref(false)

const onSearch = () => {
  const kw = keyword.value.trim()
  if (!kw) return
  router.push({ path: '/search', query: { keyword: kw } })
}
const onGrid = g => { if (g.to) router.push(g.to); else showToast('演示功能，仅供展示') }

// 沉浸 hero 文案（取自 banner 标题）
const heroTitle = computed(() => {
  const t = banners.value[0]?.title || '冬日静物诗'
  return t.split(' · ')[0]
})
const heroSub = computed(() => {
  const t = banners.value[0]?.title || ''
  return t.includes(' · ') ? t.split(' · ')[1] : '关于触感、温度与耐看的衣服'
})

const load = async () => {
  loading.value = true
  error.value = false
  try {
    const viewedIds = historyStore.items.slice(0, 20).map(i => i.id).join(',')
    const [picks, seckills, bs, recs, tps] = await Promise.all([
      getProducts({ sort: 'sales', limit: 8 }),
      getSeckillList().catch(() => []),
      getBanners().catch(() => []),
      getRecommend({ viewedIds, limit: 8 }).catch(() => []),
      getTopics().catch(() => [])
    ])
    editorPicks.value = picks
    seckillList.value = seckills || []
    guessLike.value = Array.isArray(recs) ? recs : []
    topics.value = Array.isArray(tps) ? tps.slice(0, 1) : []
    if (Array.isArray(bs) && bs.length) banners.value = bs
    tick()
    loadRank()
  } catch {
    error.value = true
  } finally {
    loading.value = false
    await nextTick()
    scrollReveal('[data-reveal]')
  }
}

let introTl = null
onMounted(() => {
  load()
  timer = setInterval(tick, 1000)
  introTl = entrance([document.querySelector('.hero-eyebrow'), document.querySelector('.hero-title'), document.querySelector('.hero-desc'), document.querySelector('.hero-link')])
})
onUnmounted(() => {
  if (timer) clearInterval(timer)
  killScrollTriggers()
  if (introTl) introTl.kill()
})
</script>

<template>
  <div class="home">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-search v-model="keyword" placeholder="搜索大衣、针织、连衣裙…" clearable @search="onSearch" class="home-search" />

      <!-- 沉浸季节服饰大片 -->
      <van-swipe class="hero" :autoplay="5000" :show-indicators="true" indicator-color="var(--surface)">
        <van-swipe-item v-for="b in banners" :key="b.id || b.image" @click="onBanner(b)">
          <div class="hero-media">
            <img :src="b.image" :alt="b.title || '季节服饰'" fetchpriority="high" decoding="async" />
            <div class="hero-veil"></div>
            <div class="hero-copy">
              <div class="hero-eyebrow eyebrow">JINGWU · 2026 秋冬</div>
              <h1 class="hero-title font-display">{{ heroTitle }}</h1>
              <p class="hero-desc">{{ heroSub }}</p>
              <span class="hero-link">进入精选 →</span>
            </div>
          </div>
        </van-swipe-item>
      </van-swipe>

      <!-- 高频入口 4 + 更多 -->
      <van-grid :column-num="5" :border="false" class="grid">
        <van-grid-item v-for="g in primaryGrids" :key="g.text" :icon="g.icon" :text="g.text" @click="onGrid(g)" />
        <van-grid-item icon="apps-o" text="更多" class="grid-more" @click="showMore = true" />
      </van-grid>

      <PageState v-if="error" type="error" action-text="重试" @action="load" />
      <van-skeleton v-else title :row="3" :loading="loading">
        <!-- 编辑精选 -->
        <section class="section" data-reveal>
          <div class="sec-head">
            <div>
              <div class="eyebrow">Editor's Pick</div>
              <div class="section-title">编辑精选</div>
            </div>
            <span class="text-link" @click="router.push('/search')">查看全部 →</span>
          </div>
          <div class="pick-grid">
            <ProductCard v-for="p in editorPicks" :key="p.id" :product="p" />
          </div>
        </section>

        <!-- 安静秒杀楼层 -->
        <section v-if="activeList.length" class="section seckill-floor" data-reveal>
          <div class="sec-head">
            <div>
              <div class="eyebrow">Limited Time</div>
              <div class="section-title">限时秒杀</div>
            </div>
            <span v-if="endCountdown > 0" class="cd">{{ fmtCd(endCountdown) }}</span>
            <span class="text-link" @click="router.push('/seckill')">更多 →</span>
          </div>
          <div class="seckill-scroll">
            <div v-for="s in activeList" :key="s.id" class="sk-card" @click="goSeckill(s)">
              <div class="sk-media"><img :src="s.product_image" :alt="s.product_name" loading="lazy" /></div>
              <div class="sk-name">{{ s.product_name }}</div>
              <div class="sk-price">
                <span class="now">¥{{ Number(s.seckill_price).toFixed(0) }}</span>
                <span class="old">¥{{ Number(s.original_price).toFixed(0) }}</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 拼团 / 砍价 安静双卡 -->
        <section class="section group-bargain-entry" data-reveal>
          <div class="gb-card" @click="router.push('/group-buy')">
            <div class="gb-text">
              <div class="gb-title font-display">拼团专区</div>
              <div class="gb-sub">2 人成团 · 立省 50+</div>
            </div>
            <van-icon name="friends-o" class="gb-icon" />
          </div>
          <div class="gb-card" @click="router.push('/bargain')">
            <div class="gb-text">
              <div class="gb-title font-display">好友砍价</div>
              <div class="gb-sub">砍到底价免费拿</div>
            </div>
            <van-icon name="balance-o" class="gb-icon" />
          </div>
        </section>

        <!-- 季节专题插页 -->
        <section v-if="topics.length" class="section topic-strip" data-reveal @click="router.push(`/topic/${topics[0].id}`)">
          <img :src="topics[0].cover" :alt="topics[0].title" loading="lazy" />
          <div class="topic-copy">
            <div class="eyebrow">Seasonal Edit</div>
            <div class="topic-title font-display">{{ topics[0].title }}</div>
            <div class="topic-sub">{{ topics[0].subtitle }}</div>
          </div>
        </section>

        <!-- 榜单 -->
        <section class="section rank-section" data-reveal>
          <div class="eyebrow">Ranking</div>
          <div class="section-title">榜单速递</div>
          <van-tabs v-model:active="rankTab" animated class="rank-tabs">
            <van-tab v-for="(label, key) in rankLabels" :key="key" :name="key" :title="label" />
          </van-tabs>
          <div class="hot-list">
            <div v-for="(p, i) in rankProducts" :key="p.id" class="hot-item" @click="router.push(`/product/${p.id}`)">
              <span class="rank" :class="{ top: i < 3 }">{{ i + 1 }}</span>
              <img :src="p.image" :alt="p.name" loading="lazy" />
              <div class="info">
                <div class="name">{{ p.name }}</div>
                <div v-if="rankChanges[p.id]?.reason" class="rank-reason">{{ rankChanges[p.id].reason }}</div>
                <div class="price-row">
                  <span class="price">{{ formatPrice(p.price) }}</span>
                  <span class="sales">已售{{ p.sales }}件</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 猜你喜欢 -->
        <section v-if="guessLike.length" class="section" data-reveal>
          <div class="eyebrow">For You</div>
          <div class="section-title">猜你喜欢</div>
          <div class="pick-grid">
            <ProductCard v-for="p in guessLike" :key="p.id" :product="p" />
          </div>
        </section>
      </van-skeleton>
    </van-pull-refresh>

    <!-- 更多服务抽屉：低频入口全部保留可达 -->
    <van-popup v-model:show="showMore" position="bottom" round class="more-popup">
      <div class="more-title font-display">更多服务</div>
      <van-grid :column-num="4" :border="false">
        <van-grid-item v-for="g in moreGrids" :key="g.text" :icon="g.icon" :text="g.text" @click="onGrid(g); showMore = false" />
      </van-grid>
    </van-popup>
  </div>
</template>

<style scoped>
.home { padding-bottom: 24px; }
.home-search { position: sticky; top: 0; z-index: 10; }

/* 沉浸 hero */
.hero { margin: 0; }
.hero-media { position: relative; height: 440px; overflow: hidden; }
.hero-media img { width: 100%; height: 100%; object-fit: cover; object-position: 60% 30%; display: block; }
.hero-veil { position: absolute; inset: 0; background: linear-gradient(to top, rgba(26,24,21,0.55) 0%, rgba(26,24,21,0.1) 45%, transparent 70%); }
.hero-copy { position: absolute; left: 0; right: 0; bottom: 0; padding: 0 var(--gutter) 40px; color: #fff; }
.hero-eyebrow { color: rgba(255,255,255,0.85); }
.hero-title { font-size: 44px; line-height: 1.05; margin: 8px 0 0; color: #fff; font-weight: 500; }
.hero-desc { font-size: 13px; margin-top: 10px; color: rgba(255,255,255,0.9); max-width: 30ch; }
.hero-link { display: inline-block; margin-top: 16px; font-size: 12px; letter-spacing: 0.12em; padding-bottom: 4px; border-bottom: 1px solid rgba(255,255,255,0.6); }
.hero :deep(.van-swipe__indicators) { bottom: 14px; }

/* 高频入口 */
.grid { margin: var(--space-3) var(--space-3) 0; }
.grid :deep(.van-grid-item__icon) { font-size: 22px; color: var(--accent); }
.grid :deep(.van-grid-item__text) { font-size: var(--fs-11); color: var(--text-2); margin-top: 6px; }
.grid :deep(.grid-more .van-grid-item__icon) { color: var(--text-3); }

.section { margin: var(--space-6) var(--gutter) 0; }
.sec-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin-bottom: var(--space-4); }
.eyebrow { margin-bottom: 4px; }
.section-title { margin-bottom: var(--space-4); }
.sec-head .section-title { margin-bottom: 0; }

.pick-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

/* 安静秒杀 */
.seckill-floor { background: var(--fill-2); border-radius: var(--radius-lg); padding: var(--space-4); }
.cd { font-family: var(--font-mono); font-size: var(--fs-14); color: var(--accent); font-variant-numeric: tabular-nums; letter-spacing: 0.05em; }
.seckill-scroll { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 4px; }
.sk-card { flex: 0 0 120px; background: var(--surface); border-radius: var(--radius-md); overflow: hidden; cursor: pointer; border: 1px solid var(--border-1); }
.sk-media { aspect-ratio: 4/5; overflow: hidden; background: var(--fill-2); }
.sk-card img { width: 100%; height: 100%; object-fit: cover; display: block; }
.sk-name { font-size: 12px; padding: 6px 8px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--text-1); }
.sk-price { display: flex; align-items: baseline; gap: 5px; padding: 2px 8px 8px; }
.sk-price .now { color: var(--accent); font-weight: 700; font-size: var(--fs-16); font-family: var(--font-mono); }
.sk-price .old { color: var(--text-5); font-size: 11px; text-decoration: line-through; }

/* 拼团砍价安静双卡 */
.group-bargain-entry { display: flex; gap: 12px; }
.gb-card { flex: 1; border-radius: var(--radius-lg); padding: var(--space-4); display: flex; align-items: center; gap: 10px; position: relative; overflow: hidden; background: var(--surface); border: 1px solid var(--border-1); cursor: pointer; transition: transform var(--duration-fast) var(--ease-out); }
.gb-card:active { transform: scale(0.98); }
.gb-title { font-size: var(--fs-16); font-weight: 500; color: var(--text-1); }
.gb-sub { font-size: var(--fs-11); margin-top: 3px; color: var(--text-3); }
.gb-icon { font-size: 28px; position: absolute; right: 12px; bottom: 10px; opacity: 0.5; color: var(--accent); }

/* 专题插页 */
.topic-strip { position: relative; border-radius: var(--radius-lg); overflow: hidden; cursor: pointer; height: 180px; }
.topic-strip img { width: 100%; height: 100%; object-fit: cover; display: block; }
.topic-copy { position: absolute; inset: 0; padding: var(--space-4); display: flex; flex-direction: column; justify-content: flex-end; background: linear-gradient(to top, rgba(26,24,21,0.5), transparent 60%); color: #fff; }
.topic-copy .eyebrow { color: rgba(255,255,255,0.8); }
.topic-title { font-size: var(--fs-24); font-weight: 500; margin-top: 4px; }
.topic-sub { font-size: 12px; margin-top: 4px; color: rgba(255,255,255,0.9); }

/* 榜单 */
.rank-tabs { margin: var(--space-2) 0 var(--space-3); }
.rank-tabs :deep(.van-tabs__nav) { background: transparent; }
.hot-list { background: var(--surface); border-radius: var(--radius-lg); overflow: hidden; border: 1px solid var(--border-1); }
.hot-item { display: flex; align-items: center; gap: 12px; padding: 12px; border-bottom: 1px solid var(--border-1); cursor: pointer; }
.hot-item:last-child { border-bottom: none; }
.rank { flex: 0 0 22px; height: 22px; line-height: 22px; text-align: center; border-radius: var(--radius-sm); background: var(--fill-2); color: var(--text-4); font-size: 13px; font-weight: 600; font-family: var(--font-mono); }
.rank.top { background: var(--accent); color: var(--on-brand); }
.hot-item img { width: 56px; height: 70px; border-radius: var(--radius-sm); object-fit: cover; background: var(--fill-2); }
.info { flex: 1; min-width: 0; }
.info .name { font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rank-reason { font-size: 11px; color: var(--text-3); margin-top: 3px; }
.price-row { display: flex; align-items: baseline; gap: 6px; margin-top: 4px; }
.price { color: var(--accent); font-weight: 700; font-family: var(--font-mono); }
.sales { margin-left: auto; font-size: 11px; color: var(--text-5); }

/* 更多抽屉 */
.more-popup { border-radius: var(--radius-xl) var(--radius-xl) 0 0; padding-bottom: var(--space-4); }
.more-title { font-size: var(--fs-20); font-weight: 500; text-align: center; padding: var(--space-4) 0 var(--space-3); }
.more-popup :deep(.van-grid-item__icon) { font-size: 22px; color: var(--accent); }
.more-popup :deep(.van-grid-item__text) { font-size: var(--fs-11); color: var(--text-2); }

/* 桌面端真响应式 */
@media (min-width: 768px) {
  .hero-media { height: 560px; }
  .hero-title { font-size: clamp(56px, 6vw, 88px); }
  .hero-copy { padding-bottom: 64px; max-width: var(--container-max); margin-inline: auto; }
  .hero-copy > * { max-width: 560px; }
  .section { margin-top: var(--space-8); }
  .pick-grid { grid-template-columns: repeat(4, 1fr); gap: 24px; }
  .group-bargain-entry { max-width: 720px; }
  .topic-strip { height: 280px; }
}
</style>