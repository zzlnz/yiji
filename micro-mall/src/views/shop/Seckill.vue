<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getSeckillList } from '@/api/shop'
import PageState from '@/components/PageState.vue'
import EditorialIcon from '@/components/EditorialIcon.vue'

const router = useRouter()
const route = useRoute()
const list = ref([])
const loading = ref(true)
const active = ref('active')
const tabs = [
  { key: 'active', label: '正在进行' },
  { key: 'upcoming', label: '即将开始' },
  { key: 'ended', label: '已结束' }
]
const group = k => list.value.filter(s => s.status === k)
const go = s => router.push(`/product/${s.product_id}?seckill=${s.id}`)

const fmtCd = sec => {
  sec = Math.max(0, Math.floor(sec))
  const h = String(Math.floor(sec / 3600)).padStart(2, '0')
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}
let timer = null
const tick = () => list.value.forEach(s => {
  if (s.countdown > 0) {
    s.countdown -= 1
    if (s.countdown <= 0 && s.status === 'active') s.status = 'ended'
  }
})

onMounted(async () => {
  if (route.query.tab) active.value = String(route.query.tab)
  try {
    list.value = await getSeckillList()
  } finally {
    loading.value = false
  }
  timer = setInterval(tick, 1000)
})
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<template>
  <div class="seckill-page">
    <van-nav-bar title="限时" left-arrow fixed placeholder @click-left="router.back()" />

    <header class="sk-head">
      <span class="eyebrow">LIMITED / 限时</span>
      <h1 class="sk-title font-display">本日场次</h1>
      <p class="sk-sub">数量有限，售完即止。价格仅在活动时段内有效。</p>
    </header>

    <nav class="sk-tabs">
      <button
        v-for="t in tabs"
        :key="t.key"
        type="button"
        class="sk-tab"
        :class="{ on: active === t.key }"
        @click="active = t.key"
      >
        {{ t.label }}<span class="sk-tab__cnt">{{ group(t.key).length }}</span>
      </button>
    </nav>

    <van-skeleton v-if="loading" title :row="4" class="skeleton" />
    <template v-else>
      <div v-if="group(active).length" class="sk-list">
        <article v-for="s in group(active)" :key="s.id" class="sk-row" @click="go(s)">
          <div class="sk-row__media">
            <img :src="s.product_image" :alt="s.product_name" loading="lazy" />
          </div>
          <div class="sk-row__info">
            <div class="sk-row__brand">JINGWU SELECTED</div>
            <h2 class="sk-row__name">{{ s.product_name }}</h2>
            <div class="sk-row__price">
              <span class="now">¥{{ Number(s.seckill_price).toFixed(2) }}</span>
              <s class="old">¥{{ Number(s.original_price).toFixed(2) }}</s>
            </div>
            <div class="sk-row__bar" aria-hidden="true">
              <span :style="{ width: `${Math.min(100, s.progress)}%` }" />
            </div>
            <div class="sk-row__meta">
              已购 {{ s.progress }}% · 余 {{ s.remain }} 件 · 限购 {{ s.limit_per_user > 0 ? s.limit_per_user : '不限' }}
            </div>
          </div>
          <div class="sk-row__side">
            <span class="sk-row__cd-label">{{ s.status === 'active' ? '距结束' : s.status === 'upcoming' ? '距开始' : '已结束' }}</span>
            <span class="sk-row__cd">{{ s.status !== 'ended' ? fmtCd(s.countdown) : '--:--:--' }}</span>
            <button
              type="button"
              class="sk-row__btn"
              :disabled="s.status === 'ended'"
              @click.stop="go(s)"
            >
              <span>{{ s.status === 'active' ? '立即选购' : s.status === 'upcoming' ? '开售提醒' : '已结束' }}</span>
              <EditorialIcon v-if="s.status !== 'ended'" name="arrow-right" :size="13" />
            </button>
          </div>
        </article>
      </div>
      <PageState v-else scene="product" description="该分类暂无活动" />
    </template>
  </div>
</template>

<style scoped>
.seckill-page {
  background: var(--bg);
  min-height: 100vh;
  padding-bottom: 40px;
}
.sk-head {
  padding: 24px var(--gutter) 18px;
  border-bottom: 1px solid var(--border-1);
}
.sk-title {
  margin: 10px 0 0;
  font-size: 28px;
  font-weight: 300;
  line-height: 1.15;
  letter-spacing: -0.01em;
  color: var(--text-1);
}
.sk-sub {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.7;
  letter-spacing: 0.02em;
  color: var(--text-4);
}
.sk-tabs {
  display: flex;
  gap: 22px;
  padding: 0 var(--gutter);
  border-bottom: 1px solid var(--border-1);
}
.sk-tab {
  position: relative;
  border: 0;
  background: transparent;
  padding: 14px 0 13px;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: 0.1em;
  color: var(--text-4);
  cursor: pointer;
}
.sk-tab.on { color: var(--text-1); }
.sk-tab.on::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 1px;
  background: var(--text-1);
}
.sk-tab__cnt {
  margin-left: 5px;
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--text-5);
}
.skeleton { padding: 20px var(--gutter); }
.sk-list { border-top: 0; }
.sk-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr) auto;
  gap: 16px;
  padding: 20px var(--gutter);
  border-bottom: 1px solid var(--border-1);
  cursor: pointer;
}
.sk-row__media {
  width: 104px;
  height: 136px;
  background: var(--fill-2);
  overflow: hidden;
}
.sk-row__media img { width: 100%; height: 100%; object-fit: cover; display: block; }
.sk-row__info { min-width: 0; display: flex; flex-direction: column; }
.sk-row__brand {
  font-size: 9px;
  letter-spacing: 0.2em;
  color: var(--text-5);
}
.sk-row__name {
  margin: 6px 0 0;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.45;
  color: var(--text-1);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.sk-row__price {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 10px;
}
.sk-row__price .now {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 400;
  color: var(--brand-deep);
  font-variant-numeric: lining-nums tabular-nums;
}
.sk-row__price .old {
  font-size: 11px;
  color: var(--text-5);
}
.sk-row__bar {
  height: 1px;
  background: var(--border-1);
  margin-top: auto;
  position: relative;
  overflow: hidden;
}
.sk-row__bar span {
  position: absolute;
  left: 0;
  top: 0;
  height: 1px;
  background: var(--brand-deep);
}
.sk-row__meta {
  margin-top: 7px;
  font-size: 9px;
  letter-spacing: 0.04em;
  color: var(--text-5);
}
.sk-row__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: space-between;
  padding: 2px 0;
}
.sk-row__cd-label {
  font-size: 9px;
  letter-spacing: 0.14em;
  color: var(--text-5);
}
.sk-row__cd {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}
.sk-row__btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid var(--text-1);
  background: transparent;
  color: var(--text-1);
  padding: 7px 10px;
  font-family: inherit;
  font-size: 10px;
  letter-spacing: 0.08em;
  cursor: pointer;
}
.sk-row__btn:disabled {
  border-color: var(--border-2);
  color: var(--text-5);
  cursor: not-allowed;
}
@media (max-width: 360px) {
  .sk-row { grid-template-columns: 88px minmax(0, 1fr); }
  .sk-row__media { width: 88px; height: 118px; }
  .sk-row__side { grid-column: 1 / -1; flex-direction: row; align-items: center; }
}
</style>
