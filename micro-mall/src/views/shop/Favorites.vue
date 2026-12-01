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

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
    <van-skeleton v-if="loading" title :row="3" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!list.length" scene="favorites" description="还没有收藏的商品" action-text="去逛逛" @action="router.push('/')" />

    <div v-else class="grid stagger">
      <div v-for="(p, i) in list" :key="p.id" class="card" :style="{ '--i': i }" @click="router.push(`/product/${p.id}`)">
        <img :src="p.image" :alt="p.name" loading="lazy" />
        <div class="name">{{ p.name }}</div>
        <div class="bottom">
          <span class="price">{{ formatPrice(p.price) }}</span>
          <van-icon name="delete-o" class="del" @click.stop="onRemove(p)" />
        </div>
      </div>
    </div>
    </van-pull-refresh>
  </div>
</template>

<style scoped>
.favorites {
  padding-bottom: 24px;
}
.skeleton {
  margin: 12px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 16px 12px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin: 12px;
}
.card {
  background: var(--surface);
  border-radius: var(--radius-md);
  overflow: hidden;
  cursor: pointer;
}
.card img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  background: var(--fill-2);
  display: block;
}
.name {
  font-size: 13px;
  line-height: 1.4;
  height: 2.8em;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  padding: 8px 10px 0;
}
.bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px 10px;
}
.price {
  color: var(--brand);
  font-weight: 600;
}
.del {
  font-size: 18px;
  color: var(--text-4);
  padding: 2px;
}
</style>
