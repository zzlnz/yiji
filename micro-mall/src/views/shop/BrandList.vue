<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getBrands } from '@/api/shop'

const router = useRouter()
const list = ref([])
const loading = ref(true)

onMounted(async () => {
  try {
    const data = await getBrands()
    list.value = data.list || []
  } catch {} finally { loading.value = false }
})
</script>

<template>
  <div class="brand-list">
    <van-nav-bar title="品牌馆" fixed placeholder left-text="返回" left-arrow @click-left="router.back()" />

    <div v-if="loading" class="loading">加载中…</div>
    <div v-else-if="!list.length" class="empty">暂无品牌</div>

    <div v-else class="brand-grid">
      <div
        v-for="b in list"
        :key="b.name"
        class="brand-card"
        @click="router.push(`/brand/${encodeURIComponent(b.name)}`)"
      >
        <div class="b-icon">{{ b.icon }}</div>
        <div class="b-info">
          <div class="b-name">{{ b.name }}</div>
          <div class="b-meta">
            <span>{{ b.productCount }} 件商品</span>
            <span v-if="b.salesTotal">·</span>
            <span v-if="b.salesTotal">累计 {{ b.salesTotal }} 件销量</span>
          </div>
        </div>
        <van-icon name="arrow" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.brand-list { padding: 12px; }
.loading, .empty { text-align: center; color: var(--text-4); padding: 40px 0; }
.brand-grid { display: grid; gap: 10px; grid-template-columns: 1fr 1fr; }
.brand-card {
  background: var(--surface); border-radius: var(--radius-lg); padding: 14px;
  display: flex; flex-direction: column; gap: 6px;
  align-items: center; text-align: center;
  cursor: pointer;
}
.brand-card:active { background: var(--fill-2); }
.b-icon {
  width: 48px; height: 48px; border-radius: 14px;
  background: linear-gradient(135deg, #ff8c69, #ff6a88);
  display: flex; align-items: center; justify-content: center;
  font-size: 28px; color: #fff;
}
.b-name { font-size: 14px; font-weight: 600; }
.b-meta { font-size: 11px; color: var(--text-4); }
</style>
