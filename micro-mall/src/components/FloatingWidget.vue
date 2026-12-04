<script setup>
// 全局客服：右下角细线方钮 + 半屏抽屉（A 静页版）
import { computed, onBeforeUnmount, ref, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import { showToast } from 'vant'
import { getChat, sendMessage } from '@/api/shop'
import { useUserStore } from '@/stores/user'
import { useMessageStore } from '@/stores/message'
import { useKeyboardInset } from '@/composables/useKeyboardInset'
import { formatTime } from '@/utils/format'
import EditorialIcon from './EditorialIcon.vue'

const route = useRoute()
const user = useUserStore()
const msg = useMessageStore()

const PROPERTY_GROUP_ID = 1
const visible = ref(false)
const loading = ref(false)
const sending = ref(false)
const group = ref(null)
const records = ref([])
const text = ref('')
const listRef = ref(null)
const keyboardInset = useKeyboardInset()

const unread = computed(() => msg.unread || 0)
// 仅在逛商品的主路径显示，避免在账户/内容/交易页压住正文
const shown = computed(() => ['/', '/category', '/search'].includes(route.path))

const scrollBottom = () => nextTick(() => {
  if (listRef.value) listRef.value.scrollTop = listRef.value.scrollHeight
})

const quickReplies = ['什么时候发货？', '支持退换货吗？', '可以开发票吗？', '有优惠券吗？']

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

const openWidget = async () => {
  if (!user.isLogin) {
    showToast('请先登录后再联系客服')
    return
  }
  visible.value = true
  loading.value = true
  try {
    const data = await getChat(PROPERTY_GROUP_ID)
    group.value = data.group
    records.value = data.records
    msg.refresh()
    scrollBottom()
  } catch (e) {
    showToast(e.message || '加载会话失败')
  } finally {
    loading.value = false
  }
}

const closeWidget = () => {
  finishTyping()
  visible.value = false
}

const sendText = async content => {
  if (!content || sending.value) return
  sending.value = true
  try {
    const data = await sendMessage(PROPERTY_GROUP_ID, content)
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
  const c = text.value.trim()
  if (!c) return
  await sendText(c)
  text.value = ''
}

watch(visible, v => { if (v) scrollBottom() })
// 键盘弹起后抽屉随可视高度收缩，保持最新消息仍贴近输入区
watch(keyboardInset, () => scrollBottom())
</script>

<template>
  <div
    v-if="user.isLogin && shown"
    class="fw-fab"
    role="button"
    tabindex="0"
    aria-label="联系客服"
    @click="openWidget"
    @keydown.enter="openWidget"
  >
    <EditorialIcon name="chat" :size="18" />
    <span class="fw-fab__label">客服</span>
    <span v-if="unread > 0" class="fw-badge">{{ unread > 99 ? '99+' : unread }}</span>
  </div>

  <van-popup
    v-model:show="visible"
    position="bottom"
    class="fw-popup"
    :style="{ '--fw-kb': `${keyboardInset}px`, bottom: `${keyboardInset}px` }"
  >
    <div class="fw-chat">
      <div class="fw-head">
        <div class="fw-head-left">
          <img v-if="group?.avatar" :src="group.avatar" class="fw-avatar" loading="lazy" />
          <div class="fw-head-info">
            <div class="fw-title">{{ group?.name || '在线客服' }}</div>
            <div class="fw-sub"><span class="dot" />在线 · 平均 1 分钟内回复</div>
          </div>
        </div>
        <button class="fw-close" type="button" aria-label="关闭" @click="closeWidget">
          <EditorialIcon name="close" :size="18" />
        </button>
      </div>

      <div ref="listRef" class="fw-list">
        <van-loading v-if="loading" class="fw-loading" />
        <template v-else>
          <div v-for="r in records" :key="r.id" class="fw-msg" :class="r.sender">
            <img v-if="r.sender === 'service' && group?.avatar" :src="group.avatar" class="fw-msg-avatar" loading="lazy" />
            <div class="fw-msg-body">
              <div class="fw-bubble">{{ r.content }}</div>
              <div class="fw-time">{{ formatTime(r.created_at) }}</div>
            </div>
          </div>
        </template>
      </div>

      <div class="fw-quick">
        <button v-for="q in quickReplies" :key="q" type="button" class="fw-chip" @click="sendText(q)">{{ q }}</button>
      </div>

      <div class="fw-input" data-keyboard-region>
        <van-field
          v-model="text"
          placeholder="请输入消息…"
          maxlength="500"
          class="fw-field"
          @keyup.enter="onSend"
        />
        <van-button type="danger" size="small" :loading="sending" @click="onSend">发送</van-button>
      </div>
    </div>
  </van-popup>
</template>

<style scoped>
.fw-fab {
  position: fixed;
  right: 16px;
  bottom: calc(78px + env(safe-area-inset-bottom));
  z-index: 60;
  width: 46px;
  height: 46px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  border: 1px solid var(--border-2);
  border-radius: 2px;
  background: var(--surface-glass);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  color: var(--text-1);
  cursor: pointer;
  transition: color var(--duration-base) ease, border-color var(--duration-base) ease;
}
.fw-fab:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.fw-fab__label {
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.08em;
  line-height: 1;
}
.fw-badge {
  position: absolute;
  top: -5px;
  right: -5px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 0;
  background: var(--brand);
  color: var(--on-brand);
  font-family: var(--font-mono);
  font-size: 9px;
  line-height: 14px;
  text-align: center;
}

.fw-popup {
  border-radius: 0 !important;
  background: var(--fill-1);
  height: 78vh;
  height: 78svh;
}
.fw-chat {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--fill-1);
}
.fw-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px var(--gutter);
  border-bottom: 1px solid var(--border-1);
  background: var(--fill-1);
}
.fw-head-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.fw-avatar {
  width: 36px;
  height: 36px;
  object-fit: cover;
  background: var(--fill-2);
}
.fw-title {
  font-family: var(--font-serif);
  font-weight: 400;
  font-size: 15px;
  color: var(--text-1);
}
.fw-sub {
  margin-top: 2px;
  font-size: 9px;
  letter-spacing: 0.04em;
  color: var(--text-4);
  display: flex;
  align-items: center;
  gap: 5px;
}
.fw-sub .dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--accent);
}
.fw-close {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  padding: 0;
  background: none;
  border: 0;
  color: var(--text-3);
  cursor: pointer;
}
.fw-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px var(--gutter);
}
.fw-loading {
  margin: 40px auto;
}
.fw-msg {
  display: flex;
  margin: 10px 0;
  gap: 8px;
}
.fw-msg.user {
  justify-content: flex-end;
}
.fw-msg-avatar {
  width: 28px;
  height: 28px;
  object-fit: cover;
  flex-shrink: 0;
  background: var(--fill-2);
}
.fw-msg-body {
  max-width: 74%;
  display: flex;
  flex-direction: column;
}
.fw-msg.user .fw-msg-body {
  align-items: flex-end;
}
.fw-bubble {
  padding: 9px 12px;
  border-radius: 2px;
  font-size: 13px;
  line-height: 1.6;
  word-break: break-word;
}
.fw-msg.service .fw-bubble {
  background: var(--surface);
  border: 1px solid var(--border-1);
}
.fw-msg.user .fw-bubble {
  background: var(--accent-soft);
  color: var(--text-1);
  border: 1px solid var(--border-1);
}
.fw-time {
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--text-5);
  margin-top: 3px;
}
.fw-quick {
  display: flex;
  gap: 14px;
  padding: 8px var(--gutter);
  overflow-x: auto;
  scrollbar-width: none;
  border-top: 1px solid var(--border-1);
}
.fw-quick::-webkit-scrollbar {
  display: none;
}
.fw-chip {
  flex-shrink: 0;
  padding: 0 0 3px;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--border-2);
  font-size: 10px;
  letter-spacing: 0.04em;
  color: var(--text-3);
  cursor: pointer;
}
.fw-chip:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.fw-input {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px var(--gutter) max(8px, env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--border-1);
  background: var(--fill-1);
  transition: padding-bottom var(--duration-fast) var(--ease-out);
}
/* 键盘弹起时不再叠加安全区留白，让输入条贴近键盘 */
.fw-input:focus-within {
  padding-bottom: 8px;
}
.fw-field {
  flex: 1;
  padding: 4px 0;
}
@media (min-width: 1024px) {
  .fw-fab { bottom: 28px; }
}
</style>
