<script setup>
import { onMounted, ref, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getChat, sendMessage } from '@/api/shop'
import { useMessageStore } from '@/stores/message'
import { formatTime } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const msg = useMessageStore()

const group = ref(null)
const records = ref([])
const text = ref('')
const sending = ref(false)
const loading = ref(true)
const listRef = ref(null)

const scrollBottom = () => nextTick(() => {
  const el = listRef.value
  if (el) el.scrollTop = el.scrollHeight
})

onMounted(async () => {
  try {
    const data = await getChat(route.params.id)
    group.value = data.group
    records.value = data.records
    scrollBottom()
  } catch (e) {
    showToast(e.message)
  } finally {
    loading.value = false
  }
})

const onSend = async () => {
  const content = text.value.trim()
  if (!content || sending.value) return
  sending.value = true
  try {
    const data = await sendMessage(route.params.id, content)
    records.value.push(data.userMsg, data.replyMsg)
    text.value = ''
    scrollBottom()
    msg.refresh()
  } catch (e) {
    showToast(e.message)
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="chat-page">
    <van-nav-bar :title="group?.name || '客服聊天'" left-arrow fixed placeholder @click-left="router.back()" />

    <div ref="listRef" class="chat-list">
      <van-loading v-if="loading" class="loading" />
      <template v-else>
        <div v-for="r in records" :key="r.id" class="msg" :class="r.sender">
          <img v-if="r.sender === 'service'" :src="group?.avatar" class="msg-avatar" />
          <div class="msg-body">
            <div class="bubble">{{ r.content }}</div>
            <div class="msg-time">{{ formatTime(r.created_at) }}</div>
          </div>
        </div>
      </template>
    </div>

    <div class="chat-input">
      <van-field
        v-model="text"
        placeholder="请输入消息…"
        maxlength="500"
        class="input"
        @keyup.enter="onSend"
      />
      <van-button type="danger" round size="small" :loading="sending" @click="onSend">发送</van-button>
    </div>
  </div>
</template>

<style scoped>
.chat-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #ededed;
}
.chat-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px 0;
}
.loading {
  margin: 40px auto;
}
.msg {
  display: flex;
  margin: 10px 12px;
  gap: 8px;
}
.msg.user {
  justify-content: flex-end;
}
.msg-avatar {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
  background: #f2f3f5;
}
.msg-body {
  max-width: 72%;
}
.bubble {
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.5;
  word-break: break-word;
}
.msg.service .bubble {
  background: #fff;
}
.msg.user .bubble {
  background: #95ec69;
}
.msg-time {
  font-size: 11px;
  color: #b2b2b2;
  margin-top: 4px;
}
.msg.user .msg-time {
  text-align: right;
}
.chat-input {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #f7f7f7;
  border-top: 1px solid #e5e5e5;
}
.input {
  flex: 1;
  background: #fff;
  border-radius: 8px;
  padding: 6px 10px;
}
</style>
