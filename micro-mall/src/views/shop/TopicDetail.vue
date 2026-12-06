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
        <div class="hero-scrim" aria-hidden="true"></div>
        <div class="hero-meta">
          <span>STORY / 专题</span>
          <span>N°{{ String(topic.id).padStart(2, '0') }}</span>
        </div>
        <figcaption class="hero-copy">
          <h1 class="title">{{ topic.title }}</h1>
          <p v-if="topic.subtitle" class="subtitle">{{ topic.subtitle }}</p>
        </figcaption>
      </figure>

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
  position: relative;
  margin: 0;
  height: clamp(420px, 72vh, 640px);
  overflow: hidden;
  background: var(--fill-2);
  display: flex;
  align-items: flex-end;
}
.hero-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 0%;
  display: block;
  will-change: transform;
}
.hero-scrim {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(to bottom, rgba(20, 18, 14, .42), rgba(20, 18, 14, 0) 22%),
    linear-gradient(to top, rgba(20, 18, 14, .8), rgba(20, 18, 14, .3) 38%, rgba(20, 18, 14, 0) 68%);
  pointer-events: none;
}
.hero-meta {
  position: absolute;
  top: 18px;
  left: var(--gutter);
  right: var(--gutter);
  z-index: 1;
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .22em;
  color: rgba(247, 245, 241, .82);
}
.hero-copy {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 760px;
  padding: 0 var(--gutter) 30px;
  color: #f7f5f1;
}
.title {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(38px, 4.6vw, 60px);
  font-weight: 400;
  line-height: 1.08;
  letter-spacing: .01em;
}
.subtitle {
  margin: 12px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: rgba(247, 245, 241, .8);
}.products { padding: 30px var(--gutter) 0; }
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

@media (max-width: 720px) {
  .hero { height: clamp(400px, 62vh, 520px); }
  .hero-copy { padding-bottom: 24px; }
  .title { font-size: 36px; }
  .subtitle { margin-top: 10px; font-size: 12px; }
  .hero-meta { top: 14px; }
}
</style>