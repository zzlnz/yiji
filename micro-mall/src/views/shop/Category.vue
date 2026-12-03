<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { showToast } from 'vant'
import { getCategories, getProducts } from '@/api/shop'
import { saveScrollPos, takeScrollPos } from '@/utils/scrollRestore'
import ProductCard from '@/components/ProductCard.vue'
import SkeletonGrid from '@/components/SkeletonGrid.vue'
import PageState from '@/components/PageState.vue'
import ProductFilter from '@/components/ProductFilter.vue'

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
const reloadFiltered = () => { fResults.value = []; fPage.value = 1; fHasMore.value = true; fKey.value++ }
const onLoadFiltered = async () => {
  try {
    const res = await getProducts({ ...buildFilterParams(), page: fPage.value, pageSize: F_PAGE_SIZE })
    const list = res?.list || []
    fResults.value.push(...list)
    fHasMore.value = !!res?.hasMore
    if (list.length) fPage.value += 1
  } finally { fLoading.value = false }
}
const onFilterApply = f => { filters.value = { ...f }; reloadFiltered() }
const onFilterReset = () => { filters.value = { categoryIds: [], brands: [], priceMin: '', priceMax: '', inStock: false } }

// 手动点击左侧时置标志，避免滚动监听反向触发造成循环
let manualScroll = false
let scrollTimer = null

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

const onLeftChange = async index => {
  active.value = index
  manualScroll = true
  await nextTick()
  const el = rightRef.value
  const target = el?.querySelectorAll('.cat-block')[index]
  if (el && target) {
    const top = target.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop
    el.scrollTo({ top, behavior: 'smooth' })
  }
  setTimeout(() => { manualScroll = false }, 600)
}

// 右侧滚动（节流）→ 计算当前块 → 左侧高亮
const onRightScroll = () => {
  if (manualScroll || scrollTimer) return
  scrollTimer = setTimeout(() => {
    scrollTimer = null
    const el = rightRef.value
    if (!el) return
    const containerTop = el.getBoundingClientRect().top
    let idx = 0
    el.querySelectorAll('.cat-block').forEach((b, i) => {
      if (b.getBoundingClientRect().top - containerTop <= 10) idx = i
    })
    active.value = idx
  }, 80)
}

const load = async () => {
  loading.value = true
  error.value = false
  try {
    const [cats, prods] = await Promise.all([getCategories(), getProducts({ limit: 100 })])
    tree.value = cats
    products.value = prods
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

const onRefresh = async () => {
  if (filteredMode.value) reloadFiltered()
  else await load()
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
</script>

<template>
  <div class="category-page">
    <van-sidebar v-model="active" class="left" @change="onLeftChange">
      <van-sidebar-item v-for="c in tree" :key="c.id" :title="c.name" />
    </van-sidebar>

    <div ref="rightRef" class="right" @scroll="onRightScroll">
      <div class="right-head">
        <span class="right-title">{{ filteredMode ? '筛选结果' : '全部分类' }}</span>
        <span class="filter-entry" :class="{ on: activeFilterCount }" @click="filterShow = true">
          筛选<van-icon name="filter-o" />
          <em v-if="activeFilterCount" class="filter-badge">{{ activeFilterCount }}</em>
        </span>
      </div>
      <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <SkeletonGrid v-if="loading && !filteredMode" />
      <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
      <template v-else-if="filteredMode">
        <van-list
          :key="fKey"
          v-model:loading="fLoading"
          :finished="!fHasMore"
          finished-text="没有更多了"
          :immediate-check="true"
          @load="onLoadFiltered"
        >
          <template #loading><SkeletonGrid /></template>
          <div v-if="fResults.length" class="grid stagger">
            <ProductCard v-for="(p, pi) in fResults" :key="p.id" :product="p" :style="{ '--i': pi }" />
          </div>
        </van-list>
        <PageState v-if="!fResults.length && !fLoading" scene="product" description="没有符合条件的商品" />
      </template>
      <template v-else>
        <div v-for="(top, i) in blocks" :key="top.id" class="cat-block">
          <div v-if="top.image" class="cat-banner">
            <img :src="top.image" :alt="top.name" loading="lazy" />
            <span class="cat-banner-name">{{ top.name }}</span>
          </div>
          <div v-else class="top-name">{{ top.name }}</div>
          <div v-for="sub in top.children" :key="sub.id" class="sub-block">
            <div class="sub-name">{{ sub.name }}</div>
            <div v-if="sub.products.length" class="grid stagger">
              <ProductCard v-for="(p, pi) in sub.products" :key="p.id" :product="p" :style="{ '--i': pi }" />
            </div>
            <van-empty v-else :image-size="60" description="暂无商品" />
          </div>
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
  height: calc(100vh - 50px - env(safe-area-inset-bottom));
}
.left {
  flex: 0 0 88px;
  height: 100%;
  overflow-y: auto;
}
.right {
  flex: 1;
  height: 100%;
  overflow-y: auto;
  position: relative;
  background: var(--surface);
  padding: 0 10px 16px;
}
.top-name {
  font-family: var(--font-display);
  font-size: var(--fs-20);
  font-weight: 500;
  padding: 16px 0 8px;
}
.cat-banner {
  position: relative;
  margin: 12px 0 4px;
  border-radius: var(--radius-md);
  overflow: hidden;
  aspect-ratio: 3 / 1;
}
.cat-banner img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cat-banner-name {
  position: absolute;
  left: 14px; bottom: 10px;
  font-family: var(--font-display);
  font-size: var(--fs-18);
  color: #fff;
  text-shadow: 0 1px 8px rgba(0,0,0,0.4);
}
.sub-name {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  color: var(--text-4);
  padding: 12px 0 8px;
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px 10px;
}
.right-head {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 -10px 4px;
  padding: 8px 10px;
  background: var(--surface);
  border-bottom: 1px solid var(--fill-2);
}
.right-title {
  font-size: 14px;
  font-weight: 600;
}
.filter-entry {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: var(--text-3);
  padding: 4px 10px;
  background: var(--fill-1);
  border-radius: var(--radius-round);
  position: relative;
}
.filter-entry.on {
  color: var(--brand);
}
.filter-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  background: var(--brand);
  color: #fff;
  font-style: normal;
  font-size: 10px;
  min-width: 14px;
  height: 14px;
  line-height: 14px;
  border-radius: 7px;
  padding: 0 3px;
}
</style>
