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
    <van-loading v-if="loading" class="loading" />
    <PageState v-else-if="!list.length" scene="topic" text="暂无专题活动" />
    <div v-else class="list">
      <div v-for="t in list" :key="t.id" class="card" :class="`skin-${t.skin || 'default'}`" @click="open(t.id)">
        <img :src="t.cover" class="cover" loading="lazy" decoding="async" />
        <div class="overlay">
          <div class="title">{{ t.title }}</div>
          <div class="subtitle">{{ t.subtitle }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.topic-list { min-height: 100vh; background: var(--bg-page); padding-bottom: 24px; }
.loading { display: block; text-align: center; padding: 60px 0; }
.list { padding: 12px; display: flex; flex-direction: column; gap: 14px; }
.card { position: relative; border-radius: 14px; overflow: hidden; aspect-ratio: 16 / 7; box-shadow: 0 4px 14px rgba(0,0,0,0.1); }
.cover { width: 100%; height: 100%; object-fit: cover; }
.overlay { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; padding: 16px;
  background: linear-gradient(to top, rgba(0,0,0,0.62), rgba(0,0,0,0) 55%); }
.title { color: #fff; font-size: 20px; font-weight: 700; }
.subtitle { color: rgba(255,255,255,0.9); font-size: 13px; margin-top: 4px; }
.card.skin-spring { border: 2px solid var(--brand-light); }
</style>
