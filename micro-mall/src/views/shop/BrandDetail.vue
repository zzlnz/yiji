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
    <van-nav-bar :title="brand.name" fixed placeholder left-text="返回" left-arrow @click-left="router.back()" />

    <!-- 品牌头图 -->
    <div class="brand-hero">
      <div class="b-icon">{{ brand.icon }}</div>
      <div class="b-text">
        <div class="b-name">{{ brand.name }}</div>
        <div class="b-story">{{ brand.story }}</div>
        <div class="b-meta">共 {{ brand.productCount || products.length }} 件商品 · 累计销量 {{ brand.salesTotal || '-' }}</div>
      </div>
    </div>

    <div v-if="loading" class="loading">加载中…</div>
    <div v-else-if="!products.length" class="empty">该品牌暂无商品</div>

    <!-- 旗下商品网格 -->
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
.brand-detail { padding-bottom: 20px; }
.brand-hero {
  margin: 12px; padding: 18px; border-radius: var(--radius-lg);
  background: linear-gradient(135deg, #ff9966, #ff5e62);
  color: #fff;
  display: flex; gap: 14px; align-items: center;
}
.brand-hero .b-icon {
  width: 56px; height: 56px; border-radius: 16px;
  background: rgba(255,255,255,0.25);
  display: flex; align-items: center; justify-content: center;
  font-size: 32px; flex-shrink: 0;
}
.brand-hero .b-name { font-size: 18px; font-weight: 700; }
.brand-hero .b-story { font-size: 12px; opacity: 0.9; margin-top: 4px; line-height: 1.5; }
.brand-hero .b-meta { font-size: 11px; opacity: 0.75; margin-top: 6px; }
.loading, .empty { text-align: center; color: var(--text-4); padding: 40px 0; }
.product-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
  padding: 0 12px;
}
</style>
