<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getProducts, getBrands } from '@/api/shop'
import { formatPrice } from '@/utils/format'
import ProductCard from '@/components/ProductCard.vue'

const route = useRoute()
const router = useRouter()

const brandName = decodeURIComponent(route.params.name || '')
const brand = ref({ name: brandName, icon: '🏷️', story: '', productCount: 0 })
const products = ref([])
const loading = ref(true)

onMounted(async () => {
  // 查品牌元数据（icon + story）
  try {
    const { list } = await getBrands()
    const found = list.find(b => b.name === brandName)
    if (found) brand.value = found
  } catch {}
  // 查旗下商品
  try {
    const data = await getProducts({ brand: brandName, limit: 50 })
    products.value = Array.isArray(data) ? data : data.list || []
  } catch {} finally { loading.value = false }
})
</script>

<template>
  <div class="brand-detail">
    <van-nav-bar :title="brand.name" fixed placeholder left-arrow @click-left="router.back()" />

    <header class="brand-hero">
      <p class="eyebrow">BRAND / 品牌</p>
      <h1 class="b-name">{{ brand.name }}</h1>
      <p v-if="brand.story" class="b-story">{{ brand.story }}</p>
      <p class="b-meta">{{ brand.productCount || products.length }} 件商品<span v-if="brand.salesTotal"> · 累计销量 {{ brand.salesTotal }}</span></p>
    </header>

    <div v-if="loading" class="loading">加载中…</div>
    <p v-else-if="!products.length" class="empty">该品牌暂无商品</p>

    <div v-else class="product-grid">
      <ProductCard
        v-for="p in products"
        :key="p.id"
        :product="p"
        @click="router.push(`/product/${p.id}`)"
      />
    </div>
  </div>
</template>

<style scoped>
.brand-detail {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 40px;
}
.brand-hero {
  padding: 26px var(--gutter) 22px;
  border-bottom: 1px solid var(--text-1);
}
.eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.b-name {
  margin: 10px 0 0;
  font-family: var(--font-display);
  font-size: 38px;
  font-weight: 400;
  line-height: 1.15;
  color: var(--text-1);
}
.b-story {
  margin: 14px 0 0;
  max-width: 30em;
  font-size: 12px;
  line-height: 1.8;
  color: var(--text-3);
}
.b-meta {
  margin: 16px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--border-1);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .06em;
  color: var(--text-4);
}
.loading, .empty {
  text-align: center;
  color: var(--text-4);
  padding: 60px 0;
  font-size: 12px;
}
.product-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 26px var(--gutter);
  padding: 24px var(--gutter) 0;
}
</style>