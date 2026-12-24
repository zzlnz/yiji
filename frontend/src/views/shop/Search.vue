<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getProducts } from '@/api/shop'
import { formatPrice } from '@/utils/format'
import ProductCard from '@/components/ProductCard.vue'
import SkeletonGrid from '@/components/SkeletonGrid.vue'
import PageState from '@/components/PageState.vue'
import EditorialIcon from '@/components/EditorialIcon.vue'
import ProductFilter from '@/components/ProductFilter.vue'

const route = useRoute()
const router = useRouter()
const keyword = ref(route.query.keyword || '')
// filter=new/hot：首页「新品首发 / 热销榜单」入口直达筛选列表
const filter = ref(route.query.filter || '')
const sort = ref('default')
const searched = ref(false)
const typing = ref(false)
const error = ref(false)

// 高级筛选条件
const filters = ref({ categoryIds: [], brands: [], priceMin: '', priceMax: '', inStock: false })
const filterShow = ref(false)
const activeFilterCount = computed(() =>
  filters.value.categoryIds.length + filters.value.brands.length +
  (filters.value.priceMin !== '' ? 1 : 0) + (filters.value.priceMax !== '' ? 1 : 0) + (filters.value.inStock ? 1 : 0)
)
const onFilterApply = f => { filters.value = { ...f }; reload() }
const onFilterReset = () => {
  filters.value = { categoryIds: [], brands: [], priceMin: '', priceMax: '', inStock: false }
  reload()
}

const HISTORY_KEY = 'searchHistory'
const history = ref(JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'))
const hotProducts = ref([])
const hotWords = computed(() => hotProducts.value.map(p => p.name))

const suggestions = ref([])
let suggestTimer = null

const saveHistory = kw => {
  history.value = [kw, ...history.value.filter(h => h !== kw)].slice(0, 10)
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.value))
}
const clearHistory = () => {
  history.value = []
  localStorage.removeItem(HISTORY_KEY)
}

// 分页 + 无限滚动
const PAGE_SIZE = 10
const results = ref([])
const page = ref(1)
const hasMore = ref(true)
const listLoading = ref(false)
const listKey = ref(0)
const loadedOnce = ref(false)

const buildParams = () => {
  const p = {}
  const kw = keyword.value.trim()
  if (kw) p.keyword = kw
  if (filter.value === 'new') p.isNew = 1
  if (filter.value === 'hot') p.isHot = 1
  const s = sort.value !== 'default' ? sort.value : filter.value === 'hot' ? 'sales' : ''
  if (s) p.sort = s
  const f = filters.value
  if (f.categoryIds.length) p.categoryIds = f.categoryIds.join(',')
  if (f.brands.length) p.brands = f.brands.join(',')
  if (f.priceMin !== '') p.priceMin = f.priceMin
  if (f.priceMax !== '') p.priceMax = f.priceMax
  if (f.inStock) p.inStock = 1
  return p
}

// 重新加载：重置列表并通过 key 变化让 van-list 重新触发加载
const reload = () => {
  searched.value = true
  typing.value = false
  suggestions.value = []
  error.value = false
  results.value = []
  page.value = 1
  hasMore.value = true
  loadedOnce.value = false
  listKey.value++
}

const onLoad = async () => {
  try {
    const res = await getProducts({ ...buildParams(), page: page.value, pageSize: PAGE_SIZE })
    const list = res?.list || []
    results.value.push(...list)
    hasMore.value = !!res?.hasMore
    if (list.length) page.value += 1
  } catch {
    error.value = true
  } finally {
    loadedOnce.value = true
    listLoading.value = false
  }
}

const onSearch = () => {
  const kw = keyword.value.trim()
  if (!kw && !filter.value && !activeFilterCount.value) return
  if (kw) saveHistory(kw)
  // query 变化由 watch 触发查询，避免重复请求
  if ((route.query.keyword || '') !== kw) router.replace({ query: { ...route.query, keyword: kw || undefined } })
  else reload()
}

const searchWord = w => {
  keyword.value = w
  onSearch()
}

// 输入联想：300ms 防抖
const onInput = () => {
  typing.value = true
  clearTimeout(suggestTimer)
  const kw = keyword.value.trim()
  if (!kw) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      suggestions.value = await getProducts({ keyword: kw, limit: 8 })
    } catch {
      suggestions.value = []
    }
  }, 300)
}

const setSort = s => {
  if (sort.value === s) return
  sort.value = s
  reload()
}
const togglePrice = () => {
  sort.value = sort.value === 'price_asc' ? 'price_desc' : 'price_asc'
  reload()
}

const mode = computed(() => {
  if (typing.value) return keyword.value.trim() ? 'suggest' : 'discover'
  return searched.value ? 'result' : 'discover'
})

const pageTitle = computed(() => (filter.value === 'new' ? '新品首发' : filter.value === 'hot' ? '热销榜单' : '搜索商品'))

watch(() => route.query, q => {
  keyword.value = q.keyword || ''
  filter.value = q.filter || ''
  typing.value = false
  if (keyword.value.trim() || filter.value) reload()
  else searched.value = false
})

onMounted(async () => {
  if (keyword.value.trim() || filter.value) reload()
  try {
    hotProducts.value = await getProducts({ isHot: 1, limit: 6 })
  } catch {
    // 热词/推荐为辅助内容，失败静默
  }
})
onBeforeUnmount(() => { clearTimeout(suggestTimer) })
</script>

<template>
  <div class="search-page">
    <van-nav-bar :title="pageTitle" left-arrow fixed placeholder @click-left="router.back()" />
    <div class="search-field">
      <EditorialIcon name="search" :size="17" />
      <input
        v-model="keyword"
        type="search"
        placeholder="搜索单品、品类或品牌"
        autofocus
        @input="onInput"
        @keyup.enter="onSearch"
      />
      <button v-if="keyword" type="button" class="search-field__clear" aria-label="清空" @click="keyword = ''; onInput()">
        <EditorialIcon name="close" :size="14" />
      </button>
      <button type="button" class="search-field__go" @click="onSearch">搜索</button>
    </div>

    <!-- 输入联想 -->
    <div v-if="mode === 'suggest'" class="suggest">
      <div v-for="s in suggestions" :key="s.id" class="suggest-item" @click="searchWord(s.name)">
        <img :src="s.image" :alt="s.name" loading="lazy" />
        <span class="s-name">{{ s.name }}</span>
        <span class="s-price">{{ formatPrice(s.price) }}</span>
      </div>
      <div v-if="!suggestions.length" class="suggest-none">暂无联想，回车直接搜索</div>
    </div>

    <!-- 搜索历史 + 热门搜索 -->
    <div v-else-if="mode === 'discover'" class="discover">
      <section v-if="history.length" class="panel">
        <div class="panel-head">
          <span>搜索历史</span>
          <van-icon name="delete-o" class="clear" @click="clearHistory" />
        </div>
        <div class="tags">
          <span v-for="h in history" :key="h" class="tag" @click="searchWord(h)">{{ h }}</span>
        </div>
      </section>
      <section v-if="hotWords.length" class="panel">
        <div class="panel-head"><span>热门搜索</span></div>
        <div class="tags">
          <span v-for="(w, i) in hotWords" :key="w" class="tag" :class="{ hot: i < 3 }" @click="searchWord(w)">{{ w }}</span>
        </div>
      </section>
    </div>

    <!-- 搜索结果 -->
    <template v-else>
      <div class="sort-bar">
        <span :class="{ on: sort === 'default' }" @click="setSort('default')">综合</span>
        <span :class="{ on: sort === 'sales' }" @click="setSort('sales')">销量</span>
        <span :class="{ on: sort.startsWith('price') }" @click="togglePrice">
          价格<van-icon :name="sort === 'price_asc' ? 'arrow-up' : 'arrow-down'" />
        </span>
        <span class="filter-entry" :class="{ on: activeFilterCount }" @click="filterShow = true">
          筛选<van-icon name="filter-o" />
          <em v-if="activeFilterCount" class="filter-badge">{{ activeFilterCount }}</em>
        </span>
      </div>

      <van-list
        v-if="!error"
        :key="listKey"
        v-model:loading="listLoading"
        :finished="!hasMore"
        finished-text="没有更多了"
        :immediate-check="true"
        @load="onLoad"
      >
        <template #loading><SkeletonGrid v-if="!loadedOnce" /></template>
        <div v-if="results.length" class="result-grid stagger">
          <ProductCard v-for="(p, i) in results" :key="p.id" :product="p" :style="{ '--i': i }" />
        </div>
        <template v-else-if="loadedOnce && !listLoading">
          <PageState scene="search" description="没有找到相关商品" />
          <section v-if="hotProducts.length" class="recommend">
            <div class="rec-title">猜你喜欢</div>
            <div class="result-grid stagger">
              <ProductCard v-for="(p, i) in hotProducts" :key="p.id" :product="p" :style="{ '--i': i }" />
            </div>
          </section>
        </template>
      </van-list>
      <PageState v-else type="error" action-text="重试" @action="reload" />
    </template>

    <ProductFilter v-model="filterShow" :filters="filters" @apply="onFilterApply" @reset="onFilterReset" />
  </div>
</template>

<style scoped>
.search-field {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px var(--gutter) 14px;
  border-bottom: 1px solid var(--border-1);
  background: var(--bg);
}
.search-field :deep(svg) { color: var(--text-4); }
.search-field input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  outline: none;
  font-family: inherit;
  font-size: 14px;
  letter-spacing: 0.02em;
  color: var(--text-1);
  padding: 8px 0;
}
.search-field input::placeholder { color: var(--text-5); letter-spacing: 0.04em; }
.search-field__clear {
  border: 0;
  background: transparent;
  padding: 4px;
  color: var(--text-4);
  cursor: pointer;
}
.search-field__go {
  border: 0;
  background: transparent;
  padding: 4px 0 4px 10px;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: 0.14em;
  color: var(--text-1);
  cursor: pointer;
}
.search-page {
  padding-bottom: 16px;
  background: var(--bg);
  min-height: 100vh;
}
.suggest {
  background: var(--bg);
  margin: 0;
  border-radius: 0;
  overflow: hidden;
}
.suggest-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px var(--gutter);
  border-bottom: 1px solid var(--border-1);
  cursor: pointer;
}
.suggest-item:last-child {
  border-bottom: none;
}
.suggest-item img {
  width: 48px;
  height: 60px;
  border-radius: 0;
  object-fit: cover;
  background: var(--fill-2);
}
.s-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.s-price {
  color: var(--text-1);
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 400;
  font-variant-numeric: lining-nums tabular-nums;
}
.suggest-none {
  padding: 24px var(--gutter);
  font-size: 11px;
  color: var(--text-5);
  letter-spacing: 0.04em;
  text-align: left;
}
.discover {
  padding: 4px var(--gutter);
}
.panel {
  background: transparent;
  border-radius: 0;
  padding: 18px 0;
  margin-top: 0;
  border-bottom: 1px solid var(--border-1);
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 10px;
  letter-spacing: 0.16em;
  color: var(--text-4);
  font-weight: 400;
  margin-bottom: 12px;
}
.clear {
  color: var(--text-4);
  font-size: 16px;
  cursor: pointer;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tag {
  padding: 7px 12px;
  background: transparent;
  border: 1px solid var(--border-1);
  border-radius: 0;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tag.hot {
  color: var(--brand-deep);
  border-color: var(--brand-soft);
  background: var(--brand-soft-2);
}
.sort-bar {
  display: flex;
  background: var(--bg);
  padding: 0 var(--gutter);
  border-top: 1px solid var(--border-1);
  border-bottom: 1px solid var(--border-1);
}
.sort-bar span {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 13px 0;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--text-4);
  cursor: pointer;
}
.sort-bar span.on {
  color: var(--text-1);
  font-weight: 400;
}
.filter-entry {
  position: relative;
}
.filter-badge {
  position: absolute;
  top: 2px;
  right: calc(50% - 18px);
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
.result-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 12px;
}
.recommend {
  margin-top: 4px;
}
.rec-title {
  font-size: 15px;
  font-weight: 600;
  padding: 0 12px;
}
</style>
