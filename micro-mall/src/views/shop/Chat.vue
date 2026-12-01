<script setup>
import { onBeforeUnmount, onMounted, ref, nextTick } from 'vue'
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

// 快捷提问：点一下即发送
const quickReplies = ['什么时候发货？', '支持退换货吗？', '有优惠券吗？', '可以开发票吗？']

// 客服回复打字机效果：逐字显示，新消息到来时先补全上一条
let typingTimer = null
let typingMsg = null
let typingFull = ''
const finishTyping = () => {
  if (typingTimer) clearInterval(typingTimer)
  typingTimer = null
  if (typingMsg) typingMsg.content = typingFull
  typingMsg = null
}
const typeReply = reply => {
  finishTyping()
  typingFull = reply.content
  records.value.push({ ...reply, content: '' })
  // 取响应式代理再逐字更新，直接改原始对象不会触发渲染
  typingMsg = records.value[records.value.length - 1]
  let i = 0
  typingTimer = setInterval(() => {
    i += 1
    typingMsg.content = typingFull.slice(0, i)
    scrollBottom()
    if (i >= typingFull.length) finishTyping()
  }, 35)
}
onBeforeUnmount(finishTyping)

const sendText = async content => {
  if (!content || sending.value) return
  sending.value = true
  try {
    const data = await sendMessage(route.params.id, content)
    records.value.push(data.userMsg)
    scrollBottom()
    typeReply(data.replyMsg)
    msg.refresh()
  } catch (e) {
    showToast(e.message)
  } finally {
    sending.value = false
  }
}

const onSend = async () => {
  const content = text.value.trim()
  if (!content) return
  await sendText(content)
  text.value = ''
}
</script>

<template>
  <div class="chat-page">
    <van-nav-bar :title="group?.name || '客服聊天'" left-arrow fixed placeholder @click-left="router.back()" />

    <div ref="listRef" class="chat-list">
      <van-loading v-if="loading" class="loading" />
      <template v-else>
        <div v-for="r in records" :key="r.id" class="msg" :class="r.sender">
          <img v-if="r.sender === 'service'" :src="group?.avatar" class="msg-avatar" loading="lazy" />
          <div class="msg-body">
            <div class="bubble">{{ r.content }}</div>
            <div class="msg-time">{{ formatTime(r.created_at) }}</div>
          </div>
        </div>
      </template>
    </div>

    <div class="quick-replies">
      <span v-for="q in quickReplies" :key="q" class="chip" @click="sendText(q)">{{ q }}</span>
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
  background: var(--fill-3);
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
  border-radius: var(--radius-sm);
  object-fit: cover;
  flex-shrink: 0;
  background: var(--fill-2);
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
  background: var(--surface);
}
.msg.user .bubble {
  background: var(--chat-user-bubble);
}
.msg-time {
  font-size: 11px;
  color: var(--text-5);
  margin-top: 4px;
}
.msg.user .msg-time {
  text-align: right;
}
.quick-replies {
  display: flex;
  gap: 8px;
  padding: 8px 12px 0;
  overflow-x: auto;
  background: var(--fill-1);
  scrollbar-width: none;
}
.quick-replies::-webkit-scrollbar {
  display: none;
}
.chip {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-2);
  background: var(--surface);
  border: 1px solid var(--border-2);
  border-radius: 999px;
  padding: 5px 12px;
  cursor: pointer;
  transition: transform var(--duration-fast) var(--ease-out);
}
.chip:active {
  transform: scale(0.95);
  color: var(--brand);
  border-color: var(--brand);
}
.chat-input {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
  background: var(--fill-1);
  border-top: 1px solid var(--border-2);
}
.input {
  flex: 1;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 6px 10px;
}
</style>
