<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getTopics } from '@/api/shop'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const list = ref([])
const loading = ref(true)
const load = async () => {
  loading.value = true
  try { list.value = await getTopics() } finally { loading.value = false }
}
onMounted(load)
const open = id => router.push(`/topics/${id}`)
</script>

<template>
  <div class="topic-list">
    <van-nav-bar title="专题活动" left-arrow @click-left="router.back()" />

    <header class="page-head">
      <p class="eyebrow">STORIES / 专题</p>
      <h1 class="page-title">专题活动</h1>
      <p class="page-sub">以面料与季节为线索的编辑企划。</p>
    </header>

    <van-loading v-if="loading" class="loading" />
    <p v-else-if="!list.length" class="empty">暂无专题活动</p>
    <div v-else class="list">
      <article v-for="(t, i) in list" :key="t.id" class="card" @click="open(t.id)">
        <div class="media"><img :src="t.cover" class="cover" loading="lazy" decoding="async" /></div>
        <p class="index">{{ String(i + 1).padStart(2, '0') }} / STORY</p>
        <h2 class="title">{{ t.title }}</h2>
        <p v-if="t.subtitle" class="subtitle">{{ t.subtitle }}</p>
        <span class="more">查看专题</span>
      </article>
    </div>
  </div>
</template>

<style scoped>
.topic-list {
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
.loading { display: block; text-align: center; padding: 60px 0; }
.empty {
  padding: 80px 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-4);
}
.list { padding: 0 var(--gutter); }
.card {
  padding: 22px 0 24px;
  border-top: 1px solid var(--border-1);
  cursor: pointer;
}
.card:first-child { border-top: 1px solid var(--text-1); }
.media {
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: var(--fill-2);
}
.cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--duration-slow) var(--ease-out);
}
.card:active .cover { transform: scale(1.02); }
.index {
  margin: 14px 0 0;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .16em;
  color: var(--brand-deep);
}
.title {
  margin: 8px 0 0;
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 400;
  line-height: 1.25;
  color: var(--text-1);
}
.subtitle {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-3);
}
.more {
  display: inline-block;
  margin-top: 12px;
  padding-bottom: 2px;
  border-bottom: 1px solid var(--text-1);
  font-size: 10px;
  letter-spacing: .08em;
  color: var(--text-1);
}
</style>