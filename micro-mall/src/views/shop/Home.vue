<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getProducts, getSeckillList, getRecommend } from '@/api/shop'
import { useHistoryStore } from '@/stores/history'
import { formatPriceEditorial } from '@/utils/format'
import { splitName } from '@/constants/fashion'
import { entrance, scrollReveal, killScrollTriggers } from '@/utils/gsapMotion'
import ProductCard from '@/components/ProductCard.vue'
import PageState from '@/components/PageState.vue'
import SectionHead from '@/components/SectionHead.vue'
import EditorialFeature from '@/components/EditorialFeature.vue'
import LookbookStrip from '@/components/LookbookStrip.vue'
import EditorialIcon from '@/components/EditorialIcon.vue'
import { FALLBACK_BANNERS, getHeroBanners, isHeroImageLoaded, markHeroImageLoaded } from '@/utils/heroPreload'
import SiteFooter from '@/components/SiteFooter.vue'

const router = useRouter()
const historyStore = useHistoryStore()

const banners = ref(FALLBACK_BANNERS)
const heroSwipe = ref(null)
const heroIndex = ref(0)
// 未预热的 Hero 图等 onload 后柔和淡入；已预热的图首帧直接显示，避免返回首页时再闪一次
const heroLoaded = ref(
  FALLBACK_BANNERS.reduce((state, b) => {
    state[b.image] = isHeroImageLoaded(b.image)
    return state
  }, {})
)
const applyHeroBanners = list => {
  const visible = Array.isArray(list) && list.length ? list : []
  const next = visible.length ? visible : banners.value
  const state = { ...heroLoaded.value }
  next.forEach(b => {
    if (!(b.image in state)) state[b.image] = isHeroImageLoaded(b.image)
  })
  heroLoaded.value = state
  banners.value = next
}
const onHeroLoaded = b => {
  if (!b?.image) return
  heroLoaded.value[b.image] = true
  markHeroImageLoaded(b.image)
}
const onHeroError = b => {
  if (b?.image) heroLoaded.value[b.image] = true
}
let introTl = null

const pad = n => String(n).padStart(2, '0')
const heroParts = b => {
  const t = b?.title || '秋冬系列'
  const [main, sub] = t.split(' · ')
  return { main, sub: sub || '关于触感、温度与耐看的衣服' }
}
const HERO_DESCS = [
  '羊毛与羊绒的厚度，接住降温后的每一次出门。',
  '美利奴与羊绒的柔软针织，贴身而不厚重。',
  '利落西装与阔腿裤，给通勤留一点松弛的秩序。',
  '奶油白与沙色叠在一起，柔软也能穿得有骨架。',
  '工装夹克配原色牛仔，把周末的节奏放慢一点。',
  '酒红与炭灰压住整身，深色里也留一口呼吸。'
]
const heroDesc = (b, i) => {
  const t = b?.title || ''
  if (/奶油|沙色/.test(t)) return HERO_DESCS[3]
  if (/橄榄|工装|牛仔/.test(t)) return HERO_DESCS[4]
  if (/深色|酒红|炭灰/.test(t)) return HERO_DESCS[5]
  if (/针织|织物|毛衣/.test(t)) return HERO_DESCS[1]
  if (/通勤|城市|西装|阔腿/.test(t)) return HERO_DESCS[2]
  if (/大衣|羊毛|羊绒|冬日/.test(t)) return HERO_DESCS[0]
  return HERO_DESCS[i % HERO_DESCS.length]
}
const onBanner = b => {
  if (!b?.link) return
  if (/^https?:\/\//i.test(b.link)) { window.open(b.link, '_blank'); return }
  try { router.push(b.link) } catch { showToast('链接无效') }
}
const primaryGrids = [
  { icon: 'grid', text: '分类', to: '/category' },
  { icon: 'clock', text: '限时', to: '/seckill' },
  { icon: 'chart', text: '榜单', to: '/search?filter=hot' },
  { icon: 'new', text: '新品', to: '/search?filter=new' },
  { icon: 'coupon', text: '礼券', to: '/coupon-center' }
]
const moreGrids = [
  { icon: 'calendar', text: '签到领券', to: '/checkin' },
  { icon: 'video', text: '直播', to: '/live' },
  { icon: 'gift', text: '专题活动', to: '/topics' },
  { icon: 'bag', text: '我的订单', to: '/orders' },
  { icon: 'book', text: '资讯手记', to: '/articles' },
  { icon: 'comment', text: '购物心得', to: '/reviews' },
  { icon: 'wallet', text: '充值中心', to: '/wallet' },
  { icon: 'medal', text: '品牌馆', to: '/brands' },
  { icon: 'diamond', text: '积分商城', to: '/points-mall' }
]
const showMore = ref(false)
const onGrid = g => {
  showMore.value = false
  if (g.to) router.push(g.to)
  else showToast('演示功能，仅供展示')
}

const editorPicks = ref([])
const guessLike = ref([])
const featureProduct = ref(null)
const loading = ref(true)
const error = ref(false)
const refreshing = ref(false)

// 榜单只保留真实可排序的两档：热销 / 上新
const rankTab = ref('hot')
const hotRank = ref([])
const newRank = ref([])
const rankList = computed(() => (rankTab.value === 'hot' ? hotRank.value : newRank.value))
const partsOf = p => splitName(p.name)

// 限时：逻辑不变，去进度条与「已抢%」
const seckillList = ref([])
const activeList = computed(() => seckillList.value.filter(s => s.status === 'active'))
const flashItems = computed(() => activeList.value.map(s => ({ ...s, parts: splitName(s.product_name) })))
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
  activeList.value.forEach(s => {
    if (s.countdown > 0) {
      s.countdown -= 1
      if (s.countdown <= 0 && s.status === 'active') s.status = 'ended'
    }
  })
  const ends = activeList.value.filter(s => s.status === 'active').map(s => s.countdown).filter(c => c > 0)
  endCountdown.value = ends.length ? Math.min(...ends) : 0
}
const goSeckill = s => router.push(`/product/${s.product_id}?seckill=${s.id}`)

const onRefresh = async () => {
  await load(true)
  refreshing.value = false
  showToast('已刷新')
}

const load = async (forceBanners = false) => {
  loading.value = true
  error.value = false
  try {
    const viewedIds = historyStore.items.slice(0, 20).map(i => i.id).join(',')
    const [picks, seckills, bs, recs, newest] = await Promise.all([
      getProducts({ sort: 'sales', limit: 8 }),
      getSeckillList().catch(() => []),
      getHeroBanners(forceBanners).catch(() => []),
      getRecommend({ viewedIds, limit: 8 }).catch(() => []),
      getProducts({ sort: 'newest', limit: 5 }).catch(() => [])
    ])
    editorPicks.value = picks || []
    hotRank.value = (picks || []).slice(0, 5)
    newRank.value = Array.isArray(newest) ? newest.slice(0, 5) : []
    featureProduct.value = (picks || []).find(p => /大衣|风衣|羽绒|外套|夹克/.test(p.name)) || (picks && picks[0]) || (newest && newest[0]) || null
    seckillList.value = seckills || []
    guessLike.value = Array.isArray(recs) ? recs : []
    if (Array.isArray(bs) && bs.length) applyHeroBanners(bs)
    tick()
  } catch {
    error.value = true
  } finally {
    loading.value = false
    await nextTick()
    scrollReveal('[data-reveal]')
  }
}

onMounted(() => {
  load()
  timer = setInterval(tick, 1000)
  introTl = entrance([...document.querySelectorAll('.hero-slide:first-child .hero-eyebrow, .hero-slide:first-child .hero-title, .hero-slide:first-child .hero-sub, .hero-slide:first-child .hero-desc, .hero-slide:first-child .hero-link')])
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
      <!-- Hero：满幅大片 + 左下编号文案 -->
      <section class="hero">
        <van-swipe
          ref="heroSwipe"
          class="hero-swipe"
          :autoplay="6000"
          :show-indicators="false"
          @change="heroIndex = $event"
        >
          <van-swipe-item v-for="(b, i) in banners" :key="b.image">
            <div class="hero-slide" @click="onBanner(b)">
              <div class="hero-media">
                <img
                  :src="b.image"
                  :alt="b.title || '季节服饰'"
                  :fetchpriority="i === 0 ? 'high' : 'auto'"
                  decoding="async"
                  :class="{ 'is-loading': !heroLoaded[b.image] }"
                  @load="onHeroLoaded(b)"
                  @error="onHeroError(b)"
                />
              </div>
              <div class="hero-copy">
                <div class="hero-eyebrow eyebrow">ISSUE {{ pad(i + 1) }} — AUTUMN / WINTER 2026</div>
                <h1 class="hero-title font-display">{{ heroParts(b).main }}</h1>
                <p class="hero-sub">{{ heroParts(b).sub }}</p>
                <p class="hero-desc">{{ heroDesc(b, i) }}</p>
                <span class="hero-link">
                  <span>探索本季</span>
                  <EditorialIcon name="arrow-right" :size="15" />
                </span>
              </div>
            </div>
          </van-swipe-item>
        </van-swipe>

        <div class="hero-foot">
          <span class="hero-counter">{{ pad(heroIndex + 1) }} <i>/</i> {{ pad(banners.length) }}</span>
        </div>
        <div class="hero-dots">
          <button
            v-for="(b, i) in banners"
            :key="`dot-${i}`"
            type="button"
            class="hero-dot"
            :class="{ active: i === heroIndex }"
            :aria-label="`第 ${i + 1} 张`"
            @click="heroSwipe?.swipeTo(i)"
          />
        </div>
      </section>

      <!-- 4 + 1 细线入口 -->
      <nav class="quick">
        <div class="editorial-container quick__inner">
          <button v-for="g in primaryGrids" :key="g.text" type="button" class="quick__item" @click="onGrid(g)">
            <EditorialIcon :name="g.icon" :size="22" />
            <span>{{ g.text }}</span>
          </button>
          <button type="button" class="quick__item quick__item--more" @click="showMore = true">
            <EditorialIcon name="more" :size="22" />
            <span>更多</span>
          </button>
        </div>
      </nav>

      <PageState v-if="error" type="error" action-text="重试" @action="load" />

      <div v-else-if="loading" class="home-loading editorial-container">
        <div class="home-loading__bar" />
        <div class="home-loading__grid">
          <span v-for="i in 8" :key="i" />
        </div>
      </div>

      <template v-else>
        <!-- 01 编辑精选 -->
        <section class="ed-section" data-reveal>
          <div class="editorial-container">
            <SectionHead index="01" en="CURATED" title="编辑精选" link-text="查看全部" to="/category" />
            <div class="product-grid">
              <ProductCard v-for="p in editorPicks" :key="p.id" :product="p" />
            </div>
          </div>
        </section>

        <!-- 02 限时 -->
        <section v-if="activeList.length" class="ed-section" data-reveal>
          <div class="editorial-container">
            <SectionHead index="02" en="LIMITED" title="限时 · 今日" link-text="全部场次" to="/seckill">
              <template #side>
                <span class="flash-cd"><span>距结束</span> {{ fmtCd(endCountdown) }}</span>
              </template>
            </SectionHead>

            <div class="flash-track">
              <button v-for="s in flashItems" :key="s.id" type="button" class="flash-card" @click="goSeckill(s)">
                <span class="flash-media"><img :src="s.product_image" :alt="s.product_name" loading="lazy" /></span>
                <span class="flash-info">
                  <span class="flash-name">{{ s.parts.base }}</span>
                  <span v-if="s.parts.color" class="flash-note">{{ s.parts.color }}</span>
                  <span class="flash-price">
                    <b>{{ formatPriceEditorial(s.seckill_price) }}</b>
                    <s v-if="s.original_price">{{ formatPriceEditorial(s.original_price) }}</s>
                  </span>
                  <span v-if="s.remain != null || s.stock != null" class="flash-stock">仅剩 {{ s.remain ?? s.stock }} 件</span>
                </span>
              </button>
            </div>
          </div>
        </section>

        <!-- 03 本期单品（双卡位） -->
        <EditorialFeature v-if="featureProduct" :product="featureProduct" index="03" />

        <!-- 04 榜单 -->
        <section class="ed-section" data-reveal>
          <div class="editorial-container">
            <SectionHead index="04" en="RANKING" title="本周榜单" link-text="完整榜单" to="/search" />
            <div class="rank-tabs">
              <button type="button" :class="{ active: rankTab === 'hot' }" @click="rankTab = 'hot'">热销</button>
              <button type="button" :class="{ active: rankTab === 'new' }" @click="rankTab = 'new'">上新</button>
            </div>
            <ol class="rank-list">
              <li v-for="(p, i) in rankList" :key="p.id" class="rank-item" @click="router.push(`/product/${p.id}`)">
                <span class="rank-no">{{ pad(i + 1) }}</span>
                <img :src="p.image" :alt="p.name" loading="lazy" />
                <div class="rank-info">
                  <span class="rank-name">{{ partsOf(p).base }}</span>
                  <span class="rank-note">{{ partsOf(p).color || '本季精选' }}</span>
                </div>
                <span class="rank-price">{{ formatPriceEditorial(p.price) }}</span>
              </li>
            </ol>
          </div>
        </section>

        <!-- 05 造型手记 -->
        <LookbookStrip />

        <!-- 06 猜你喜欢 -->
        <section v-if="guessLike.length" class="ed-section" data-reveal>
          <div class="editorial-container">
            <SectionHead index="06" en="FOR YOU" title="猜你喜欢" link-text="更多" to="/search" />
            <div class="product-grid">
              <ProductCard v-for="p in guessLike" :key="p.id" :product="p" />
            </div>
          </div>
        </section>

        <SiteFooter />
      </template>
    </van-pull-refresh>

    <!-- 全部服务：低频入口保留可达 -->
    <van-popup v-model:show="showMore" position="bottom" class="more-sheet">
      <div class="more-sheet__head">
        <div class="eyebrow">ALL SERVICES</div>
        <div class="more-sheet__title font-display">全部服务</div>
      </div>
      <div class="more-sheet__grid">
        <button v-for="(g, i) in moreGrids" :key="g.text" type="button" class="more-item" @click="onGrid(g)">
          <span class="more-item__no">{{ pad(i + 1) }}</span>
          <EditorialIcon :name="g.icon" :size="19" />
          <span class="more-item__label">{{ g.text }}</span>
        </button>
      </div>
      <div class="more-sheet__foot">
        <span>静物 JINGWU</span>
        <span>9 SERVICES</span>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.home {
  background: var(--fill-1);
}

/* ===== Hero ===== */
.hero {
  position: relative;
  background: var(--fill-2);
}
.hero-swipe {
  height: 68vh;
  min-height: 460px;
  max-height: 720px;
}
.hero-slide {
  position: relative;
  height: 100%;
  overflow: hidden;
  cursor: pointer;
}
.hero-media {
  position: absolute;
  inset: 0;
}
.hero-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 62% 28%;
  display: block;
  opacity: 1;
  transition: opacity 0.24s var(--ease-out);
}
.hero-media img.is-loading {
  opacity: 0;
}
.hero-slide::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(20, 18, 14, 0.62) 0%, rgba(20, 18, 14, 0.14) 46%, transparent 72%);
  pointer-events: none;
}
.hero-copy {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 64px;
  z-index: 2;
  padding: 0 var(--gutter);
  color: #fff;
}
.hero-eyebrow {
  color: rgba(255, 255, 255, 0.82);
}
.hero-title {
  margin: 10px 0 0;
  font-size: clamp(44px, 12vw, 64px);
  line-height: 1.04;
  letter-spacing: -0.01em;
  color: #fff;
}
.hero-sub {
  margin: 10px 0 0;
  font-family: var(--font-serif);
  font-size: 16px;
  color: rgba(255, 255, 255, 0.92);
}
.hero-desc {
  margin: 14px 0 0;
  max-width: 30ch;
  font-size: 12px;
  line-height: 1.8;
  color: rgba(255, 255, 255, 0.72);
}
.hero-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 20px;
  padding-bottom: 5px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.6);
  font-size: 11px;
  letter-spacing: 0.14em;
  color: #fff;
}
.hero-foot {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 20px;
  z-index: 3;
  padding: 0 var(--gutter);
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
}
.hero-counter {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.14em;
  color: rgba(255, 255, 255, 0.72);
}
.hero-counter i {
  font-style: normal;
  margin: 0 3px;
  opacity: 0.5;
}
.hero-dots {
  position: absolute;
  left: 50%;
  bottom: 22px;
  z-index: 4;
  transform: translateX(-50%);
  display: flex;
  gap: 6px;
  pointer-events: auto;
}
.hero-dot {
  width: 5px;
  height: 5px;
  padding: 0;
  border: 0;
  border-radius: 1px;
  background: rgba(255, 255, 255, 0.42);
  cursor: pointer;
  transition: background var(--duration-base) ease;
}
.hero-dot.active {
  width: 5px;
  background: #fff;
}
/* ===== 入口 ===== */
.quick {
  border-bottom: 1px solid var(--border-1);
  background: var(--fill-1);
}
.quick__inner {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
}
.quick__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 22px 2px 20px;
  background: none;
  border: 0;
  color: var(--text-1);
  font-size: 10px;
  letter-spacing: 0.1em;
  cursor: pointer;
  transition: color var(--duration-base) ease, transform var(--duration-base) var(--ease-out);
}
.quick__item:hover {
  color: var(--accent);
  transform: translateY(-2px);
}
.quick__item--more {
  color: var(--text-2);
}

/* ===== 商品墙 ===== */
.product-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 12px;
  row-gap: 26px;
}

/* ===== 限时 ===== */
.flash-cd {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.flash-cd span {
  color: var(--text-4);
  letter-spacing: 0.1em;
  margin-right: 4px;
}
.flash-track {
  display: flex;
  gap: 14px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding-bottom: 4px;
  scrollbar-width: none;
}
.flash-track::-webkit-scrollbar {
  display: none;
}
.flash-card {
  flex: 0 0 44%;
  max-width: 260px;
  scroll-snap-align: start;
  padding: 0;
  background: none;
  border: 0;
  text-align: left;
  cursor: pointer;
}
.flash-media {
  display: block;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  background: var(--fill-2);
}
.flash-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.9s var(--ease-out);
}
.flash-card:hover .flash-media img {
  transform: scale(1.04);
}
.flash-info {
  display: flex;
  flex-direction: column;
  padding-top: 10px;
}
.flash-name {
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 1.4;
  color: var(--text-1);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.flash-note {
  margin-top: 2px;
  font-size: 10px;
  color: var(--text-4);
}
.flash-price {
  margin-top: 6px;
  display: flex;
  align-items: baseline;
  gap: 7px;
  font-family: var(--font-mono);
}
.flash-price b {
  font-weight: 400;
  font-size: 13px;
  color: var(--text-1);
}
.flash-price s {
  font-size: 10px;
  color: var(--text-4);
}
.flash-stock {
  margin-top: 2px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.06em;
  color: var(--text-4);
}

/* ===== 榜单 ===== */
.rank-tabs {
  display: flex;
  gap: 24px;
  border-bottom: 1px solid var(--border-1);
  margin-bottom: 4px;
}
.rank-tabs button {
  position: relative;
  padding: 0 0 10px;
  background: none;
  border: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--text-3);
  cursor: pointer;
}
.rank-tabs button.active {
  color: var(--text-1);
}
.rank-tabs button.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 1px;
  background: var(--accent);
}
.rank-list {
  margin: 0;
  padding: 0;
  list-style: none;
  max-width: 820px;
}
.rank-item {
  display: grid;
  grid-template-columns: 28px 52px 1fr auto;
  align-items: center;
  gap: 14px;
  padding: 14px 0;
  border-bottom: 1px solid var(--border-1);
  cursor: pointer;
}
.rank-no {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--text-4);
}
.rank-item img {
  width: 52px;
  height: 65px;
  object-fit: cover;
  background: var(--fill-2);
  display: block;
}
.rank-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.rank-name {
  font-family: var(--font-serif);
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.rank-note {
  font-size: 10px;
  color: var(--text-4);
}
.rank-price {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

/* ===== 加载 ===== */
.home-loading {
  padding-top: 48px;
  padding-bottom: 48px;
}
.home-loading__bar {
  width: 180px;
  height: 28px;
  background: var(--fill-2);
  margin-bottom: 32px;
}
.home-loading__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 26px 12px;
}
.home-loading__grid span {
  aspect-ratio: 4 / 5;
  background: var(--fill-2);
}

/* ===== 全部服务 ===== */
.more-sheet {
  border-radius: 0;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
.more-sheet__head {
  padding: 24px var(--gutter) 16px;
  border-bottom: 1px solid var(--border-1);
}
.more-sheet__title {
  margin-top: 6px;
  font-size: 24px;
}
.more-sheet__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding: 0 var(--gutter);
}
.more-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px 0;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--border-1);
  color: var(--text-1);
  text-align: left;
  cursor: pointer;
}
.more-item:nth-last-child(-n + 1) {
  border-bottom: 0;
}
.more-item__no {
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--text-4);
  width: 16px;
}
.more-item__label {
  font-size: 12px;
  letter-spacing: 0.04em;
}
.more-sheet__foot {
  display: flex;
  justify-content: space-between;
  padding: 16px var(--gutter) 22px;
  border-top: 1px solid var(--border-1);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  color: var(--text-4);
}

/* ===== 桌面 ===== */
@media (min-width: 768px) {
  .hero-swipe {
    height: 560px;
    min-height: 560px;
  }
  .hero-slide {
    display: grid;
    grid-template-columns: 38% 62%;
    grid-template-rows: 100%;
    background: var(--fill-1);
  }
  .hero-media {
    position: relative;
    grid-column: 2;
    grid-row: 1;
    min-height: 0;
    overflow: hidden;
  }
  .hero-media img {
    position: absolute;
    inset: 0;
    object-position: center 24%;
  }
  .hero-slide::after {
    display: none;
  }
  .hero-copy {
    position: static;
    grid-column: 1;
    grid-row: 1;
    align-self: end;
    padding: 0 0 64px var(--gutter);
    max-width: 520px;
    color: var(--text-1);
  }
  .hero-eyebrow {
    color: var(--text-3);
  }
  .hero-title {
    font-size: clamp(56px, 8vw, 92px);
    color: var(--text-1);
  }
  .hero-sub {
    color: var(--text-2);
    font-size: 18px;
  }
  .hero-desc {
    color: var(--text-3);
  }
  .hero-link {
    border-color: var(--border-2);
    color: var(--text-1);
  }
  .hero-foot {
    left: auto;
    right: 62%;
    width: 38%;
    padding: 0 0 0 var(--gutter);
    color: var(--text-3);
  }
  .hero-counter {
    color: var(--text-4);
  }
  .hero-dot {
    background: var(--border-2);
  }
  .hero-dot.active {
    background: var(--accent);
  }
  .quick__inner {
    max-width: 820px;
    margin: 0 auto;
  }
  .quick__item {
    padding: 24px 2px 22px;
    font-size: 10px;
  }
  .product-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    column-gap: 24px;
    row-gap: 44px;
  }
  .flash-track {
    gap: 24px;
  }
  .flash-card {
    flex-basis: 240px;
  }
  .home-loading__grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 44px 24px;
  }
  .more-sheet__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 32px;
    max-width: 920px;
    margin-inline: auto;
  }
  .more-sheet__head,
  .more-sheet__foot {
    max-width: 920px;
    margin-inline: auto;
    width: 100%;
  }
}
</style>
