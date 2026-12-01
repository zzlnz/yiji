<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { getCategories, getProducts } from '@/api/shop'
import ProductCard from '@/components/ProductCard.vue'

const tree = ref([])
const products = ref([])
const active = ref(0)
const loading = ref(true)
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

onMounted(async () => {
  try {
    const [cats, prods] = await Promise.all([getCategories(), getProducts({ limit: 100 })])
    tree.value = cats
    products.value = prods
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="category-page">
    <van-sidebar v-model="active" class="left" @change="onLeftChange">
      <van-sidebar-item v-for="c in tree" :key="c.id" :title="c.name" />
    </van-sidebar>

    <div ref="rightRef" class="right" @scroll="onRightScroll">
      <van-loading v-if="loading" class="loading" />
      <template v-else>
        <div v-for="(top, i) in blocks" :key="top.id" class="cat-block">
          <div class="top-name">{{ top.name }}</div>
          <div v-for="sub in top.children" :key="sub.id" class="sub-block">
            <div class="sub-name">{{ sub.name }}</div>
            <div v-if="sub.products.length" class="grid">
              <ProductCard v-for="p in sub.products" :key="p.id" :product="p" />
            </div>
            <van-empty v-else :image-size="60" description="暂无商品" />
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.category-page {
  display: flex;
  height: calc(100vh - 50px);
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
  background: #fff;
  padding: 0 10px 16px;
}
.loading {
  margin: 40px auto;
}
.top-name {
  font-size: 15px;
  font-weight: 600;
  padding: 12px 0 6px;
}
.sub-name {
  font-size: 13px;
  color: #646566;
  padding: 8px 0 6px;
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
</style>
