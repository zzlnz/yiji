<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getArticle } from '@/api/shop'
import ProductCard from '@/components/ProductCard.vue'
import PageState from '@/components/PageState.vue'
import { sanitizeHtml } from '@/utils/sanitize'
import { formatTime } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const article = ref(null)
const loading = ref(true)
const error = ref('')
const safeContent = computed(() => sanitizeHtml(article.value?.content || ''))

const load = async () => {
  loading.value = true; error.value = ''
  try { article.value = await getArticle(route.params.id) }
  catch (e) { error.value = e.message || '文章不存在' }
  finally { loading.value = false }
}
onMounted(load)
</script>

<template>
  <div class="article-detail">
    <van-nav-bar :title="article?.title || '文章详情'" left-arrow @click-left="router.back()" />
    <van-loading v-if="loading" class="loading" />
    <PageState v-else-if="error" scene="error" :text="error" />
    <template v-else-if="article">
      <div class="header">
        <h1 class="title">{{ article.title }}</h1>
        <div class="meta">
          <van-tag plain type="primary">{{ article.category || '资讯' }}</van-tag>
          <span>{{ article.author }}</span>
          <span><van-icon name="eye-o" /> {{ article.views || 0 }}</span>
          <span>{{ formatTime(article.created_at) }}</span>
        </div>
      </div>
      <img v-if="article.cover" :src="article.cover" class="cover" decoding="async" />
      <div class="content rich-text" v-html="safeContent"></div>

      <div v-if="article.relatedProducts && article.relatedProducts.length" class="related">
        <div class="sec-title">相关推荐</div>
        <div class="grid">
          <ProductCard v-for="p in article.relatedProducts" :key="p.id" :product="p" />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.article-detail { min-height: 100vh; background: #fff; }
.loading { display: block; text-align: center; padding: 60px 0; }
.header { padding: 16px 16px 8px; }
.title { margin: 0; font-size: 20px; font-weight: 700; line-height: 1.4; color: #1a1a1a; }
.meta { display: flex; align-items: center; gap: 10px; margin-top: 10px; font-size: 12px; color: #999; flex-wrap: wrap; }
.cover { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; background: #f2f2f2; }
.content { padding: 16px; font-size: 15px; line-height: 1.75; color: #333; }
.content :deep(img) { max-width: 100%; border-radius: 8px; margin: 10px 0; }
.content :deep(h3) { font-size: 17px; margin: 18px 0 8px; }
.content :deep(table) { width: 100%; font-size: 13px; margin: 10px 0; }
.related { padding: 8px 12px 32px; background: var(--bg-page); border-top: 8px solid var(--bg-page); }
.sec-title { font-size: 16px; font-weight: 700; margin: 12px 4px; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
</style>
