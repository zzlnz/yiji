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
    <van-nav-bar title="资讯详情" left-arrow @click-left="router.back()" />
    <van-loading v-if="loading" class="loading" />
    <PageState v-else-if="error" scene="error" :text="error" />
    <template v-else-if="article">
      <header class="header">
        <p class="eyebrow">JOURNAL / {{ article.category || '资讯' }}</p>
        <h1 class="title">{{ article.title }}</h1>
        <div class="meta">
          <span v-if="article.author">{{ article.author }}</span>
          <span>{{ formatTime(article.created_at) }}</span>
          <span>{{ article.views || 0 }} 次阅读</span>
        </div>
      </header>

      <figure v-if="article.cover" class="cover-wrap">
        <img :src="article.cover" class="cover" decoding="async" />
      </figure>

      <div class="content rich-text" v-html="safeContent"></div>

      <section v-if="article.relatedProducts && article.relatedProducts.length" class="related">
        <div class="related-head">
          <h2 class="sec-title">相关推荐</h2>
          <span class="sec-note">SELECTED</span>
        </div>
        <div class="grid">
          <ProductCard v-for="p in article.relatedProducts" :key="p.id" :product="p" />
        </div>
      </section>
    </template>
  </div>
</template>



<style scoped>
.article-detail {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 40px;
}
.loading { display: block; text-align: center; padding: 60px 0; }
.header { padding: 26px var(--gutter) 20px; }
.eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--brand-deep);
}
.title {
  margin: 12px 0 0;
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 400;
  line-height: 1.3;
  color: var(--text-1);
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--border-1);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .06em;
  color: var(--text-4);
}
.cover-wrap {
  margin: 0;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: var(--fill-2);
}
.cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.content {
  padding: 24px var(--gutter) 8px;
  font-size: 14px;
  line-height: 1.95;
  color: var(--text-2);
}
.content :deep(p) { margin: 0 0 1.2em; }
.content :deep(img) {
  width: calc(100% + var(--gutter) * 2);
  max-width: none;
  margin: 1.4em calc(var(--gutter) * -1);
  display: block;
}
.content :deep(h2),
.content :deep(h3) {
  font-family: var(--font-display);
  font-weight: 400;
  color: var(--text-1);
  line-height: 1.4;
  margin: 1.6em 0 .6em;
}
.content :deep(h2) { font-size: 24px; }
.content :deep(h3) { font-size: 20px; }
.content :deep(blockquote) {
  margin: 1.6em 0;
  padding: 4px 0 4px 16px;
  border-left: 1px solid var(--brand);
  font-family: var(--font-display);
  font-size: 17px;
  color: var(--text-1);
}
.content :deep(table) {
  width: 100%;
  font-size: 12px;
  margin: 16px 0;
  border-collapse: collapse;
}
.content :deep(td),
.content :deep(th) {
  padding: 8px 6px;
  border-bottom: 1px solid var(--border-1);
  text-align: left;
}
.content :deep(a) { color: var(--brand-deep); }

.related {
  margin-top: 30px;
  padding: 24px var(--gutter) 0;
  border-top: 1px solid var(--border-1);
}
.related-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 18px;
}
.sec-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 400;
  color: var(--text-1);
}
.sec-note {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .2em;
  color: var(--text-4);
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px var(--gutter);
}
</style>