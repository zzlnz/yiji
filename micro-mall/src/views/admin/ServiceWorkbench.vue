<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getChatSessions, getChatMessages, sendChatReply, markChatRead,
  getQuickReplies, addQuickReply, deleteQuickReply
} from '@/api/admin'

const sessions = ref([])
const activeId = ref(null)
const messages = ref([])
const text = ref('')
const listRef = ref(null)
const quickReplies = ref([])
const qrDialog = ref(false)
const newQr = ref('')

const activeSession = computed(() => sessions.value.find(s => s.user_id === activeId.value))

const loadSessions = async () => {
  try { sessions.value = await getChatSessions() } catch { /* 忽略 */ }
}
const loadQuickReplies = async () => {
  try { quickReplies.value = await getQuickReplies() } catch { /* 忽略 */ }
}
const scrollBottom = () => nextTick(() => {
  const el = listRef.value
  if (el) el.scrollTop = el.scrollHeight
})

const selectSession = async s => {
  activeId.value = s.user_id
  try {
    messages.value = await getChatMessages(s.user_id)
    s.unread = 0
    scrollBottom()
  } catch (e) { ElMessage.error(e.message) }
}

const send = async () => {
  const c = text.value.trim()
  if (!c || !activeId.value) return
  try {
    const row = await sendChatReply(activeId.value, c)
    messages.value.push(row)
    text.value = ''
    scrollBottom()
    loadSessions()
  } catch (e) { ElMessage.error(e.message) }
}

const useQuick = q => { text.value = q.content }

const markRead = async () => {
  if (!activeId.value) return
  try {
    await markChatRead(activeId.value)
    const s = sessions.value.find(x => x.user_id === activeId.value)
    if (s) s.unread = 0
    ElMessage.success('已标记为已处理')
  } catch (e) { ElMessage.error(e.message) }
}

// 快捷回复管理
const addQr = async () => {
  const c = newQr.value.trim()
  if (!c) return ElMessage.warning('请输入内容')
  try { await addQuickReply({ content: c }); newQr.value = ''; loadQuickReplies(); ElMessage.success('已添加') } catch (e) { ElMessage.error(e.message) }
}
const delQr = async q => {
  try {
    await ElMessageBox.confirm('确定删除该快捷回复？', '提示', { type: 'warning' })
    await deleteQuickReply(q.id); loadQuickReplies()
  } catch { /* 取消 */ }
}

let pollTimer = null
onMounted(() => {
  loadSessions()
  loadQuickReplies()
  pollTimer = setInterval(async () => {
    await loadSessions()
    if (activeId.value) {
      try {
        const msgs = await getChatMessages(activeId.value)
        if (msgs.length > messages.value.length) { messages.value = msgs; scrollBottom() }
      } catch { /* 忽略 */ }
    }
  }, 15000)
})
onUnmounted(() => { if (pollTimer) clearInterval(pollTimer) })
</script>

<template>
  <div class="service">
    <div class="sessions">
      <div class="panel-head">会话列表</div>
      <div class="session-list">
        <div
          v-for="s in sessions" :key="s.user_id" class="session"
          :class="{ on: activeId === s.user_id }" @click="selectSession(s)"
        >
          <el-avatar :size="36" :src="s.avatar || undefined">{{ (s.nickname || '用')[0] }}</el-avatar>
          <div class="s-info">
            <div class="s-name">
              {{ s.nickname || '用户' + s.user_id }}
              <span v-if="s.unread" class="badge">{{ s.unread > 99 ? '99+' : s.unread }}</span>
            </div>
            <div class="s-last">{{ s.last_content || '（暂无消息）' }}</div>
          </div>
        </div>
        <el-empty v-if="!sessions.length" description="暂无会话" :image-size="60" />
      </div>
    </div>

    <div class="chat">
      <div class="chat-head">
        <span class="chat-title">
          <template v-if="activeId">{{ activeSession?.nickname || '用户' + activeId }} 的会话</template>
          <template v-else>请选择左侧会话开始接待</template>
        </span>
        <div class="chat-actions">
          <el-button v-if="activeId" size="small" @click="markRead">标记已处理</el-button>
          <el-button size="small" @click="qrDialog = true">快捷回复管理</el-button>
        </div>
      </div>

      <div ref="listRef" class="chat-list">
        <div v-for="m in messages" :key="m.id" class="msg" :class="m.sender">
          <el-avatar v-if="m.sender !== 'user'" :size="32" class="svc-avatar">客</el-avatar>
          <div class="bubble">{{ m.content }}</div>
          <el-avatar v-if="m.sender === 'user'" :size="32" class="user-avatar">用</el-avatar>
        </div>
        <div v-if="!messages.length && activeId" class="empty-tip">暂无消息记录</div>
      </div>

      <div class="quick-row">
        <span class="qr-label">快捷回复</span>
        <span v-for="q in quickReplies" :key="q.id" class="chip" :title="q.content" @click="useQuick(q)">{{ q.content }}</span>
      </div>

      <div class="chat-input">
        <el-input
          v-model="text" type="textarea" :rows="2"
          placeholder="输入回复内容，Ctrl + Enter 发送" maxlength="500"
          @keydown.ctrl.enter.prevent="send"
        />
        <el-button type="primary" :disabled="!activeId" @click="send">发送</el-button>
      </div>
    </div>

    <el-dialog v-model="qrDialog" title="快捷回复管理" width="480px">
      <div class="qr-add">
        <el-input v-model="newQr" placeholder="输入新快捷回复内容" @keyup.enter="addQr" />
        <el-button type="primary" @click="addQr">添加</el-button>
      </div>
      <div class="qr-list">
        <div v-for="q in quickReplies" :key="q.id" class="qr-item">
          <span class="qr-content">{{ q.content }}</span>
          <el-button size="small" type="danger" link @click="delQr(q)">删除</el-button>
        </div>
        <div v-if="!quickReplies.length" class="muted">暂无快捷回复</div>
      </div>
    </el-dialog>
  </div>
</template>

<style scoped>
.service { display: flex; gap: 12px; height: calc(100vh - 120px); min-height: 480px; }
.sessions { width: 300px; flex-shrink: 0; background: #fff; border-radius: 8px; display: flex; flex-direction: column; border: 1px solid #ebeef5; }
.panel-head { padding: 12px 14px; font-weight: 600; border-bottom: 1px solid #ebeef5; }
.session-list { flex: 1; overflow-y: auto; }
.session { display: flex; gap: 10px; padding: 10px 12px; cursor: pointer; border-bottom: 1px solid #f5f5f5; }
.session:hover { background: #fafafa; }
.session.on { background: #ecf5ff; }
.s-info { flex: 1; min-width: 0; }
.s-name { font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 6px; }
.badge { background: #ff4d4f; color: #fff; font-size: 10px; padding: 0 6px; border-radius: 9px; line-height: 16px; }
.s-last { font-size: 11px; color: #999; margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.chat { flex: 1; background: #fff; border-radius: 8px; display: flex; flex-direction: column; border: 1px solid #ebeef5; min-width: 0; }
.chat-head { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-bottom: 1px solid #ebeef5; }
.chat-title { font-weight: 600; font-size: 14px; }
.chat-actions { display: flex; gap: 8px; }
.chat-list { flex: 1; overflow-y: auto; padding: 16px; background: #f7f8fa; }
.msg { display: flex; gap: 8px; margin-bottom: 14px; align-items: flex-start; }
.msg.user { justify-content: flex-end; }
.bubble { max-width: 62%; padding: 8px 12px; border-radius: 10px; font-size: 13px; line-height: 1.5; word-break: break-word; background: #fff; border: 1px solid #ebeef5; }
.msg.user .bubble { background: #ff4d4f; color: #fff; border-color: #ff4d4f; }
.empty-tip { text-align: center; color: #bbb; padding: 40px 0; font-size: 13px; }
.quick-row { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 14px; border-top: 1px solid #ebeef5; align-items: center; }
.qr-label { font-size: 12px; color: #999; }
.chip { font-size: 11px; background: #f5f7fa; border: 1px solid #e4e7ed; border-radius: 999px; padding: 3px 10px; cursor: pointer; max-width: 220px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.chip:hover { color: #ff4d4f; border-color: #ff4d4f; }
.chat-input { display: flex; gap: 10px; padding: 10px 14px; border-top: 1px solid #ebeef5; align-items: flex-end; }
.chat-input .el-textarea { flex: 1; }
.qr-add { display: flex; gap: 8px; margin-bottom: 12px; }
.qr-item { display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; border-bottom: 1px solid #f5f5f5; }
.qr-content { font-size: 13px; flex: 1; margin-right: 10px; word-break: break-all; }
.muted { color: #999; font-size: 12px; text-align: center; padding: 16px 0; }
.svc-avatar { background: #1890ff; color: #fff; }
.user-avatar { background: #ff4d4f; color: #fff; }
</style>
