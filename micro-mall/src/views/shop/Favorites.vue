<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getProductsByIds } from '@/api/shop'
import { useFavoritesStore } from '@/stores/favorites'
import { formatPrice } from '@/utils/format'
import { showUndoToast } from '@/utils/undo'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const fav = useFavoritesStore()
const list = ref([])
const loading = ref(true)
const error = ref(false)
const refreshing = ref(false)

const onRefresh = async () => {
  await load()
  refreshing.value = false
  showToast('已刷新')
}

const load = async () => {
  loading.value = true
  error.value = false
  try {
    list.value = fav.ids.length ? await getProductsByIds(fav.ids) : []
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}
onMounted(load)

const onRemove = p => {
  fav.toggle(p.id)
  const removed = p
  list.value = list.value.filter(i => i.id !== p.id)
  showUndoToast({
    message: '已取消收藏',
    onUndo: () => {
      fav.toggle(removed.id)
      list.value = [removed, ...list.value]
    }
  })
}
</script>

<template>
  <div class="favorites">
    <van-nav-bar title="我的收藏" left-arrow fixed placeholder @click-left="router.back()" />

    <header class="page-head">
      <p class="eyebrow">SAVED / 收藏</p>
      <div class="head-row">
        <h1 class="page-title">我的收藏</h1>
        <span v-if="list.length" class="count">{{ list.length }} 件</span>
      </div>
    </header>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
    <van-skeleton v-if="loading" title :row="3" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <div v-else-if="!list.length" class="empty">
      <span class="empty-mark">♡</span>
      <p class="empty-title">还没有收藏的商品</p>
      <p class="empty-sub">遇到喜欢的单品，轻点收藏即可留存于此。</p>
      <button class="ghost-btn" @click="router.push('/')">去逛逛</button>
    </div>

    <div v-else class="grid stagger">
      <article v-for="(p, i) in list" :key="p.id" class="card" :style="{ '--i': i }" @click="router.push(`/product/${p.id}`)">
        <div class="media"><img :src="p.image" :alt="p.name" loading="lazy" /></div>
        <p class="name">{{ p.name }}</p>
        <div class="bottom">
          <span class="price">{{ formatPrice(p.price) }}</span>
          <button class="del" @click.stop="onRemove(p)">移除</button>
        </div>
      </article>
    </div>
    </van-pull-refresh>
  </div>
</template>

<style scoped>
.favorites {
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
.count {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-4);
}
.skeleton { margin: 16px var(--gutter); background: transparent; }

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 26px var(--gutter);
  padding: 22px var(--gutter) 0;
}
.card { cursor: pointer; }
.media {
  aspect-ratio: 4 / 5;
  overflow: hidden;
  background: var(--fill-2);
}
.media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--duration-slow) var(--ease-out);
}
.card:active .media img { transform: scale(1.02); }
.name {
  margin: 10px 0 6px;
  font-size: 13px;
  line-height: 1.5;
  height: 3em;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  color: var(--text-1);
}
.bottom {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.price {
  font-family: var(--font-display);
  font-size: 16px;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.del {
  border: 0;
  background: none;
  padding: 0 0 2px;
  font-family: inherit;
  font-size: 10px;
  letter-spacing: .06em;
  color: var(--text-4);
  border-bottom: 1px solid var(--border-2);
  cursor: pointer;
}

.empty {
  padding: 90px var(--gutter) 0;
  text-align: center;
}
.empty-mark {
  display: block;
  font-family: var(--font-display);
  font-size: 56px;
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
