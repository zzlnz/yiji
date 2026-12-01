<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getProducts } from '@/api/shop'
import ProductCard from '@/components/ProductCard.vue'

const route = useRoute()
const router = useRouter()
const keyword = ref(route.query.keyword || '')
const results = ref([])
const loading = ref(false)

const doSearch = async () => {
  const kw = keyword.value.trim()
  if (!kw) return
  loading.value = true
  try {
    results.value = await getProducts({ keyword: kw })
  } finally {
    loading.value = false
  }
}

const onSearch = () => {
  router.replace({ query: { keyword: keyword.value.trim() } })
  doSearch()
}

watch(() => route.query.keyword, v => {
  keyword.value = v || ''
  doSearch()
})

onMounted(doSearch)
</script>

<template>
  <div class="search-page">
    <van-nav-bar title="搜索商品" left-arrow fixed placeholder @click-left="router.back()" />
    <van-search v-model="keyword" placeholder="搜索商品" clearable autofocus @search="onSearch" />
    <van-loading v-if="loading" class="loading" />
    <van-empty v-else-if="!results.length" description="没有找到相关商品" />
    <div v-else class="result-grid">
      <ProductCard v-for="p in results" :key="p.id" :product="p" />
    </div>
  </div>
</template>

<style scoped>
.loading {
  margin: 40px auto;
}
.result-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 12px;
}
</style>
