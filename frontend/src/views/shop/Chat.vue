<script setup>
import { computed, onBeforeUnmount, onMounted, ref, nextTick, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getChat, sendMessage } from '@/api/shop'
import { useMessageStore } from '@/stores/message'
import { useKeyboardInset } from '@/composables/useKeyboardInset'
import { formatTime } from '@/utils/format'
import EditorialIcon from '@/components/EditorialIcon.vue'

const route = useRoute()
const router = useRouter()
const msg = useMessageStore()

const group = ref(null)
const records = ref([])
const text = ref('')
const sending = ref(false)
const loading = ref(true)
const listRef = ref(null)
const keyboardInset = useKeyboardInset()

// 从 ProductDetail 携带的商品上下文
const ctx = computed(() => ({
  productId: route.query.productId,
  productName: route.query.productName || '',
  productImage: route.query.productImage || ''
}))
const hasProductCtx = computed(() => !!ctx.value.productId)

// 根据上下文动态生成快捷提问
const quickReplies = computed(() => {
  const base = ['什么时候发货？', '支持退换货吗？', '可以开发票吗？', '有优惠券吗？']
  if (hasProductCtx.value) {
    const name = ctx.value.productName
    if (name) return [`「${name?.slice(0, 14)}${name.length > 14 ? '…' : ''}」有货吗？`, ...base, '这个商品怎么卖？']
    return ['这个商品有货吗？', ...base]
  }
  return base
})

const scrollBottom = () => nextTick(() => {
  const el = listRef.value
  if (el) el.scrollTop = el.scrollHeight
})

// 键盘弹起后可视高度变矮，保持最新一条消息贴着输入区
watch(keyboardInset, () => scrollBottom())

let pollTimer = null
const loadChat = async (silent = false) => {
  if (!silent) loading.value = true
  const previousCount = records.value.length
  try {
    const data = await getChat(route.params.id)
    group.value = data.group
    records.value = data.records || []
    // 打开/刷新会话后同步全局未读角标；具体会话已在服务端标记已读
    msg.refresh()
    if (!silent || records.value.length > previousCount) scrollBottom()
  } catch (e) {
    if (!silent) showToast(e.message)
  } finally {
    if (!silent) loading.value = false
  }
}

onMounted(() => {
  loadChat()
  // 客服从后台回复没有推送通道，停留在聊天页时轮询拉取新消息
  pollTimer = window.setInterval(() => {
    // 页面在后台时不轮询，避免把用户没看到的客服回复直接标记已读
    if (document.visibilityState !== 'hidden' && !typingTimer && !sending.value) loadChat(true)
  }, 5000)
})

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
onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
  finishTyping()
})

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
  <div class="chat-page" :style="{ '--chat-kb': `${keyboardInset}px` }">
    <div class="chat-bar">
      <button type="button" class="chat-bar__back" aria-label="返回" @click="router.back()">
        <EditorialIcon name="arrow-left" :size="18" />
      </button>
      <div class="chat-bar__info">
        <span class="chat-bar__name">{{ group?.name || '客服' }}</span>
        <span class="chat-bar__status">在线 · 通常几分钟内回复</span>
      </div>
      <span class="chat-bar__mark">JINGWU</span>
    </div>

    <!-- 关联商品上下文卡片（从商品详情跳转过来时显示） -->
    <div v-if="hasProductCtx" class="ctx-card" @click="router.push(`/product/${ctx.productId}`)">
      <img v-if="ctx.productImage" :src="ctx.productImage" class="ctx-img" loading="lazy" />
      <div class="ctx-info">
        <div class="ctx-label">正在咨询商品</div>
        <div class="ctx-name">{{ ctx.productName || '未知商品' }}</div>
      </div>
      <van-icon name="arrow" class="ctx-arrow" />
    </div>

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

    <div class="chat-input" data-keyboard-region>
      <van-field
        v-model="text"
        placeholder="请输入消息…"
        maxlength="500"
        class="input"
        @keyup.enter="onSend"
      />
      <van-button class="send-btn" type="primary" size="small" :loading="sending" @click="onSend">发送</van-button>
    </div>
  </div>
</template>

<style scoped>
.chat-page {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--header-h) - 1px - var(--chat-kb, 0px));
  height: calc(100svh - var(--header-h) - 1px - var(--chat-kb, 0px));
  min-height: 0;
  overflow: hidden;
  background: var(--bg);
}
.chat-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px var(--gutter);
  border-bottom: 1px solid var(--border-1);
  background: var(--bg);
  flex-shrink: 0;
}
.chat-bar__back {
  display: inline-flex;
  align-items: center;
  border: 0;
  background: transparent;
  padding: 4px 0;
  color: var(--text-2);
  cursor: pointer;
}
.chat-bar__info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.chat-bar__name { font-size: 13px; color: var(--text-1); letter-spacing: 0.03em; }
.chat-bar__status { font-size: 9px; letter-spacing: 0.08em; color: var(--text-4); }
.chat-bar__mark { font-family: var(--font-mono); font-size: 9px; letter-spacing: 0.18em; color: var(--text-5); }
.ctx-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px var(--gutter);
  margin: 0;
  background: var(--bg);
  border-bottom: 1px solid var(--border-1);
  border-radius: 0;
  cursor: pointer;
}
.ctx-card:active { transform: scale(0.98); box-shadow: var(--shadow-md); }
.ctx-img {
  width: 48px; height: 48px; border-radius: 8px; object-fit: cover; flex-shrink: 0;
  background: var(--fill-2);
}
.ctx-info { flex: 1; min-width: 0; }
.ctx-label {
  font-size: 9px; letter-spacing: 0.1em; margin-bottom: 4px;
  display: inline-block; padding: 1px 5px;
  background: var(--brand-deep); color: var(--bg); border-radius: 0;
}
.ctx-name {
  font-size: 13px; color: var(--text-1);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.ctx-arrow { color: var(--text-5); font-size: 14px; flex-shrink: 0; }
.chat-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 0;
}
.loading {
  margin: 40px auto;
}
.msg {
  display: flex;
  margin: 12px var(--gutter);
  gap: 10px;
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
  padding: 10px 13px;
  border-radius: 2px;
  font-size: 13px;
  line-height: 1.65;
  word-break: break-word;
}
.msg.service .bubble {
  background: var(--fill-2);
  color: var(--text-1);
}
.msg.user .bubble {
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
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
  padding: 10px var(--gutter);
  overflow-x: auto;
  background: var(--bg);
  scrollbar-width: none;
}
.quick-replies::-webkit-scrollbar {
  display: none;
}
.chip {
  flex-shrink: 0;
  font-size: 10px;
  color: var(--text-2);
  background: transparent;
  border: 1px solid var(--border-2);
  border-radius: 0;
  padding: 5px 8px;
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-out), color var(--duration-fast) var(--ease-out);
}
.chip:active {
  transform: scale(0.95);
  color: var(--brand);
  border-color: var(--brand);
}
.send-btn {
  flex: none;
  border-radius: 0 !important;
  height: 38px;
  padding: 0 18px;
}
.chat-input {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px var(--gutter) max(8px, env(safe-area-inset-bottom, 0px));
  background: var(--bg);
  border-top: 1px solid var(--border-1);
  transition: padding-bottom var(--duration-fast) var(--ease-out);
}
/* 键盘弹起时安全区已被键盘占据，去掉额外留白，输入条贴近键盘 */
.chat-input:focus-within {
  padding-bottom: 8px;
}
.input {
  flex: 1;
  background: transparent;
  border-bottom: 1px solid var(--border-2);
  border-radius: 0;
  padding: 4px 0;
}
.chat-input :deep(.van-button) {
  border-radius: 0;
  background: var(--action-solid-bg);
  border-color: var(--action-solid-bg);
  color: var(--action-solid-fg);
  font-size: 11px;
  letter-spacing: 0.1em;
}
</style>
