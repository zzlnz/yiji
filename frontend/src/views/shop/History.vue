<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { getProductsByIds } from '@/api/shop'
import { useHistoryStore } from '@/stores/history'
import { formatPrice } from '@/utils/format'
import { showUndoToast } from '@/utils/undo'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const history = useHistoryStore()
const list = ref([])
const loading = ref(true)
const error = ref(false)

const fmt = t => {
  const d = new Date(t)
  const p = n => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

const load = async () => {
  loading.value = true
  error.value = false
  try {
    const products = history.items.length ? await getProductsByIds(history.items.map(i => i.id)) : []
    const map = new Map(products.map(p => [p.id, p]))
    list.value = history.items.filter(i => map.has(i.id)).map(i => ({ ...map.get(i.id), time: i.time }))
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}
onMounted(load)

const onRemove = p => {
  history.remove(p.id)
  const removed = p
  list.value = list.value.filter(i => i.id !== p.id)
  showUndoToast({
    message: '已删除浏览记录',
    onUndo: () => {
      history.add(removed.id)
      list.value = [removed, ...list.value]
    }
  })
}

const onClear = async () => {
  try {
    await showConfirmDialog({ title: '清空历史', message: '确定清空全部浏览历史吗？' })
  } catch { return }
  history.clear()
  list.value = []
  showToast('已清空')
}
</script>

<template>
  <div class="history">
    <van-nav-bar title="浏览历史" left-arrow fixed placeholder @click-left="router.back()" />

    <header class="page-head">
      <p class="eyebrow">RECENTLY / 浏览</p>
      <div class="head-row">
        <h1 class="page-title">浏览历史</h1>
        <button v-if="list.length" class="clear-btn" @click="onClear">清空</button>
      </div>
    </header>

    <van-skeleton v-if="loading" title :row="3" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <div v-else-if="!list.length" class="empty">
      <span class="empty-mark">○</span>
      <p class="empty-title">暂无浏览记录</p>
      <p class="empty-sub">看过的单品会自动留在这里。</p>
      <button class="ghost-btn" @click="router.push('/')">去逛逛</button>
    </div>

    <div v-else class="list stagger">
      <article v-for="(p, i) in list" :key="p.id" class="item" :style="{ '--i': i }" @click="router.push(`/product/${p.id}`)">
        <div class="media"><img :src="p.image" :alt="p.name" loading="lazy" /></div>
        <div class="info">
          <p class="name">{{ p.name }}</p>
          <p class="price">{{ formatPrice(p.price) }}</p>
          <p class="time">{{ fmt(p.time) }} 浏览</p>
        </div>
        <button class="del" @click.stop="onRemove(p)">移除</button>
      </article>
    </div>
  </div>
</template>

<style scoped>
.history {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 32px;
}
.page-head {
  padding: 22px var(--gutter) 18px;
  border-bottom: 1px solid var(--border-1);
}
.eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.head-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 8px;
}
.page-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 32px;
  font-weight: 400;
  color: var(--text-1);
}
.clear-btn {
  border: 0;
  border-bottom: 1px solid var(--border-2);
  background: none;
  padding: 0 0 2px;
  font-family: inherit;
  font-size: 10px;
  color: var(--text-4);
  cursor: pointer;
}
.skeleton { margin: 16px var(--gutter); background: transparent; }
.list { padding: 0 var(--gutter); }
.item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 0;
  border-bottom: 1px solid var(--border-1);
  cursor: pointer;
}
.media {
  width: 76px;
  height: 96px;
  flex: none;
  overflow: hidden;
  background: var(--fill-2);
}
.media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.info { flex: 1; min-width: 0; }
.name {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  height: 3em;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  color: var(--text-1);
}
.price {
  margin: 6px 0 0;
  font-family: var(--font-display);
  font-size: 16px;
  color: var(--text-1);
}
.time {
  margin: 6px 0 0;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: .04em;
  color: var(--text-4);
}
.del {
  align-self: flex-start;
  margin-top: 4px;
  border: 0;
  padding: 0 0 2px;
  border-bottom: 1px solid var(--border-2);
  background: none;
  font-family: inherit;
  font-size: 9px;
  color: var(--text-4);
  cursor: pointer;
}

.empty {
  padding: 90px var(--gutter) 0;
  text-align: center;
}
.empty-mark {
  display: block;
  font-family: var(--font-display);
  font-size: 48px;
  line-height: 1;
  color: var(--brand);
}
.empty-title {
  margin: 22px 0 0;
  font-family: var(--font-display);
  font-size: 22px;
  color: var(--text-1);
}
.empty-sub {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: var(--text-4);
}
.ghost-btn {
  height: 46px;
  padding: 0 30px;
  margin-top: 24px;
  border: 1px solid var(--border-2);
  background: transparent;
  color: var(--text-1);
  font-family: inherit;
  font-size: 12px;
  border-radius: 0;
  cursor: pointer;
}
</style>