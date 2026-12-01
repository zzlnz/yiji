<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMessageGroups } from '@/api/shop'
import { useMessageStore } from '@/stores/message'
import PageState from '@/components/PageState.vue'

const router = useRouter()
const msg = useMessageStore()
const groups = ref([])
const loading = ref(true)
const error = ref(false)

const shortTime = t => (t ? String(t).slice(5, 10) : '')

const load = async () => {
  loading.value = true
  error.value = false
  try {
    groups.value = await getMessageGroups()
    msg.markRead()
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="message-page">
    <van-nav-bar title="消息" fixed placeholder />
    <div v-if="loading" class="skeleton-list">
      <van-skeleton v-for="n in 3" :key="n" title :row="1" avatar />
    </div>
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!groups.length" description="暂无消息" />
    <van-cell-group v-else inset class="group-list stagger">
      <van-cell
        v-for="(g, i) in groups"
        :key="g.id"
        :style="{ '--i': i }"
        :title="g.name"
        :label="g.last_content"
        is-link
        center
        @click="router.push(`/message/${g.id}`)"
      >
        <template #icon>
          <img :src="g.avatar" :alt="g.name" class="avatar" loading="lazy" />
        </template>
        <template #value>
          <span class="time">{{ shortTime(g.last_time) }}</span>
        </template>
      </van-cell>
    </van-cell-group>
  </div>
</template>

<style scoped>
.message-page {
  padding-bottom: 12px;
}
.skeleton-list {
  margin: 12px;
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 12px;
}
.group-list {
  margin-top: 12px;
}
.avatar {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  object-fit: cover;
  margin-right: 10px;
  background: var(--fill-2);
}
.time {
  font-size: 12px;
  color: var(--text-5);
}
</style>
