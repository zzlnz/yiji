<script setup>
// 全局悬浮客服浮球 + 半屏抽屉聊天
// 使用：在 ShopLayout 中 <FloatingWidget /> 即可
// 功能：任何页面右下角都能点开与旗舰店客服对话，无需跳转
import { computed, onBeforeUnmount, onMounted, ref, nextTick, watch } from 'vue'
import { showToast } from 'vant'
import { getChat, sendMessage } from '@/api/shop'
import { useUserStore } from '@/stores/user'
import { useMessageStore } from '@/stores/message'
import { formatTime } from '@/utils/format'

const user = useUserStore()
const msg = useMessageStore()

const PROPERTY_GROUP_ID = 1 // 默认旗舰店
const visible = ref(false)   // 抽屉是否展开
const loading = ref(false)   // 加载中
const sending = ref(false)   // 发送中
const group = ref(null)
const records = ref([])
const text = ref('')
const listRef = ref(null)
const expanded = ref(false)  // 浮球是否被展开（点击动画）

// 未读红点 = 客服未读数（从 message store 汇总减去已打开会话的）
const unread = computed(() => msg.unread || 0)

const scrollBottom = () => nextTick(() => {
  if (listRef.value) listRef.value.scrollTop = listRef.value.scrollHeight
})

// 快捷提问
const quickReplies = ['什么时候发货？', '支持退换货吗？', '可以开发票吗？', '有优惠券吗？']

// 打字机效果（复用 Chat.vue 逻辑）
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
  expanded.value = true
  visible.value = true
  loading.value = true
  try {
    const data = await getChat(PROPERTY_GROUP_ID)
    group.value = data.group
    records.value = data.records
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
  setTimeout(() => { expanded.value = false }, 300)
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

// 监听抽屉打开后立即滚底
watch(visible, v => { if (v) scrollBottom() })
</script>

<template>
  <!-- 悬浮按钮 -->
  <div
    v-if="user.isLogin"
    class="fw-fab"
    :class="{ expanded }"
    @click="visible ? closeWidget() : openWidget()"
  >
    <van-icon :name="visible ? 'cross' : 'chat-o'" class="fw-icon" />
    <span v-if="unread > 0 && !visible" class="fw-badge">{{ unread > 99 ? '99+' : unread }}</span>
  </div>

  <!-- 遮罩 -->
  <van-popup
    v-model:show="visible"
    position="bottom"
    round
    safe-area-inset-bottom
    class="fw-popup"
    :style="{ height: '75vh', borderRadius: '16px 16px 0 0' }"
  >
    <div class="fw-chat">
      <!-- 头部 -->
      <div class="fw-head">
        <div class="fw-head-left">
          <img v-if="group?.avatar" :src="group.avatar" class="fw-avatar" loading="lazy" />
          <div class="fw-head-info">
            <div class="fw-title">{{ group?.name || '在线客服' }}</div>
            <div class="fw-sub"><span class="dot" />在线 · 平均 1 分钟内回复</div>
          </div>
        </div>
        <van-icon name="cross" class="fw-close" @click="closeWidget" />
      </div>

      <!-- 聊天列表 -->
      <div ref="listRef" class="fw-list">
        <van-loading v-if="loading" class="fw-loading" />
        <template v-else>
          <div v-for="r in records" :key="r.id" class="fw-msg" :class="r.sender">
            <img v-if="r.sender === 'service'" :src="group?.avatar" class="fw-msg-avatar" loading="lazy" />
            <div class="fw-msg-body">
              <div class="fw-bubble">{{ r.content }}</div>
              <div class="fw-time">{{ formatTime(r.created_at) }}</div>
            </div>
          </div>
        </template>
      </div>

      <!-- 快捷提问 -->
      <div class="fw-quick">
        <span v-for="q in quickReplies" :key="q" class="fw-chip" @click="sendText(q)">{{ q }}</span>
      </div>

      <!-- 输入栏 -->
      <div class="fw-input">
        <van-field
          v-model="text"
          placeholder="请输入消息…"
          maxlength="500"
          class="fw-field"
          @keyup.enter="onSend"
        />
        <van-button type="danger" round size="small" :loading="sending" @click="onSend">发送</van-button>
      </div>
    </div>
  </van-popup>
</template>

<style scoped>
.fw-fab {
  position: fixed;
  right: 16px;
  bottom: calc(70px + env(safe-area-inset-bottom));
  z-index: 999;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--brand) 75%, #ff6b9d));
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease;
  animation: fw-pulse 2.8s ease-in-out infinite;
}
.fw-fab:active { transform: scale(0.92); }
.fw-fab.expanded { transform: rotate(180deg); animation: none; box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
.fw-icon { color: #fff; font-size: 22px; }
.fw-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 18px;
  height: 18px;
  border-radius: 9px;
  background: var(--brand);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
  padding: 0 4px;
  box-shadow: 0 0 0 2px #fff;
}
@keyframes fw-pulse {
  0%, 100% { box-shadow: 0 6px 20px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.12); }
  50% { box-shadow: 0 6px 20px rgba(255, 107, 157, 0.45), 0 2px 6px rgba(0, 0, 0, 0.12); }
}

/* 抽屉内容 */
.fw-chat { display: flex; flex-direction: column; height: 100%; background: var(--fill-3); }
.fw-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 16px; background: var(--surface); border-bottom: 1px solid var(--border-2);
}
.fw-head-left { display: flex; align-items: center; gap: 10px; }
.fw-avatar { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; background: var(--fill-2); }
.fw-head-info { display: flex; flex-direction: column; }
.fw-title { font-weight: 600; font-size: 15px; color: var(--text-1); }
.fw-sub { font-size: 11px; color: var(--text-4); display: flex; align-items: center; gap: 4px; }
.fw-sub .dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: #07c160; box-shadow: 0 0 0 2px rgba(7, 193, 96, 0.2);
}
.fw-close { font-size: 20px; color: var(--text-3); padding: 4px; }

.fw-list { flex: 1; overflow-y: auto; padding: 10px 0; }
.fw-loading { margin: 40px auto; }
.fw-msg { display: flex; margin: 8px 12px; gap: 8px; }
.fw-msg.user { justify-content: flex-end; }
.fw-msg-avatar { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; flex-shrink: 0; background: var(--fill-2); }
.fw-msg-body { max-width: 72%; display: flex; flex-direction: column; }
.fw-msg.user .fw-msg-body { align-items: flex-end; }
.fw-bubble {
  padding: 8px 12px; border-radius: 12px; font-size: 13px; line-height: 1.5; word-break: break-word;
  box-shadow: 0 1px 2px rgba(0,0,0,0.04);
}
.fw-msg.service .fw-bubble { background: var(--surface); border-top-left-radius: 4px; }
.fw-msg.user .fw-bubble { background: var(--chat-user-bubble); border-top-right-radius: 4px; color: inherit; }
.fw-time { font-size: 10px; color: var(--text-5); margin-top: 3px; }

.fw-quick {
  display: flex; gap: 6px; padding: 6px 10px;
  overflow-x: auto; background: var(--fill-1); scrollbar-width: none;
  border-top: 1px solid var(--border-2);
}
.fw-quick::-webkit-scrollbar { display: none; }
.fw-chip {
  flex-shrink: 0; font-size: 12px; color: var(--text-2);
  background: var(--surface); border: 1px solid var(--border-2);
  border-radius: 999px; padding: 4px 10px; cursor: pointer;
  transition: transform 0.15s ease;
}
.fw-chip:active { transform: scale(0.94); color: var(--brand); border-color: var(--brand); }

.fw-input {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 12px 10px; background: var(--fill-1);
  border-top: 1px solid var(--border-2);
}
.fw-field {
  flex: 1; background: var(--surface); border-radius: var(--radius-md); padding: 4px 10px;
}
</style>
