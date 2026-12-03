<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getSeckillList } from '@/api/shop'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const route = useRoute()
const list = ref([])
const loading = ref(true)
const active = ref('active')
const tabs = [
  { key: 'active', label: '正在秒杀' },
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
const tick = () => list.value.forEach(s => { if (s.countdown > 0) s.countdown -= 1 })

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
    <van-nav-bar title="限时秒杀" left-arrow fixed placeholder @click-left="router.back()" />
    <div class="tabs">
      <div
        v-for="t in tabs" :key="t.key" class="tab" :class="{ on: active === t.key }"
        @click="active = t.key"
      >{{ t.label }}<span class="cnt">{{ group(t.key).length }}</span></div>
    </div>

    <van-skeleton v-if="loading" title :row="4" class="skeleton" />
    <template v-else>
      <div v-if="group(active).length" class="list">
        <div v-for="s in group(active)" :key="s.id" class="card" @click="go(s)">
          <img :src="s.product_image" :alt="s.product_name" loading="lazy" />
          <div class="info">
            <div class="name">{{ s.product_name }}</div>
            <div class="price-row">
              <span class="now">¥{{ Number(s.seckill_price).toFixed(2) }}</span>
              <span class="old">¥{{ Number(s.original_price).toFixed(2) }}</span>
            </div>
            <div class="bar"><div class="bar-inner" :style="{ width: s.progress + '%' }"></div></div>
            <div class="meta">已抢{{ s.progress }}% · 剩余{{ s.remain }}件 · 限购{{ s.limit_per_user > 0 ? s.limit_per_user : '不限' }}</div>
          </div>
          <div class="side">
            <div v-if="s.status === 'active'" class="cd">距结束</div>
            <div v-else-if="s.status === 'upcoming'" class="cd">距开始</div>
            <div v-else class="cd ended">已结束</div>
            <div class="cd-num">{{ s.status !== 'ended' ? fmtCd(s.countdown) : '--:--:--' }}</div>
            <van-button
              size="small" round type="danger"
              :disabled="s.status === 'ended'"
              @click.stop="go(s)"
            >{{ s.status === 'active' ? '马上抢' : s.status === 'upcoming' ? '提醒我' : '已结束' }}</van-button>
          </div>
        </div>
      </div>
      <PageState v-else scene="product" description="该分类暂无活动" />
    </template>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  background: var(--surface);
  position: sticky;
  top: 46px;
  z-index: 5;
}
.tab {
  flex: 1;
  text-align: center;
  padding: 10px 0;
  font-size: 14px;
  color: var(--text-3);
  position: relative;
}
.tab.on {
  color: var(--brand);
  font-weight: 600;
}
.tab.on::after {
  content: '';
  position: absolute;
  bottom: 4px;
  left: 50%;
  transform: translateX(-50%);
  width: 24px;
  height: 3px;
  border-radius: 2px;
  background: var(--brand);
}
.tab .cnt {
  margin-left: 3px;
  font-size: 11px;
  color: var(--text-5);
}
.skeleton {
  margin: 12px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 12px;
}
.list {
  padding: 10px 12px;
}
.card {
  display: flex;
  gap: 10px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 10px;
  margin-bottom: 10px;
}
.card img {
  width: 96px;
  height: 96px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--fill-2);
  flex-shrink: 0;
}
.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.name {
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.price-row {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin: 4px 0;
}
.now {
  color: var(--brand);
  font-size: 18px;
  font-weight: 700;
}
.old {
  color: var(--text-5);
  font-size: 12px;
  text-decoration: line-through;
}
.bar {
  height: 8px;
  background: #ffe0e0;
  border-radius: 4px;
  overflow: hidden;
}
.bar-inner {
  height: 100%;
  background: linear-gradient(90deg, var(--brand-light), var(--brand));
}
.meta {
  font-size: 11px;
  color: var(--text-4);
  margin-top: 3px;
}
.side {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 72px;
}
.cd {
  font-size: 10px;
  color: var(--text-4);
}
.cd.ended {
  color: var(--text-5);
}
.cd-num {
  font-size: 13px;
  font-weight: 700;
  color: var(--brand);
  font-variant-numeric: tabular-nums;
}
</style>
