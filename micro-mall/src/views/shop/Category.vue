<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { showToast } from 'vant'
import { getProducts } from '@/api/shop'
import { getCachedCategoryData, loadCategoryData } from '@/utils/categoryCache'
import { saveScrollPos, takeScrollPos } from '@/utils/scrollRestore'
import ProductCard from '@/components/ProductCard.vue'
import SkeletonGrid from '@/components/SkeletonGrid.vue'
import PageState from '@/components/PageState.vue'
import ProductFilter from '@/components/ProductFilter.vue'
import EditorialIcon from '@/components/EditorialIcon.vue'

const tree = ref([])
const products = ref([])
const active = ref(0)
const loading = ref(true)
const error = ref(false)
const refreshing = ref(false)
const rightRef = ref(null)

// 高级筛选：激活时右侧切换为分页平铺的筛选结果
const F_PAGE_SIZE = 10
const filterShow = ref(false)
const filters = ref({ categoryIds: [], brands: [], priceMin: '', priceMax: '', inStock: false })
const activeFilterCount = computed(() =>
  filters.value.categoryIds.length + filters.value.brands.length +
  (filters.value.priceMin !== '' ? 1 : 0) + (filters.value.priceMax !== '' ? 1 : 0) + (filters.value.inStock ? 1 : 0)
)
const filteredMode = computed(() => activeFilterCount.value > 0)
const fResults = ref([])
const fPage = ref(1)
const fHasMore = ref(true)
const fLoading = ref(false)
const fKey = ref(0)
const fTotal = ref(0)
const fError = ref(false)

const emptyFilters = () => ({ categoryIds: [], brands: [], priceMin: '', priceMax: '', inStock: false })

const buildFilterParams = () => {
  const p = {}
  const f = filters.value
  if (f.categoryIds.length) p.categoryIds = f.categoryIds.join(',')
  if (f.brands.length) p.brands = f.brands.join(',')
  if (f.priceMin !== '') p.priceMin = f.priceMin
  if (f.priceMax !== '') p.priceMax = f.priceMax
  if (f.inStock) p.inStock = 1
  return p
}

const reloadFiltered = () => {
  fResults.value = []
  fPage.value = 1
  fHasMore.value = true
  fTotal.value = 0
  fError.value = false
  fKey.value++
}

const onLoadFiltered = async () => {
  fError.value = false
  try {
    const res = await getProducts({ ...buildFilterParams(), page: fPage.value, pageSize: F_PAGE_SIZE })
    const list = res?.list || []
    fResults.value.push(...list)
    fTotal.value = Number(res?.total ?? fResults.value.length)
    fHasMore.value = !!res?.hasMore
    if (list.length) fPage.value += 1
  } catch {
    fError.value = true
    fHasMore.value = false
  } finally {
    fLoading.value = false
  }
}

const scrollRightTop = () => {
  if (rightRef.value) rightRef.value.scrollTop = 0
}

const setFilters = next => {
  filters.value = next
  fError.value = false
  scrollRightTop()
  if (activeFilterCount.value > 0) {
    reloadFiltered()
  } else {
    fResults.value = []
    fPage.value = 1
    fHasMore.value = true
    fTotal.value = 0
  }
}

const onFilterApply = f => setFilters({ ...f })
const onFilterReset = () => setFilters(emptyFilters())
const clearFilters = () => setFilters(emptyFilters())
const onRetryFiltered = () => reloadFiltered()

const removeChip = chip => {
  const next = {
    categoryIds: [...filters.value.categoryIds],
    brands: [...filters.value.brands],
    priceMin: filters.value.priceMin,
    priceMax: filters.value.priceMax,
    inStock: filters.value.inStock
  }
  if (chip.kind === 'category') next.categoryIds = next.categoryIds.filter(id => id !== chip.id)
  else if (chip.kind === 'brand') next.brands = next.brands.filter(b => b !== chip.id)
  else if (chip.kind === 'price') {
    next.priceMin = ''
    next.priceMax = ''
  } else if (chip.kind === 'stock') {
    next.inStock = false
  }
  setFilters(next)
}

// 手动点击左侧时置标志，避免滚动监听反向触发造成循环
let manualScroll = false
let scrollTimer = null
let unlockTimer = null
let scrollLockToken = 0

// 右侧长列表：每个一级分类一个块，块内按二级分类分组
const blocks = computed(() =>
  tree.value.map(top => ({
    ...top,
    children: (top.children || []).map(c => ({
      ...c,
      products: products.value.filter(p => p.category_id === c.id)
    }))
  }))
)

const flatCats = computed(() => {
  const map = new Map()
  tree.value.forEach(top => {
    map.set(top.id, top.name)
    ;(top.children || []).forEach(c => map.set(c.id, c.name))
  })
  return map
})

const productCountByCat = computed(() => {
  const map = {}
  products.value.forEach(p => {
    map[p.category_id] = (map[p.category_id] || 0) + 1
  })
  return map
})

const topCounts = computed(() => {
  const map = {}
  tree.value.forEach(top => {
    let n = productCountByCat.value[top.id] || 0
    ;(top.children || []).forEach(c => { n += productCountByCat.value[c.id] || 0 })
    map[top.id] = n
  })
  return map
})

const activeTop = computed(() => tree.value[active.value] || null)
const activeTopCount = computed(() => activeTop.value ? (topCounts.value[activeTop.value.id] || 0) : 0)
const headTitle = computed(() => filteredMode.value ? '筛选结果' : (activeTop.value?.name || '全部商品'))
const headCount = computed(() => filteredMode.value ? fTotal.value : activeTopCount.value)

const priceLabel = (min, max) => {
  if (min !== '' && max !== '') return '¥' + min + '–' + max
  if (min !== '') return '¥' + min + ' 以上'
  return '¥' + max + ' 以下'
}

const activeChips = computed(() => {
  const chips = []
  filters.value.categoryIds.forEach(id => {
    chips.push({
      key: 'cat-' + id,
      kind: 'category',
      id,
      label: flatCats.value.get(id) || ('分类 #' + id)
    })
  })
  filters.value.brands.forEach(b => {
    chips.push({ key: 'brand-' + b, kind: 'brand', id: b, label: b })
  })
  const f = filters.value
  if (f.priceMin !== '' || f.priceMax !== '') {
    chips.push({ key: 'price', kind: 'price', label: priceLabel(f.priceMin, f.priceMax) })
  }
  if (f.inStock) chips.push({ key: 'stock', kind: 'stock', label: '仅看有货' })
  return chips
})

const onLeftChange = async index => {
  if (filteredMode.value) clearFilters()
  active.value = index
  manualScroll = true
  const token = ++scrollLockToken
  await nextTick()
  const el = rightRef.value
  const target = el?.querySelectorAll('.cat-block')[index]
  if (el && target) {
    const headH = el.querySelector('.right-head')?.offsetHeight || 0
    const targetTop = target.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - headH
    el.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
  }
  const unlock = () => {
    if (token === scrollLockToken) manualScroll = false
  }
  if (el && typeof el.addEventListener === 'function') el.addEventListener('scrollend', unlock, { once: true })
  if (unlockTimer) clearTimeout(unlockTimer)
  unlockTimer = setTimeout(unlock, 1400)
}

// 右侧滚动（节流）→ 计算当前块 → 左侧高亮
const onRightScroll = () => {
  if (manualScroll || scrollTimer) return
  scrollTimer = setTimeout(() => {
    scrollTimer = null
    const el = rightRef.value
    if (!el) return
    const containerTop = el.getBoundingClientRect().top
    const headH = el.querySelector('.right-head')?.offsetHeight || 56
    let idx = 0
    el.querySelectorAll('.cat-block').forEach((b, i) => {
      if (b.getBoundingClientRect().top - containerTop <= headH + 24) idx = i
    })
    active.value = idx
  }, 80)
}

const load = async ({ force = false } = {}) => {
  const cached = getCachedCategoryData()
  if (cached) {
    // 有缓存先渲染，让切回分类时没有骨架屏；后台再按 TTL 静默刷新。
    tree.value = cached.tree
    products.value = cached.products
    loading.value = false
  } else {
    loading.value = true
  }
  error.value = false
  try {
    const data = await loadCategoryData({ force })
    tree.value = data.tree
    products.value = data.products
  } catch {
    if (!cached) error.value = true
  } finally {
    loading.value = false
  }
}

const onRefresh = async () => {
  if (filteredMode.value) reloadFiltered()
  else await load({ force: true })
  refreshing.value = false
  showToast('已刷新')
}

onBeforeRouteLeave(() => {
  saveScrollPos('/category', rightRef.value?.scrollTop || 0)
})

onMounted(async () => {
  await load()
  await nextTick()
  const saved = takeScrollPos('/category')
  if (saved && rightRef.value) rightRef.value.scrollTop = saved
})
onBeforeUnmount(() => {
  if (scrollTimer) { clearTimeout(scrollTimer); scrollTimer = null }
  if (unlockTimer) { clearTimeout(unlockTimer); unlockTimer = null }
})
</script>

<template>
  <div class="category-page">
    <nav class="left" aria-label="一级分类">
      <div v-if="loading && !tree.length" class="left-loading" aria-hidden="true">
        <span v-for="n in 7" :key="n" class="left-loading-bar" />
      </div>
      <button
        v-for="(c, i) in tree"
        :key="c.id"
        type="button"
        class="left-item"
        :class="{ active: active === i && !filteredMode }"
        :aria-current="active === i && !filteredMode ? 'true' : undefined"
        @click="onLeftChange(i)"
      >
        <span class="left-name">{{ c.name }}</span>
      </button>
    </nav>

    <div ref="rightRef" class="right" @scroll="onRightScroll">
      <div class="right-head">
        <div class="head-left">
          <span class="right-title">CATALOGUE</span>
          <span class="head-divider">/</span>
          <span class="head-current">{{ headTitle }}</span>
          <span class="head-count">{{ headCount }} 件</span>
        </div>
        <button type="button" class="filter-entry" :class="{ on: activeFilterCount }" @click="filterShow = true">
          <span>筛选</span>
          <EditorialIcon name="filter" :size="15" />
          <em v-if="activeFilterCount" class="filter-badge">{{ activeFilterCount }}</em>
        </button>
      </div>

      <div v-if="activeFilterCount" class="filter-summary">
        <button
          v-for="chip in activeChips"
          :key="chip.key"
          type="button"
          class="summary-chip"
          @click="removeChip(chip)"
        >
          <span class="summary-label">{{ chip.label }}</span>
          <EditorialIcon name="close" :size="11" class="summary-x" />
        </button>
        <button type="button" class="summary-clear" @click="clearFilters">清除全部</button>
      </div>

      <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
        <SkeletonGrid v-if="loading && !filteredMode" />
        <PageState v-else-if="error" type="error" action-text="重试" @action="load" />

        <template v-else-if="filteredMode">
          <PageState v-if="fError" type="error" action-text="重试" @action="onRetryFiltered" />
          <template v-else>
            <van-list
              :key="fKey"
              v-model:loading="fLoading"
              :finished="!fHasMore"
              :finished-text="fResults.length ? '没有更多了' : ''"
              :immediate-check="true"
              @load="onLoadFiltered"
            >
              <template #loading><SkeletonGrid /></template>
              <div v-if="fResults.length" class="grid stagger">
                <ProductCard v-for="(p, pi) in fResults" :key="p.id" :product="p" :style="{ '--i': pi }" />
              </div>
            </van-list>
            <PageState
              v-if="!fResults.length && !fLoading"
              scene="product"
              description="没有符合条件的商品"
              action-text="清除筛选"
              @action="clearFilters"
            />
          </template>
        </template>

        <template v-else>
          <div v-for="(top, i) in blocks" :key="top.id" class="cat-block">
            <div v-if="top.image" class="cat-banner">
              <img :src="top.image" :alt="top.name" loading="lazy" />
              <div class="cat-banner-copy">
                <span class="cat-banner-eyebrow">CATEGORY {{ String(i + 1).padStart(2, '0') }}</span>
                <span class="cat-banner-name font-display">{{ top.name }}</span>
              </div>
            </div>
            <div v-else class="top-name font-display">{{ top.name }}</div>

            <div v-for="sub in top.children" :key="sub.id" class="sub-block">
              <div class="sub-name">
                <span>{{ sub.name }}</span>
                <span class="sub-count">{{ sub.products.length }}</span>
              </div>
              <div v-if="sub.products.length" class="grid stagger">
                <ProductCard v-for="(p, pi) in sub.products" :key="p.id" :product="p" :style="{ '--i': pi }" />
              </div>
              <div v-else class="sub-empty">暂无商品</div>
            </div>
            <div v-if="!top.children.length" class="sub-empty">暂无子分类</div>
          </div>
        </template>
      </van-pull-refresh>

      <ProductFilter v-model="filterShow" :filters="filters" @apply="onFilterApply" @reset="onFilterReset" />
    </div>
  </div>
</template>

<style scoped>
.category-page {
  display: flex;
  height: calc(100vh - var(--header-h) - var(--tabbar-h) - env(safe-area-inset-bottom, 0px));
  height: calc(100svh - var(--header-h) - var(--tabbar-h) - env(safe-area-inset-bottom, 0px));
  background: var(--fill-1);
}
.left {
  flex: 0 0 104px;
  height: 100%;
  overflow-y: auto;
  border-right: 1px solid var(--border-1);
  padding: 8px 0 24px;
  scrollbar-width: none;
}
.left::-webkit-scrollbar { display: none; }
.left-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  width: 100%;
  padding: 13px 10px 13px 14px;
  background: none;
  border: 0;
  text-align: left;
  color: var(--text-3);
  cursor: pointer;
  transition: color var(--duration-base) ease;
}
.left-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 10px;
  bottom: 10px;
  width: 2px;
  background: transparent;
  transition: background var(--duration-base) ease;
}
.left-item.active {
  color: var(--text-1);
}
.left-item.active::before {
  background: var(--accent);
}
.left-name {
  font-family: var(--font-display);
  font-size: 13px;
  line-height: 1.35;
  letter-spacing: 0.01em;
}
.left-loading {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px;
}
.left-loading-bar {
  display: block;
  height: 15px;
  background: var(--fill-2);
}
.left-loading-bar:nth-child(even) { width: 72%; }

.right {
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow-y: auto;
  position: relative;
  background: var(--fill-1);
  padding: 0 var(--gutter) 32px;
}
.right-head {
  position: sticky;
  top: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 calc(var(--gutter) * -1);
  padding: 0 var(--gutter);
  height: 48px;
  background: var(--surface-glass);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border-1);
}
.head-left {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.right-title {
  flex: none;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.16em;
  color: var(--text-4);
}
.head-divider {
  flex: none;
  color: var(--text-5);
  font-size: 10px;
}
.head-current {
  min-width: 0;
  max-width: 34vw;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-family: var(--font-display);
  font-size: 13px;
  letter-spacing: 0.02em;
  color: var(--text-1);
}
.head-count {
  flex: none;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.06em;
  color: var(--text-4);
  white-space: nowrap;
}
.filter-entry {
  position: relative;
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 8px 0 7px;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--border-2);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--text-2);
  cursor: pointer;
}
.filter-entry.on {
  color: var(--accent);
  border-color: var(--accent);
}
.filter-badge {
  position: absolute;
  top: 2px;
  right: -10px;
  min-width: 13px;
  height: 13px;
  padding: 0 3px;
  background: var(--accent);
  color: var(--on-brand);
  font-style: normal;
  font-family: var(--font-mono);
  font-size: 8px;
  line-height: 13px;
  text-align: center;
}

.filter-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 14px 0 2px;
}
.summary-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  max-width: 220px;
  padding: 0 8px;
  border: 1px solid var(--border-2);
  border-radius: 2px;
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 11px;
  cursor: pointer;
}
.summary-chip:hover {
  border-color: var(--brand);
  color: var(--brand);
}
.summary-label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.summary-x { flex: none; color: var(--text-4); }
.summary-chip:hover .summary-x { color: var(--brand); }
.summary-clear {
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--text-4);
  font-size: 11px;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.summary-clear:hover { color: var(--text-1); }

.cat-block { padding-top: 4px; }
.cat-banner {
  position: relative;
  margin: 12px calc(var(--gutter) * -1) 8px;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  background: var(--fill-2);
}
.cat-banner img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  display: block;
}
.cat-banner::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(20, 18, 14, 0.55), transparent 62%);
}
.cat-banner-copy {
  position: absolute;
  left: calc(var(--gutter) + 12px);
  right: calc(var(--gutter) + 12px);
  bottom: 24px;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: #fff;
}
.cat-banner-eyebrow {
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.16em;
  color: rgba(255, 255, 255, 0.78);
}
.cat-banner-name {
  font-size: 26px;
  line-height: 1.15;
}
.top-name {
  font-size: 24px;
  padding: 28px 0 10px;
}
.sub-name {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 22px 0 12px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--border-1);
  font-family: var(--font-display);
  font-size: 12px;
  letter-spacing: 0.1em;
  color: var(--text-3);
}
.sub-count {
  flex: none;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--text-4);
}
.sub-empty {
  padding: 16px 0 4px;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--text-4);
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 12px;
  row-gap: 26px;
}
@media (min-width: 768px) {
  .left {
    flex-basis: 136px;
    padding-top: 12px;
  }
  .left-item {
    padding: 15px 12px 15px 18px;
  }
  .left-name {
    font-size: 14px;
  }
  .right-head {
    height: 56px;
  }
  .head-current { max-width: 28vw; }
  .cat-banner {
    aspect-ratio: 16 / 10;
    margin-top: 16px;
  }
  .cat-banner-copy {
    left: calc(var(--gutter) + 24px);
    right: calc(var(--gutter) + 24px);
    bottom: 32px;
  }
  .cat-banner-name {
    font-size: 34px;
  }
  .grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 24px;
    row-gap: 40px;
  }
}
@media (min-width: 1024px) {
  .category-page {
    height: calc(100vh - var(--header-h));
    height: calc(100svh - var(--header-h));
  }
  .left {
    flex-basis: 152px;
  }
  .head-current { max-width: 40vw; }
  .cat-banner {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 40%;
    grid-template-rows: 100%;
    aspect-ratio: auto;
    height: clamp(360px, 28vw, 440px);
    margin-top: 20px;
    border-bottom: 1px solid var(--border-1);
  }
  .cat-banner img {
    grid-column: 2;
    grid-row: 1;
    object-position: center top;
  }
  .cat-banner::after {
    display: none;
  }
  .cat-banner-copy {
    position: static;
    grid-column: 1;
    grid-row: 1;
    align-self: center;
    justify-content: center;
    right: auto;
    bottom: auto;
    gap: 12px;
    padding: 40px 32px 40px calc(var(--gutter) + 32px);
    color: var(--text-1);
  }
  .cat-banner-eyebrow {
    font-size: 9px;
    color: var(--text-4);
  }
  .cat-banner-name {
    font-size: clamp(44px, 4.4vw, 64px);
    line-height: 1.06;
  }
}
@media (min-width: 1200px) {
  .grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.summary-chip:focus-visible,
.summary-clear:focus-visible,
.left-item:focus-visible,
.filter-entry:focus-visible {
  outline: 1px solid var(--brand);
  outline-offset: 2px;
}
</style>
