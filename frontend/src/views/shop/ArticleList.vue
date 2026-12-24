<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getArticles } from '@/api/shop'
import SkeletonGrid from '@/components/SkeletonGrid.vue'
import PageState from '@/components/PageState.vue'
import { formatTime } from '@/utils/format'

const router = useRouter()
const list = ref([])
const loading = ref(true)
const category = ref('')
const cats = [
  { label: '全部', value: '' },
  { label: '选购指南', value: '选购指南' },
  { label: '使用技巧', value: '使用技巧' },
  { label: '新品资讯', value: '新品资讯' }
]
const load = async () => {
  loading.value = true
  try { list.value = await getArticles(category.value ? { category: category.value } : {}) }
  finally { loading.value = false }
}
onMounted(load)
const open = id => router.push(`/articles/${id}`)
</script>

<template>
  <div class="article-list">
    <van-nav-bar title="资讯攻略" left-arrow @click-left="router.back()" />

    <header class="page-head">
      <p class="eyebrow">JOURNAL / 资讯</p>
      <h1 class="page-title">资讯攻略</h1>
      <p class="page-sub">关于面料、剪裁与日常穿着的编辑笔记。</p>
    </header>

    <div class="cat-tabs">
      <button
        v-for="c in cats" :key="c.value" class="cat-tab"
        :class="{ active: category === c.value }"
        @click="category = c.value; load()"
      >{{ c.label }}</button>
    </div>

    <div v-if="loading" class="skeleton-wrap"><SkeletonGrid :rows="4" /></div>
    <template v-else>
      <p v-if="!list.length" class="empty">暂无资讯</p>
      <div v-else class="list">
        <article v-for="a in list" :key="a.id" class="card" @click="open(a.id)">
          <div class="media"><img :src="a.cover" class="cover" loading="lazy" decoding="async" /></div>
          <p class="kicker">{{ a.category || '资讯' }} <span>·</span> {{ formatTime(a.created_at) }}</p>
          <h2 class="title">{{ a.title }}</h2>
          <p class="summary">{{ a.summary }}</p>
          <p class="views">{{ a.views || 0 }} 次阅读</p>
        </article>
      </div>
    </template>
  </div>
</template>

<style scoped>
.article-list {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 40px;
}
.article-list :deep(.van-nav-bar) {
  position: sticky;
  top: 0;
  z-index: 6;
}
.page-head {
  padding: 22px var(--gutter) 18px;
}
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
.cat-tabs {
  display: flex;
  gap: 22px;
  padding: 0 var(--gutter);
  border-top: 1px solid var(--border-1);
  border-bottom: 1px solid var(--border-1);
  overflow-x: auto;
  scrollbar-width: none;
  position: sticky;
  top: 52px;
  z-index: 5;
  background: var(--bg);
}
.cat-tabs::-webkit-scrollbar { display: none; }
.cat-tab {
  position: relative;
  flex: 0 0 auto;
  padding: 13px 0;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: .06em;
  color: var(--text-4);
  cursor: pointer;
}
.cat-tab.active { color: var(--text-1); }
.cat-tab.active::after {
  content: '';
  position: absolute;
  left: 0; right: 0; bottom: -1px;
  height: 1.5px;
  background: var(--text-1);
}
.skeleton-wrap { padding: 16px var(--gutter); }
.list { padding: 0 var(--gutter); }
.card {
  padding: 22px 0 24px;
  border-bottom: 1px solid var(--border-1);
  cursor: pointer;
}
.media {
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: var(--fill-2);
  margin-bottom: 16px;
}
.cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--duration-slow) var(--ease-out);
}
.card:active .cover { transform: scale(1.02); }
.kicker {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .1em;
  color: var(--brand-deep);
}
.kicker span { margin: 0 6px; color: var(--text-4); }
.title {
  margin: 9px 0 0;
  font-family: var(--font-display);
  font-size: 21px;
  font-weight: 400;
  line-height: 1.35;
  color: var(--text-1);
}
.summary {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.views {
  margin: 10px 0 0;
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--text-4);
}
.empty {
  padding: 80px 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-4);
}
</style>