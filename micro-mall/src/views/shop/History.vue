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
    <van-nav-bar title="浏览历史" left-arrow fixed placeholder :right-text="list.length ? '清空' : ''" @click-left="router.back()" @click-right="onClear" />

    <van-skeleton v-if="loading" title :row="3" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!list.length" scene="history" description="暂无浏览记录" action-text="去逛逛" @action="router.push('/')" />

    <div v-else class="list stagger">
      <van-swipe-cell v-for="(p, i) in list" :key="p.id" class="swipe-row">
        <div class="item" :style="{ '--i': i }" @click="router.push(`/product/${p.id}`)">
          <img :src="p.image" :alt="p.name" loading="lazy" />
          <div class="info">
            <div class="name">{{ p.name }}</div>
            <div class="meta">
              <span class="price">{{ formatPrice(p.price) }}</span>
              <span class="time">{{ fmt(p.time) }} 浏览</span>
            </div>
          </div>
          <van-icon name="delete-o" class="del" @click.stop="onRemove(p)" />
        </div>
        <template #right>
          <van-button square type="danger" class="swipe-del" @click="onRemove(p)">删除</van-button>
        </template>
      </van-swipe-cell>
    </div>
  </div>
</template>

<style scoped>
.history {
  padding-bottom: 24px;
}
.skeleton {
  margin: 12px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 16px 12px;
}
.list {
  margin: 12px;
}
.swipe-row {
  margin-bottom: 8px;
  border-radius: var(--radius-md);
  overflow: hidden;
}
.item {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 10px;
  cursor: pointer;
}
.swipe-del {
  height: 100%;
  min-width: 64px;
}
.item img {
  width: 72px;
  height: 72px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--fill-2);
  flex-shrink: 0;
}
.info {
  flex: 1;
  min-width: 0;
}
.name {
  font-size: 14px;
  line-height: 1.4;
  height: 2.8em;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
}
.price {
  color: var(--brand);
  font-weight: 600;
}
.time {
  font-size: 11px;
  color: var(--text-5);
}
.del {
  font-size: 18px;
  color: var(--text-4);
  padding: 4px;
  flex-shrink: 0;
}
</style>
