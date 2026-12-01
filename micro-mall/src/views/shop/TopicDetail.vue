<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getTopic } from '@/api/shop'
import ProductCard from '@/components/ProductCard.vue'
import PageState from '@/components/PageState.vue'

const route = useRoute()
const router = useRouter()
const topic = ref(null)
const loading = ref(true)
const error = ref('')
const skinClass = computed(() => `topic-skin-${topic.value?.skin || 'default'}`)

const load = async () => {
  loading.value = true; error.value = ''
  try { topic.value = await getTopic(route.params.id) }
  catch (e) { error.value = e.message || '专题不存在' }
  finally { loading.value = false }
}
onMounted(load)
</script>

<template>
  <div class="topic-detail" :class="skinClass">
    <van-nav-bar :title="topic?.title || '专题详情'" left-arrow @click-left="router.back()" />
    <van-loading v-if="loading" class="loading" />
    <PageState v-else-if="error" scene="error" :text="error" />
    <template v-else-if="topic">
      <div class="hero">
        <img :src="topic.cover" class="hero-img" decoding="async" />
        <div class="hero-mask">
          <h1 class="title">{{ topic.title }}</h1>
          <div class="subtitle">{{ topic.subtitle }}</div>
        </div>
      </div>

      <div v-if="topic.rule" class="rule-card">
        <div class="rule-title">活动规则</div>
        <div class="rule-text">{{ topic.rule }}</div>
      </div>

      <div class="products">
        <div class="sec-title">专场好物</div>
        <PageState v-if="!topic.products || !topic.products.length" scene="product" text="该专题暂无商品" />
        <div v-else class="grid">
          <ProductCard v-for="p in topic.products" :key="p.id" :product="p" />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.topic-detail { min-height: 100vh; background: var(--bg-page); padding-bottom: 32px; }
.loading { display: block; text-align: center; padding: 60px 0; }
.hero { position: relative; aspect-ratio: 16 / 7; overflow: hidden; }
.hero-img { width: 100%; height: 100%; object-fit: cover; }
.hero-mask { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end;
  padding: 18px; background: linear-gradient(to top, rgba(0,0,0,0.7), rgba(0,0,0,0) 60%); }
.title { color: #fff; font-size: 24px; font-weight: 800; margin: 0; }
.subtitle { color: rgba(255,255,255,0.92); font-size: 14px; margin-top: 6px; }
.rule-card { margin: 12px; background: #fff; border-radius: 12px; padding: 14px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
.rule-title { font-size: 15px; font-weight: 700; margin-bottom: 6px; color: var(--brand); }
.rule-text { font-size: 13px; color: #666; line-height: 1.6; }
.products { padding: 0 12px; }
.sec-title { font-size: 16px; font-weight: 700; margin: 16px 4px 10px; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.topic-skin-spring { --bg-page: #fff7f2; }
</style>
