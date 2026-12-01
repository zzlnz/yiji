<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getProducts } from '@/api/shop'
import { formatPrice } from '@/utils/format'
import ProductCard from '@/components/ProductCard.vue'
import SkeletonGrid from '@/components/SkeletonGrid.vue'
import PageState from '@/components/PageState.vue'

const route = useRoute()
const router = useRouter()
const keyword = ref(route.query.keyword || '')
// filter=new/hot：首页「新品首发 / 热销榜单」入口直达筛选列表
const filter = ref(route.query.filter || '')
const results = ref([])
const loading = ref(false)
const error = ref(false)
const searched = ref(false)
const typing = ref(false)
const sort = ref('default')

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

const doSearch = async () => {
  const kw = keyword.value.trim()
  if (!kw && !filter.value) return
  loading.value = true
  error.value = false
  try {
    const params = {}
    if (kw) params.keyword = kw
    if (filter.value === 'new') params.isNew = 1
    if (filter.value === 'hot') params.isHot = 1
    const s = sort.value !== 'default' ? sort.value : filter.value === 'hot' ? 'sales' : ''
    if (s) params.sort = s
    results.value = await getProducts(params)
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

const onSearch = () => {
  const kw = keyword.value.trim()
  if (!kw && !filter.value) return
  typing.value = false
  suggestions.value = []
  searched.value = true
  if (kw) saveHistory(kw)
  // query 变化由 watch 触发查询，避免重复请求
  if ((route.query.keyword || '') !== kw) router.replace({ query: { ...route.query, keyword: kw || undefined } })
  else doSearch()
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
  doSearch()
}
const togglePrice = () => {
  sort.value = sort.value === 'price_asc' ? 'price_desc' : 'price_asc'
  doSearch()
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
  searched.value = !!(keyword.value.trim() || filter.value)
  if (searched.value) doSearch()
})

onMounted(async () => {
  if (keyword.value.trim() || filter.value) {
    searched.value = true
    doSearch()
  }
  try {
    hotProducts.value = await getProducts({ isHot: 1, limit: 6 })
  } catch {
    // 热词/推荐为辅助内容，失败静默
  }
})
</script>

<template>
  <div class="search-page">
    <van-nav-bar :title="pageTitle" left-arrow fixed placeholder @click-left="router.back()" />
    <van-search
      v-model="keyword"
      placeholder="搜索商品"
      clearable
      autofocus
      @search="onSearch"
      @update:model-value="onInput"
    />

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
      </div>
      <SkeletonGrid v-if="loading" />
      <PageState v-else-if="error" type="error" action-text="重试" @action="doSearch" />
      <template v-else-if="!results.length">
        <PageState description="没有找到相关商品" />
        <section v-if="hotProducts.length" class="recommend">
          <div class="rec-title">猜你喜欢</div>
          <div class="result-grid stagger">
            <ProductCard v-for="(p, i) in hotProducts" :key="p.id" :product="p" :style="{ '--i': i }" />
          </div>
        </section>
      </template>
      <div v-else class="result-grid stagger">
        <ProductCard v-for="(p, i) in results" :key="p.id" :product="p" :style="{ '--i': i }" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.search-page {
  padding-bottom: 16px;
}
.suggest {
  background: var(--surface);
  margin: 0 12px;
  border-radius: var(--radius-md);
  overflow: hidden;
}
.suggest-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--fill-2);
  cursor: pointer;
}
.suggest-item:last-child {
  border-bottom: none;
}
.suggest-item img {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--fill-2);
}
.s-name {
  flex: 1;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.s-price {
  color: var(--brand);
  font-size: 13px;
  font-weight: 600;
}
.suggest-none {
  padding: 16px;
  font-size: 12px;
  color: var(--text-4);
  text-align: center;
}
.discover {
  padding: 4px 12px;
}
.panel {
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 12px;
  margin-top: 10px;
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 10px;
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
  padding: 5px 12px;
  background: var(--fill-1);
  border-radius: var(--radius-round);
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tag.hot {
  color: var(--brand);
  background: var(--brand-soft);
}
.sort-bar {
  display: flex;
  background: var(--surface);
  padding: 0 12px;
  margin-top: 2px;
}
.sort-bar span {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 10px 0;
  font-size: 13px;
  color: var(--text-3);
  cursor: pointer;
}
.sort-bar span.on {
  color: var(--brand);
  font-weight: 600;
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
