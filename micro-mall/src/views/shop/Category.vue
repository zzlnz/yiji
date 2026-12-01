<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { showToast } from 'vant'
import { getCategories, getProducts } from '@/api/shop'
import { saveScrollPos, takeScrollPos } from '@/utils/scrollRestore'
import ProductCard from '@/components/ProductCard.vue'
import SkeletonGrid from '@/components/SkeletonGrid.vue'
import PageState from '@/components/PageState.vue'

const tree = ref([])
const products = ref([])
const active = ref(0)
const loading = ref(true)
const error = ref(false)
const refreshing = ref(false)
const rightRef = ref(null)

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
  await load()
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
      <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <SkeletonGrid v-if="loading" />
      <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
      <template v-else>
        <div v-for="(top, i) in blocks" :key="top.id" class="cat-block">
          <div class="top-name">{{ top.name }}</div>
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
  font-size: 15px;
  font-weight: 600;
  padding: 12px 0 6px;
}
.sub-name {
  font-size: 13px;
  color: var(--text-3);
  padding: 8px 0 6px;
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
</style>
