<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMessageGroups } from '@/api/shop'
import { useMessageStore } from '@/stores/message'

const router = useRouter()
const msg = useMessageStore()
const groups = ref([])
const loading = ref(true)

const shortTime = t => (t ? String(t).slice(5, 10) : '')

onMounted(async () => {
  try {
    groups.value = await getMessageGroups()
    msg.markRead()
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="message-page">
    <van-nav-bar title="消息" fixed placeholder />
    <van-loading v-if="loading" class="loading" />
    <van-empty v-else-if="!groups.length" description="暂无消息" />
    <van-cell-group v-else inset class="group-list">
      <van-cell
        v-for="g in groups"
        :key="g.id"
        :title="g.name"
        :label="g.last_content"
        is-link
        center
        @click="router.push(`/message/${g.id}`)"
      >
        <template #icon>
          <img :src="g.avatar" :alt="g.name" class="avatar" />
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
.loading {
  margin: 60px auto;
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
  background: #f2f3f5;
}
.time {
  font-size: 12px;
  color: #c8c9cc;
}
</style>
