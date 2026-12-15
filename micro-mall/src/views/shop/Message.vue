<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { getMessageGroups, markNotificationRead, markAllNotificationsRead } from '@/api/shop'
import { useMessageStore } from '@/stores/message'
import { useNotificationStore } from '@/stores/notification'
import PageState from '@/components/PageState.vue'
import { formatTime, formatDate } from '@/utils/format'
import { showConfirmDialog, showToast } from 'vant'

const router = useRouter()
const msg = useMessageStore()
const notif = useNotificationStore()

const tab = ref('0') // '0' 客服会话 '1' 系统通知（string，与 van-tab :name 一致）
const groups = ref([])
const loading = ref(true)
const error = ref(false)
const notifLoading = ref(false)

const notifFilter = ref('all') // all / order / coupon / activity

const shortTime = t => {
  if (!t) return ''
  const full = formatTime(t)
  if (!full) return ''
  const today = formatDate(new Date())
  if (full.startsWith(today)) return full.slice(11, 16)
  return full.slice(5, 10)
}

// -------- 客服会话 --------
const loadGroups = async (silent = false) => {
  if (!silent) {
    loading.value = true
    error.value = false
  }
  try {
    groups.value = await getMessageGroups()
    // 进入消息列表只同步角标，不把未读客服消息直接清掉；打开具体会话才标记已读
    msg.setUnread(groups.value.reduce((sum, g) => sum + (Number(g.unread) || 0), 0))
  } catch {
    if (!silent) error.value = true
  } finally {
    if (!silent) loading.value = false
  }
}

// -------- 系统通知 --------
const loadNotif = async () => {
  if (tab.value !== '1') return
  notifLoading.value = true
  try {
    await notif.loadList({ type: notifFilter.value === 'all' ? undefined : notifFilter.value })
  } finally {
    notifLoading.value = false
  }
}

const onSwitchTab = v => {
  tab.value = String(v)
  if (tab.value === '1') loadNotif()
}

const onFilterChange = v => {
  notifFilter.value = v
  loadNotif()
}

// 点击一条通知：标记已读 + 按类型跳转
const onTapNotif = async n => {
  if (!n.is_read) {
    try {
      await markNotificationRead(n.id)
      notif.markRead(n.id)
    } catch {}
  }
  if (n.type === 'order') {
    router.push('/orders')
  } else if (n.type === 'coupon') {
    router.push('/coupons')
  } else {
    showToast('通知详情：' + (n.content || ''))
  }
}

const onMarkAllRead = async () => {
  try {
    await showConfirmDialog({ title: '提示', message: '确定将全部系统通知标记为已读？' })
  } catch { return }
  try {
    await markAllNotificationsRead()
    notif.markAllRead()
    showToast('已全部标记为已读')
  } catch (e) {
    showToast(e.message)
  }
}

let groupsTimer = null
onMounted(() => {
  loadGroups()
  // 停留消息列表时也轮询，后台客服新回复能刷新群组预览和未读徽标
  groupsTimer = window.setInterval(() => {
    if (tab.value === '0' && document.visibilityState !== 'hidden') loadGroups(true)
  }, 10000)
  if (tab.value === '1') loadNotif()
})
onBeforeUnmount(() => {
  if (groupsTimer) clearInterval(groupsTimer)
})
watch(tab, v => v === '1' && loadNotif())
watch(notifFilter, () => loadNotif())
</script>

<template>
  <div class="message-page">
    <header class="msg-head">
      <div>
        <span class="eyebrow">MESSAGES</span>
        <h1 class="msg-title font-display">消息</h1>
      </div>
      <span class="msg-head__meta">{{ groups.length }} 个会话</span>
    </header>

    <!-- 顶部 Tabs -->
    <van-tabs v-model:active="tab" :animation="false" sticky offset-top="57px" @change="onSwitchTab">
      <van-tab title="客服会话" name="0">
        <div v-if="loading" class="skeleton-list">
          <van-skeleton v-for="n in 3" :key="n" title :row="1" avatar />
        </div>
        <PageState v-else-if="error" type="error" action-text="重试" @action="loadGroups()" />
        <PageState v-else-if="!groups.length" description="暂无客服会话，快去咨询吧～" />
        <van-cell-group v-else inset class="group-list stagger">
          <van-cell
            v-for="(g, i) in groups"
            :key="g.id"
            :style="{ '--i': i }"
            :title="g.name"
            :label="g.last_content"
            is-link center
            @click="router.push(`/message/${g.id}`)"
          >
            <template #icon>
              <img :src="g.avatar" :alt="g.name" class="avatar" loading="lazy" />
            </template>
            <template #value>
              <span class="group-meta">
                <span class="time">{{ shortTime(g.last_time) }}</span>
                <span v-if="Number(g.unread) > 0" class="group-badge">{{ g.unread > 99 ? '99+' : g.unread }}</span>
              </span>
            </template>
          </van-cell>
        </van-cell-group>
      </van-tab>

      <van-tab title="系统通知" name="1">
        <div class="notif-head">
          <van-tabs v-model:active="notifFilter" :animated="false" shrink sticky>
            <van-tab title="全部" name="all" />
            <van-tab title="订单" name="order" />
            <van-tab title="优惠券" name="coupon" />
            <van-tab title="活动" name="activity" />
          </van-tabs>
          <van-button v-if="notif.unread > 0" size="mini" round @click="onMarkAllRead">全部已读</van-button>
        </div>

        <PageState v-if="!notifLoading && !notif.list.length" description="暂无系统通知" />
        <van-cell-group v-else-if="notif.list.length" inset class="notif-list">
          <van-cell
            v-for="n in notif.list"
            :key="n.id"
            class="notif-item"
            is-link
            @click="onTapNotif(n)"
          >
            <template #title>
              <div class="notif-title">
                <span>{{ n.title }}</span>
                <span v-if="!n.is_read" class="unread-dot" />
              </div>
            </template>
            <template #label>
              <div class="notif-meta">
                <span class="notif-content">{{ n.content }}</span>
                <span class="time">{{ shortTime(n.created_at) }}</span>
              </div>
            </template>
          </van-cell>
        </van-cell-group>
        <div v-else-if="notifLoading" class="skeleton-list">
          <van-skeleton v-for="n in 4" :key="n" title :row="2" avatar />
        </div>
      </van-tab>
    </van-tabs>
  </div>
</template>

<style scoped>
.message-page { padding-bottom: 24px; background: var(--bg); min-height: 100vh; }
.msg-head {
  display: flex; align-items: flex-end; justify-content: space-between;
  padding: 24px var(--gutter) 18px;
}
.msg-title { margin: 8px 0 0; font-size: 28px; font-weight: 300; line-height: 1.15; color: var(--text-1); }
.msg-head__meta { font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.12em; color: var(--text-4); padding-bottom: 4px; }
.message-page :deep(.van-tabs__wrap) { border-bottom: 1px solid var(--border-1); }
.message-page :deep(.van-tab) { font-size: 11px; letter-spacing: 0.12em; color: var(--text-4); }
.message-page :deep(.van-tab--active) { color: var(--text-1); }
.message-page :deep(.van-tabs__line) { width: 18px; height: 1.5px; border-radius: 0; background: var(--text-1); }
.skeleton-list { margin: 16px var(--gutter); background: var(--surface); padding: 12px; }
.group-list { margin-top: 0; border-top: 0; }
.avatar {
  width: 52px; height: 66px; border-radius: 0; object-fit: cover;
  margin-right: 14px; background: var(--fill-2);
}
.time { font-size: 10px; color: var(--text-5); letter-spacing: 0.04em; }
.group-meta { display: flex; flex-direction: column; align-items: flex-end; gap: 5px; }
.group-badge {
  min-width: 16px; height: 16px; padding: 0 5px; border-radius: 8px;
  background: var(--brand); color: var(--on-brand);
  font-family: var(--font-mono); font-size: 9px; line-height: 16px; text-align: center;
}

.notif-head {
  display: flex; align-items: center; padding: 0 12px 6px;
  gap: 8px;
}
.notif-head .van-tabs { flex: 1; }
.notif-title {
  display: flex; align-items: center; justify-content: space-between;
  gap: 8px; min-width: 0;
}
.unread-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: var(--brand); flex-shrink: 0;
}
.notif-meta {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
.notif-content {
  font-size: 12px; color: var(--text-4);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  flex: 1; min-width: 0;
}
</style>
