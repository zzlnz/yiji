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
    <div class="cat-tabs">
      <div
        v-for="c in cats" :key="c.value" class="cat-tab"
        :class="{ active: category === c.value }"
        @click="category = c.value; load()"
      >{{ c.label }}</div>
    </div>

    <div v-if="loading" class="skeleton-wrap"><SkeletonGrid :rows="4" /></div>
    <template v-else>
      <PageState v-if="!list.length" scene="article" text="暂无资讯" />
      <div v-else class="list">
        <div v-for="a in list" :key="a.id" class="card" @click="open(a.id)">
          <img :src="a.cover" class="cover" loading="lazy" decoding="async" />
          <div class="info">
            <div class="title">{{ a.title }}</div>
            <div class="summary">{{ a.summary }}</div>
            <div class="meta">
              <van-tag plain type="primary">{{ a.category || '资讯' }}</van-tag>
              <span class="views"><van-icon name="eye-o" /> {{ a.views || 0 }}</span>
              <span class="date">{{ formatTime(a.created_at) }}</span>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.article-list { min-height: 100vh; background: var(--bg-page); }
.cat-tabs { display: flex; gap: 8px; padding: 10px 12px; overflow-x: auto; background: #fff; position: sticky; top: 0; z-index: 5; }
.cat-tab { flex: 0 0 auto; padding: 5px 14px; border-radius: 999px; background: #f5f5f5; font-size: 13px; color: #666; }
.cat-tab.active { background: var(--brand); color: #fff; }
.skeleton-wrap { padding: 12px; }
.list { padding: 8px 12px 24px; }
.card { display: flex; gap: 10px; background: #fff; border-radius: 10px; padding: 10px; margin-bottom: 10px; box-shadow: 0 1px 4px rgba(0,0,0,0.04); }
.cover { width: 110px; height: 80px; object-fit: cover; border-radius: 8px; background: #eee; flex-shrink: 0; }
.info { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; }
.title { font-size: 15px; font-weight: 600; color: #222; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.summary { font-size: 12px; color: #888; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
.meta { display: flex; align-items: center; gap: 10px; font-size: 11px; color: #aaa; }
.views { display: inline-flex; align-items: center; gap: 2px; }
</style>
