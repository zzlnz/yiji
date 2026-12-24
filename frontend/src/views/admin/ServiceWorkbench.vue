<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getChatSessions, getChatMessages, sendChatReply, markChatRead,
  getQuickReplies, addQuickReply, updateQuickReply, deleteQuickReply
} from '@/api/admin'

const sessions = ref([])
const activeId = ref(null)
const messages = ref([])
const text = ref('')
const listRef = ref(null)
const quickReplies = ref([])
const loadingSessions = ref(false)
const loadingMessages = ref(false)
const refreshing = ref(false)
const sending = ref(false)
const unreadOnly = ref(false)

const activeSession = computed(() => sessions.value.find(s => s.user_id === activeId.value))
const filteredSessions = computed(() => unreadOnly.value ? sessions.value.filter(s => Number(s.unread) > 0) : sessions.value)
const totalUnread = computed(() => sessions.value.reduce((sum, s) => sum + (Number(s.unread) || 0), 0))
const activeMessages = computed(() => messages.value)

const pad = n => String(n).padStart(2, '0')
const parseTime = value => {
  if (!value) return null
  const d = new Date(String(value).replace(' ', 'T'))
  return Number.isNaN(d.getTime()) ? null : d
}
const clock = value => {
  const d = parseTime(value)
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '—'
}
const dayKey = value => {
  const d = parseTime(value)
  return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : ''
}
const dayLabel = value => {
  const d = parseTime(value)
  if (!d) return ''
  const now = new Date()
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const target = dayKey(value)
  if (target === today) return '今天'
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (target === `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`) return '昨天'
  return `${d.getMonth() + 1}月${d.getDate()}日`
}
const sessionTime = value => {
  const d = parseTime(value)
  if (!d) return ''
  const now = new Date()
  if (dayKey(value) === `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`) return clock(value)
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const messageGroups = computed(() => {
  const groups = []
  for (const m of activeMessages.value) {
    const key = dayKey(m.created_at) || 'unknown'
    let group = groups.find(g => g.key === key)
    if (!group) {
      group = { key, label: dayLabel(m.created_at) || '更早', items: [] }
      groups.push(group)
    }
    group.items.push(m)
  }
  return groups
})

const scrollBottom = () => nextTick(() => {
  const el = listRef.value
  if (el) el.scrollTop = el.scrollHeight
})
const nearBottom = () => {
  const el = listRef.value
  if (!el) return true
  return el.scrollHeight - el.scrollTop - el.clientHeight < 120
}

const loadSessions = async ({ silent = false } = {}) => {
  if (!silent) loadingSessions.value = true
  try { sessions.value = await getChatSessions() } catch { /* 轮询失败不打扰 */ } finally { if (!silent) loadingSessions.value = false }
}
const loadQuickReplies = async () => {
  try { quickReplies.value = await getQuickReplies() } catch { /* 忽略 */ }
}

const loadMessages = async ({ silent = false } = {}) => {
  const targetId = activeId.value
  if (!targetId) return
  if (!silent) loadingMessages.value = true
  const stick = nearBottom()
  try {
    const msgs = await getChatMessages(targetId)
    if (activeId.value !== targetId) return
    const changed = msgs.length !== messages.value.length || msgs[msgs.length - 1]?.id !== messages.value[messages.value.length - 1]?.id
    messages.value = msgs
    const s = sessions.value.find(x => x.user_id === targetId)
    if (s) s.unread = 0
    if (changed && (stick || !silent)) scrollBottom()
  } catch (e) {
    if (!silent && activeId.value === targetId) ElMessage.error(e.message)
  } finally {
    if (!silent && activeId.value === targetId) loadingMessages.value = false
  }
}

const selectSession = async s => {
  if (activeId.value === s.user_id) return
  activeId.value = s.user_id
  messages.value = []
  await loadMessages()
  scrollBottom()
}

const refresh = async () => {
  refreshing.value = true
  try {
    await loadSessions({ silent: true })
    if (activeId.value) await loadMessages({ silent: true })
  } finally {
    refreshing.value = false
  }
}

const send = async () => {
  const content = text.value.trim()
  const targetId = activeId.value
  if (!content || !targetId || sending.value) return
  sending.value = true
  try {
    const row = await sendChatReply(targetId, content)
    if (activeId.value === targetId) {
      messages.value.push(row)
      text.value = ''
    }
    await loadSessions({ silent: true })
    if (activeId.value === targetId) scrollBottom()
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    sending.value = false
  }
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

/* ---------- 快捷回复管理 ---------- */
const qrDialog = ref(false)
const newQr = ref('')
const editingId = ref(null)
const editingContent = ref('')
const savingQr = ref(false)

const resetQrForm = () => {
  editingId.value = null
  editingContent.value = ''
  newQr.value = ''
}
const openQrDialog = async () => {
  resetQrForm()
  await loadQuickReplies()
  qrDialog.value = true
}
const addQr = async () => {
  const content = newQr.value.trim()
  if (!content) return ElMessage.warning('请输入内容')
  savingQr.value = true
  try {
    const maxSort = quickReplies.value.reduce((m, q) => Math.max(m, Number(q.sort) || 0), 0)
    await addQuickReply({ content, sort: maxSort + 1 })
    newQr.value = ''
    await loadQuickReplies()
    ElMessage.success('已添加')
  } catch (e) { ElMessage.error(e.message) } finally { savingQr.value = false }
}
const startEdit = q => {
  editingId.value = q.id
  editingContent.value = q.content
}
const saveEdit = async q => {
  const content = editingContent.value.trim()
  if (!content) return ElMessage.warning('内容不能为空')
  savingQr.value = true
  try {
    await updateQuickReply(q.id, { content, sort: Number(q.sort) || 0 })
    editingId.value = null
    await loadQuickReplies()
    ElMessage.success('已保存')
  } catch (e) { ElMessage.error(e.message) } finally { savingQr.value = false }
}
const delQr = async q => {
  try {
    await ElMessageBox.confirm('确定删除该快捷回复？', '删除快捷回复', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch { return }
  try {
    await deleteQuickReply(q.id)
    await loadQuickReplies()
  } catch (e) { ElMessage.error(e.message || '删除失败') }
}
const moveQr = async (index, step) => {
  const target = index + step
  if (target < 0 || target >= quickReplies.value.length) return
  const reordered = quickReplies.value.slice()
  const [item] = reordered.splice(index, 1)
  reordered.splice(target, 0, item)
  savingQr.value = true
  try {
    for (let i = 0; i < reordered.length; i++) {
      const q = reordered[i]
      if (Number(q.sort) !== i) {
        await updateQuickReply(q.id, { content: q.content, sort: i })
      }
    }
    await loadQuickReplies()
  } catch (e) { ElMessage.error(e.message) } finally { savingQr.value = false }
}

let pollTimer = null
onMounted(() => {
  loadSessions()
  loadQuickReplies()
  pollTimer = setInterval(async () => {
    await loadSessions({ silent: true })
    if (activeId.value) await loadMessages({ silent: true })
  }, 8000)
})
onUnmounted(() => { if (pollTimer) clearInterval(pollTimer) })
</script>

<template>
  <div class="service-page" :class="{ 'has-active': !!activeId }">
    <div class="page-head">
      <div>
        <div class="eyebrow">SERVICE / 06</div>
        <h2>客服工作台</h2>
        <p class="sub">会话、消息与快捷回复在一个页面里完成；选择会话即自动已读。</p>
      </div>
      <div class="head-status"><i></i> 8 秒自动刷新</div>
    </div>

    <div class="service">
      <aside class="sessions">
        <div class="panel-head">
          <div>
            <span class="panel-eyebrow">INBOX</span>
            <h3>会话 <em v-if="totalUnread">{{ totalUnread }}</em></h3>
          </div>
          <button type="button" class="refresh-btn" :class="{ spin: refreshing }" @click="refresh">刷新</button>
        </div>
        <div class="session-tools">
          <button type="button" class="unread-toggle" :class="{ on: unreadOnly }" @click="unreadOnly = !unreadOnly">
            只看未读 <span>{{ totalUnread }}</span>
          </button>
          <span class="session-count">{{ sessions.length }} 位用户</span>
        </div>

        <div v-loading="loadingSessions" class="session-list">
          <button
            v-for="s in filteredSessions"
            :key="s.user_id"
            type="button"
            class="session"
            :class="{ on: activeId === s.user_id }"
            @click="selectSession(s)"
          >
            <el-avatar :size="38" :src="s.avatar || undefined">{{ (s.nickname || '用')[0] }}</el-avatar>
            <div class="s-info">
              <div class="s-name">
                <span>{{ s.nickname || '用户' + s.user_id }}</span>
                <time>{{ sessionTime(s.last_time) }}</time>
              </div>
              <div class="s-last">
                <span>{{ s.last_content || '（暂无消息）' }}</span>
                <b v-if="s.unread">{{ s.unread > 99 ? '99+' : s.unread }}</b>
              </div>
            </div>
          </button>
          <div v-if="!filteredSessions.length" class="session-empty">
            {{ unreadOnly ? '没有未读会话' : '暂无会话' }}
          </div>
        </div>
      </aside>

      <section class="chat">
        <div class="chat-head">
          <button type="button" class="chat-back" @click="activeId = null">‹ 会话</button>
          <div class="chat-title-wrap">
            <span class="chat-avatar">{{ activeSession ? (activeSession.nickname || '用')[0] : '客' }}</span>
            <div>
              <div class="chat-title">{{ activeId ? (activeSession?.nickname || '用户' + activeId) : '选择左侧会话开始接待' }}</div>
              <div class="chat-sub">{{ activeId ? `客户会话 · 共 ${messages.length} 条 · 自动已读` : '未选择会话' }}</div>
            </div>
          </div>
          <div class="chat-actions">
            <el-button v-if="activeId" size="small" @click="markRead">标记已处理</el-button>
            <el-button size="small" @click="openQrDialog">快捷回复</el-button>
          </div>
        </div>

        <div v-if="!activeId" class="empty-chat">
          <span class="empty-mark">SERVICE</span>
          <h3>把对话接住。</h3>
          <p>左侧选择一位用户，查看消息并直接回复。选择后会自动标记已读。</p>
        </div>

        <template v-else>
          <div ref="listRef" v-loading="loadingMessages" class="chat-list">
            <template v-for="group in messageGroups" :key="group.key">
              <div class="day-separator"><span>{{ group.label }}</span></div>
              <div v-for="m in group.items" :key="m.id" class="msg" :class="m.sender">
                <el-avatar v-if="m.sender === 'user'" :size="30" class="user-avatar">用</el-avatar>
                <div class="msg-copy">
                  <div class="bubble">{{ m.content }}</div>
                  <div class="msg-meta">
                    <span>{{ clock(m.created_at) }}</span>
                    <span>{{ m.sender === 'service' ? '已发送' : '客户' }}</span>
                  </div>
                </div>
                <el-avatar v-if="m.sender === 'service'" :size="30" class="svc-avatar">服</el-avatar>
              </div>
            </template>
            <div v-if="!messages.length" class="empty-tip">暂无消息记录</div>
          </div>

          <div v-if="quickReplies.length" class="quick-row">
            <span class="qr-label">快捷</span>
            <button v-for="q in quickReplies.slice(0, 8)" :key="q.id" type="button" class="chip" :title="q.content" @click="useQuick(q)">
              {{ q.content }}
            </button>
            <button type="button" class="qr-more" @click="openQrDialog">管理</button>
          </div>

          <div class="chat-input">
            <el-input
              v-model="text"
              type="textarea"
              :rows="2"
              resize="none"
              placeholder="输入回复，Ctrl + Enter 发送"
              maxlength="500"
              @keydown.ctrl.enter.prevent="send"
            />
            <el-button type="primary" :disabled="!activeId || !text.trim()" :loading="sending" @click="send">发送</el-button>
          </div>
        </template>
      </section>
    </div>

    <el-dialog v-model="qrDialog" title="快捷回复管理" width="min(560px, 92vw)" append-to-body>
      <div class="qr-intro">排序即前台快捷回复顺序；新增会出现在最上方。</div>
      <div class="qr-add">
        <el-input v-model="newQr" placeholder="输入新快捷回复内容" maxlength="255" @keyup.enter="addQr" />
        <el-button type="primary" :loading="savingQr" @click="addQr">添加</el-button>
      </div>
      <div class="qr-list">
        <div v-for="(q, i) in quickReplies" :key="q.id" class="qr-item">
          <div class="qr-sort">
            <button type="button" :disabled="i === 0" @click="moveQr(i, -1)">↑</button>
            <button type="button" :disabled="i === quickReplies.length - 1" @click="moveQr(i, 1)">↓</button>
          </div>
          <template v-if="editingId === q.id">
            <el-input v-model="editingContent" size="small" maxlength="255" @keyup.enter="saveEdit(q)" />
            <el-button link type="primary" :loading="savingQr" @click="saveEdit(q)">保存</el-button>
            <el-button link @click="editingId = null">取消</el-button>
          </template>
          <template v-else>
            <span class="qr-content">{{ q.content }}</span>
            <el-button link type="primary" @click="startEdit(q)">编辑</el-button>
            <el-button link type="danger" @click="delQr(q)">删除</el-button>
          </template>
        </div>
        <div v-if="!quickReplies.length" class="muted">暂无快捷回复，先添加一条。</div>
      </div>
    </el-dialog>
  </div>
</template>

<style scoped>
.service-page {
  height: calc(100vh - 124px);
  min-height: 540px;
  display: flex;
  flex-direction: column;
}
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
  flex-shrink: 0;
}
.eyebrow { font-size: 10px; letter-spacing: 0.18em; color: var(--admin-text-2); margin-bottom: 6px; }
.page-head h2 { margin: 0; font-family: var(--font-display); font-size: 30px; font-weight: 500; color: var(--admin-text-1); }
.page-head .sub { margin: 6px 0 0; font-size: 13px; color: var(--admin-text-2); }
.head-status { font-size: 11px; color: var(--admin-text-3); display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.head-status i { width: 6px; height: 6px; border-radius: 50%; background: var(--admin-success); }

.service {
  min-height: 0;
  flex: 1;
  display: grid;
  grid-template-columns: 296px minmax(0, 1fr);
  gap: 14px;
}
.sessions,
.chat {
  min-width: 0;
  min-height: 0;
  background: var(--admin-surface);
  border: 1px solid var(--admin-border);
  display: flex;
  flex-direction: column;
}
.panel-head {
  padding: 15px 16px 10px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.panel-eyebrow { display: block; font-size: 9px; letter-spacing: 0.18em; color: var(--admin-text-3); margin-bottom: 4px; }
.panel-head h3 { margin: 0; font-family: var(--font-display); font-size: 20px; font-weight: 500; color: var(--admin-text-1); }
.panel-head h3 em { font-style: normal; display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--admin-primary); color: var(--admin-on-primary); font-family: var(--font-sans); font-size: 10px; vertical-align: 3px; }
.refresh-btn { border: none; background: transparent; color: var(--admin-primary); font-size: 11px; cursor: pointer; padding: 4px 0; }
.refresh-btn.spin { opacity: 0.45; }
.session-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px 10px;
  border-bottom: 1px solid var(--admin-border);
}
.unread-toggle {
  border: 1px solid var(--admin-border);
  background: transparent;
  color: var(--admin-text-2);
  padding: 3px 8px;
  border-radius: var(--radius-xs);
  font-size: 11px;
  cursor: pointer;
}
.unread-toggle span { margin-left: 3px; color: var(--admin-text-3); }
.unread-toggle.on { color: var(--admin-primary); border-color: var(--admin-primary); }
.session-count { font-size: 10px; color: var(--admin-text-3); }
.session-list { flex: 1; overflow-y: auto; }
.session {
  width: 100%;
  border: none;
  border-left: 2px solid transparent;
  border-bottom: 1px solid var(--admin-border);
  background: transparent;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px 12px 12px;
  text-align: left;
  cursor: pointer;
  color: inherit;
  transition: background 0.15s;
}
.session:hover { background: var(--admin-fill); }
.session.on { background: var(--admin-fill); border-left-color: var(--admin-primary); }
.s-info { flex: 1; min-width: 0; }
.s-name { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; font-weight: 500; color: var(--admin-text-1); }
.s-name time { color: var(--admin-text-3); font-size: 10px; font-weight: 400; white-space: nowrap; }
.s-last { display: flex; align-items: center; gap: 6px; margin-top: 4px; color: var(--admin-text-2); font-size: 11px; }
.s-last span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.s-last b { flex-shrink: 0; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; background: var(--admin-primary); color: var(--admin-on-primary); font-size: 10px; line-height: 16px; text-align: center; font-weight: 500; }
.session-empty { padding: 36px 16px; text-align: center; color: var(--admin-text-3); font-size: 12px; }

.chat { overflow: hidden; }
.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 16px;
  border-bottom: 1px solid var(--admin-border);
  flex-shrink: 0;
}
.chat-back { display: none; border: none; background: transparent; color: var(--admin-primary); font-size: 12px; cursor: pointer; padding: 4px 6px 4px 0; flex-shrink: 0; }
.chat-title-wrap { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
.chat-avatar { width: 34px; height: 34px; border-radius: 50%; background: var(--admin-sidebar); color: #fff; font-family: var(--font-display); font-size: 14px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.chat-title { font-size: 14px; font-weight: 500; color: var(--admin-text-1); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.chat-sub { margin-top: 2px; font-size: 10px; color: var(--admin-text-3); }
.chat-actions { display: flex; gap: 8px; flex-shrink: 0; }
.chat-list { flex: 1; overflow-y: auto; padding: 18px 20px; background: var(--admin-fill); min-height: 0; mask-image: linear-gradient(to bottom, transparent 0, #000 16px); }
.day-separator { display: flex; align-items: center; justify-content: center; margin: 12px 0 18px; }
.day-separator span { padding: 2px 9px; background: var(--admin-surface); border: 1px solid var(--admin-border); border-radius: 999px; color: var(--admin-text-3); font-size: 10px; }
.msg { display: flex; gap: 8px; align-items: flex-start; margin-bottom: 14px; }
.msg.service { justify-content: flex-end; }
.msg-copy { max-width: min(68%, 520px); }
.bubble { padding: 9px 12px; border-radius: var(--radius-xs); background: var(--admin-surface); border: 1px solid var(--admin-border); color: var(--admin-text-1); font-size: 13px; line-height: 1.6; word-break: break-word; }
.msg.service .bubble { background: var(--admin-primary); border-color: var(--admin-primary); color: var(--admin-on-primary); }
.msg-meta { display: flex; gap: 7px; margin-top: 4px; color: var(--admin-text-3); font-size: 10px; }
.msg.service .msg-meta { justify-content: flex-end; }
.svc-avatar { background: var(--admin-primary); color: var(--admin-on-primary); flex-shrink: 0; }
.user-avatar { background: var(--admin-sidebar); color: #fff; flex-shrink: 0; }
.empty-tip { text-align: center; color: var(--admin-text-3); padding: 40px 0; font-size: 12px; }
.empty-chat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px;
  text-align: center;
  background: var(--admin-fill);
}
.empty-mark { font-size: 9px; letter-spacing: 0.24em; color: var(--admin-text-3); }
.empty-chat h3 { margin: 12px 0 8px; font-family: var(--font-display); font-size: 30px; font-weight: 500; color: var(--admin-text-1); }
.empty-chat p { margin: 0; max-width: 260px; color: var(--admin-text-2); font-size: 12px; line-height: 1.8; }
.quick-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 8px 16px; border-top: 1px solid var(--admin-border); flex-shrink: 0; max-height: 62px; overflow-y: auto; }
.qr-label { font-size: 10px; color: var(--admin-text-3); letter-spacing: 0.08em; }
.chip { max-width: 240px; padding: 3px 9px; border: 1px solid var(--admin-border); border-radius: 999px; background: transparent; color: var(--admin-text-2); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; }
.chip:hover { color: var(--admin-primary); border-color: var(--admin-primary); }
.qr-more { border: none; background: transparent; color: var(--admin-text-3); font-size: 10px; cursor: pointer; }
.chat-input { display: flex; align-items: flex-end; gap: 10px; padding: 10px 16px; border-top: 1px solid var(--admin-border); flex-shrink: 0; }
.chat-input :deep(.el-textarea) { flex: 1; }
.qr-intro { margin-bottom: 12px; color: var(--admin-text-3); font-size: 11px; }
.qr-add { display: flex; gap: 8px; margin-bottom: 14px; }
.qr-list { border-top: 1px solid var(--admin-border); }
.qr-item { display: flex; align-items: center; gap: 8px; padding: 9px 0; border-bottom: 1px solid var(--admin-border); font-size: 12px; }
.qr-sort { display: flex; flex-direction: column; gap: 2px; flex-shrink: 0; }
.qr-sort button { width: 18px; height: 18px; border: 1px solid var(--admin-border); border-radius: 3px; background: transparent; color: var(--admin-text-2); font-size: 10px; line-height: 1; cursor: pointer; padding: 0; }
.qr-sort button:hover:not(:disabled) { border-color: var(--admin-primary); color: var(--admin-primary); }
.qr-sort button:disabled { opacity: 0.3; cursor: default; }
.qr-content { flex: 1; min-width: 0; color: var(--admin-text-1); word-break: break-all; }
.muted { color: var(--admin-text-3); font-size: 12px; text-align: center; padding: 16px 0; }
@media (max-width: 900px) {
  .service-page { height: auto; min-height: 0; }
  .service { grid-template-columns: minmax(0, 1fr); }
  .sessions { max-height: 300px; }
  .chat { height: 72vh; min-height: 540px; }
  .chat-actions .el-button:first-child { display: none; }
}
@media (max-width: 767px) {
  .page-head { align-items: flex-start; flex-direction: column; gap: 8px; }
  .page-head h2 { font-size: 24px; }
  .head-status { display: none; }
  .chat-list { padding: 14px 12px; }
  .msg-copy { max-width: 78%; }
  .chat-head { align-items: flex-start; }
  .chat-actions { gap: 4px; }
  .chat-actions :deep(.el-button) { padding: 5px 7px; }
  .service-page.has-active { height: calc(100dvh - 80px); min-height: 0; }
  .service-page.has-active .page-head,
  .service-page.has-active .sessions { display: none; }
  .service-page.has-active .service { flex: 1; min-height: 0; }
  .service-page.has-active .chat { height: auto; min-height: 0; flex: 1; }
  .service-page:not(.has-active) .chat { display: none; }
  .service-page:not(.has-active) .service { flex: 0 0 auto; }
  .chat-back { display: block; }
}
</style>
