<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { getMessageGroups, markNotificationRead, markAllNotificationsRead } from '@/api/shop'
import { useMessageStore } from '@/stores/message'
import { useNotificationStore } from '@/stores/notification'
import PageState from '@/components/PageState.vue'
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
const notifTypeLabel = { order: '订单', coupon: '优惠券', activity: '活动' }
const notifTypeColor = { order: 'primary', coupon: 'warning', activity: 'success' }

const shortTime = t => {
  if (!t) return ''
  const s = String(t)
  const today = new Date().toISOString().slice(0, 10)
  if (s.startsWith(today)) return s.slice(11, 16)
  return s.slice(5, 10)
}

// -------- 客服会话 --------
const loadGroups = async () => {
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

onMounted(() => {
  loadGroups()
  if (tab.value === '1') loadNotif()
})
watch(tab, v => v === '1' && loadNotif())
watch(notifFilter, () => loadNotif())
</script>

<template>
  <div class="message-page">
    <van-nav-bar title="消息" fixed placeholder />

    <!-- 顶部 Tabs -->
    <van-tabs v-model:active="tab" :animation="false" sticky offset-top="46px" @change="onSwitchTab">
      <van-tab title="客服会话" name="0">
        <div v-if="loading" class="skeleton-list">
          <van-skeleton v-for="n in 3" :key="n" title :row="1" avatar />
        </div>
        <PageState v-else-if="error" type="error" action-text="重试" @action="loadGroups" />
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
              <span class="time">{{ shortTime(g.last_time) }}</span>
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
            <template #icon>
              <van-tag plain :type="notifTypeColor[n.type] || 'primary'" class="type-tag">
                {{ notifTypeLabel[n.type] || n.type }}
              </van-tag>
            </template>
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
.message-page { padding-bottom: 24px; }
.skeleton-list { margin: 12px; background: var(--surface); border-radius: var(--radius-lg); padding: 12px; }
.group-list { margin-top: 12px; }
.avatar {
  width: 44px; height: 44px; border-radius: 8px; object-fit: cover;
  margin-right: 10px; background: var(--fill-2);
}
.time { font-size: 12px; color: var(--text-5); }

.notif-head {
  display: flex; align-items: center; padding: 0 12px 6px;
  gap: 8px;
}
.notif-head .van-tabs { flex: 1; }
.type-tag { min-width: 56px; text-align: center; margin-right: 4px; }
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
