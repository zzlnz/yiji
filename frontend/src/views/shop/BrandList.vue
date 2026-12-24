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
    <van-nav-bar title="品牌馆" fixed placeholder left-arrow @click-left="router.back()" />

    <header class="page-head">
      <p class="eyebrow">BRANDS / 品牌</p>
      <h1 class="page-title">品牌馆</h1>
      <p class="page-sub">合作的独立设计工作室与成衣品牌。</p>
    </header>

    <div v-if="loading" class="loading">加载中…</div>
    <p v-else-if="!list.length" class="empty">暂无品牌</p>

    <div v-else class="brand-list-body">
      <article
        v-for="(b, i) in list"
        :key="b.name"
        class="brand-row"
        @click="router.push(`/brand/${encodeURIComponent(b.name)}`)"
      >
        <span class="index">{{ String(i + 1).padStart(2, '0') }}</span>
        <div class="b-info">
          <h2 class="b-name">{{ b.name }}</h2>
          <p class="b-meta">{{ b.productCount }} 件商品<span v-if="b.salesTotal"> · 累计 {{ b.salesTotal }} 件销量</span></p>
        </div>
        <span class="arrow">›</span>
      </article>
    </div>
  </div>
</template>

<style scoped>
.brand-list {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 40px;
}
.page-head { padding: 22px var(--gutter) 18px; }
.eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.page-title {
  margin: 8px 0 0;
  font-family: var(--font-display);
  font-size: 32px;
  font-weight: 400;
  color: var(--text-1);
}
.page-sub {
  margin: 8px 0 0;
  font-size: 11px;
  color: var(--text-4);
}
.loading, .empty {
  text-align: center;
  color: var(--text-4);
  padding: 60px 0;
  font-size: 12px;
}
.brand-list-body {
  padding: 0 var(--gutter);
  border-top: 1px solid var(--text-1);
}
.brand-row {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 22px 0;
  border-bottom: 1px solid var(--border-1);
  cursor: pointer;
}
.index {
  flex: none;
  width: 26px;
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--text-4);
}
.b-info { flex: 1; min-width: 0; }
.b-name {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 400;
  line-height: 1.2;
  color: var(--text-1);
}
.b-meta {
  margin: 7px 0 0;
  font-size: 10px;
  color: var(--text-4);
}
.arrow {
  flex: none;
  font-size: 20px;
  color: var(--text-4);
}
</style>