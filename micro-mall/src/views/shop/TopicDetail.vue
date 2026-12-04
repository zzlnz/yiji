<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getTopic } from '@/api/shop'
import ProductCard from '@/components/ProductCard.vue'
import PageState from '@/components/PageState.vue'
import { gsap, ScrollTrigger } from '@/utils/gsapMotion'

const route = useRoute()
const router = useRouter()
const topic = ref(null)
const loading = ref(true)
const error = ref('')
const skinClass = computed(() => `topic-skin-${topic.value?.skin || 'default'}`)
const heroEl = ref(null)
const heroImgEl = ref(null)
let heroSt = null

const initHeroParallax = () => {
  if (!heroEl.value || !heroImgEl.value) return
  heroSt?.scrollTrigger?.kill()
  heroSt?.kill()
  heroSt = null
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  gsap.set(heroImgEl.value, { transformOrigin: '50% 50%' })
  heroSt = gsap.fromTo(heroImgEl.value,
    { scale: 1, yPercent: 0 },
    {
      scale: 1.35,
      yPercent: 12,
      ease: 'none',
      scrollTrigger: {
        trigger: heroEl.value,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.6,
        invalidateOnRefresh: true
      }
    }
  )
}
const onHeroLoaded = () => ScrollTrigger.refresh()

const load = async () => {
  loading.value = true; error.value = ''
  try { topic.value = await getTopic(route.params.id) }
  catch (e) { error.value = e.message || '专题不存在' }
  finally { loading.value = false }
  await nextTick()
  if (topic.value) initHeroParallax()
}
onMounted(load)
onUnmounted(() => {
  heroSt?.scrollTrigger?.kill()
  heroSt?.kill()
  heroSt = null
})
</script>

<template>
  <div class="topic-detail" :class="skinClass">
    <van-nav-bar title="专题" left-arrow @click-left="router.back()" />
    <van-loading v-if="loading" class="loading" />
    <PageState v-else-if="error" scene="error" :text="error" />
    <template v-else-if="topic">
      <figure ref="heroEl" class="hero">
        <img ref="heroImgEl" :src="topic.cover" class="hero-img" decoding="async" @load="onHeroLoaded" />
      </figure>

      <header class="t-head">
        <p class="eyebrow">STORY / 专题</p>
        <h1 class="title">{{ topic.title }}</h1>
        <p v-if="topic.subtitle" class="subtitle">{{ topic.subtitle }}</p>
        <p v-if="topic.rule" class="rule-text">{{ topic.rule }}</p>
      </header>

      <section class="products">
        <div class="sec-head">
          <h2 class="sec-title">专场好物</h2>
          <span class="sec-note">SELECTED</span>
        </div>
        <PageState v-if="!topic.products || !topic.products.length" scene="product" text="该专题暂无商品" />
        <div v-else class="grid">
          <ProductCard v-for="p in topic.products" :key="p.id" :product="p" />
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.topic-detail {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 40px;
}
.loading { display: block; text-align: center; padding: 60px 0; }
.hero {
  margin: 0;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: var(--fill-2);
}
.hero-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  will-change: transform;
}
.t-head { padding: 24px var(--gutter) 22px; border-bottom: 1px solid var(--border-1); }
.eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--brand-deep);
}
.title {
  margin: 10px 0 0;
  font-family: var(--font-display);
  font-size: 34px;
  font-weight: 400;
  line-height: 1.2;
  color: var(--text-1);
}
.subtitle {
  margin: 10px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-3);
}
.rule-text {
  margin: 16px 0 0;
  padding-top: 14px;
  border-top: 1px solid var(--border-1);
  font-size: 11px;
  line-height: 1.7;
  color: var(--text-4);
}
.products { padding: 24px var(--gutter) 0; }
.sec-head {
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
  gap: 26px var(--gutter);
}
</style>