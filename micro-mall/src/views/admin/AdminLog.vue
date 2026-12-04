<script setup>
import { onMounted, reactive, ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import AdminFilterBar from '@/components/admin/AdminFilterBar.vue'
import AdminTableCard from '@/components/admin/AdminTableCard.vue'
import AdminMobileList from '@/components/admin/AdminMobileList.vue'
import { getAdminLogs, exportAdminLogs } from '@/api/admin'
import { exportCsv } from '@/utils/exportCsv'

const state = reactive({ list: [], total: 0, page: 1, pageSize: 20, action: '', keyword: '' })
const loading = ref(false)
const exporting = ref(false)

const ROLE_LABELS = { admin: '超级管理员', operator: '运营', service: '客服', readonly: '只读运营' }
const roleLabel = role => ROLE_LABELS[role] || role || '—'

const ACTION_LABELS = {
  create_product: '新增商品', update_product: '更新商品', delete_product: '删除商品',
  batch_products: '批量操作商品', update_product_stock: '调整库存',
  create_category: '新增分类', update_category: '更新分类', delete_category: '删除分类',
  create_order: '创建订单', update_order_status: '更新订单状态', refund_order: '订单退款',
  close_order: '关闭订单', update_order_tracking: '修改物流',
  approve_after_sale: '通过售后', reject_after_sale: '拒绝售后',
  issue_invoice: '开具发票',
  create_coupon: '新增优惠券', update_coupon: '更新优惠券', update_coupon_status: '优惠券上下架',
  delete_coupon: '删除优惠券', grant_coupon: '发放优惠券',
  create_seckill: '新增秒杀', update_seckill: '更新秒杀', update_seckill_status: '秒杀上下架',
  delete_seckill: '删除秒杀',
  update_review_status: '评价审核', reply_review: '评价回复', update_review_essence: '评价精华', approve_review: '通过评价',
  delete_review: '删除评价',
  create_topic: '新增专题', update_topic: '更新专题', update_topic_status: '专题上下架', delete_topic: '删除专题',
  create_article: '新增资讯', update_article: '更新资讯', update_article_status: '资讯上下架', delete_article: '删除资讯',
  create_banner: '新增轮播', update_banner: '更新轮播', update_banner_status: '轮播上下线', delete_banner: '删除轮播',
  update_user_status: '用户启停', reset_user_password: '重置用户密码',
  reply_chat: '客服回复', read_chat: '会话已读',
  create_quick_reply: '新增快捷回复', update_quick_reply: '更新快捷回复', delete_quick_reply: '删除快捷回复',
  update_profile: '更新个人资料', change_password: '修改密码',
  admin_login: '登录后台', update_admin_role: '修改管理员角色'
}

const logDrawer = ref(false)
const activeLog = ref(null)
const prettyDetail = computed(() => {
  if (!activeLog.value?.detail) return '—'
  try {
    return JSON.stringify(JSON.parse(activeLog.value.detail), null, 2)
  } catch {
    return activeLog.value.detail
  }
})
const openLog = row => {
  activeLog.value = row
  logDrawer.value = true
}

const loadList = async () => {
  loading.value = true
  try {
    const data = await getAdminLogs({
      page: state.page, pageSize: state.pageSize,
      action: state.action, keyword: state.keyword
    })
    state.list = data.list || []
    state.total = data.total || 0
  } catch (e) {
    console.warn(e)
  } finally { loading.value = false }
}

const search = () => { state.page = 1; loadList() }
const reset = () => { state.action = ''; state.keyword = ''; search() }

const onExport = async () => {
  if (exporting.value) return
  exporting.value = true
  try {
    const data = await exportAdminLogs({ action: state.action, keyword: state.keyword })
    const headers = ['时间', '管理员', '角色', '操作类型', '操作对象', 'IP', '详情']
    const rows = (data.list || []).map(l => ([
      l.created_at?.replace?.('T', ' ')?.slice(0, 19) || '',
      l.admin_name || '',
      roleLabel(l.role),
      ACTION_LABELS[l.action] || l.action,
      l.target || '',
      l.ip || '',
      l.detail || ''
    ]))
    exportCsv(headers, rows, `admin-logs-${Date.now()}.csv`)
    ElMessage.success(data.total >= 10000 ? '已导出最近 10000 条日志' : `已导出 ${data.total} 条日志`)
  } catch (e) {
    ElMessage.error(e.message || '导出失败')
  } finally {
    exporting.value = false
  }
}

onMounted(loadList)
</script>

<template>
  <div class="admin-logs">
    <AdminPageHeader
      eyebrow="SYSTEM / 07"
      title="操作日志"
      subtitle="谁在什么时候改了什么，按时间倒序留痕。"
    >
      <template #actions>
        <el-button icon="Download" :loading="exporting" :disabled="!state.total || exporting" @click="onExport">导出全量 CSV</el-button>
      </template>
    </AdminPageHeader>

    <AdminFilterBar :more-count="1">
      <template #primary>
        <el-input v-model="state.keyword" aria-label="搜索管理员或操作对象" placeholder="关键字（管理员/对象）" clearable style="width: 220px" @keyup.enter="search" />
      </template>
      <template #more>
        <el-input v-model="state.action" aria-label="按操作类型筛选" placeholder="操作类型（模糊）" clearable style="width: 180px" />
      </template>
      <template #actions>
        <el-button type="primary" @click="search">搜索</el-button>
        <el-button @click="reset">重置</el-button>
      </template>
    </AdminFilterBar>

    <AdminTableCard :loading="loading">
      <el-table :data="state.list" stripe class="admin-desktop-table">
      <el-table-column prop="created_at" label="时间" width="165">
        <template #default="{ row }">{{ row.created_at?.replace?.('T', ' ')?.slice(0, 19) || row.created_at }}</template>
      </el-table-column>
      <el-table-column prop="admin_name" label="管理员" width="100" />
      <el-table-column label="角色" width="110">
        <template #default="{ row }">{{ roleLabel(row.role) }}</template>
      </el-table-column>
      <el-table-column prop="action" label="操作类型" width="140">
        <template #default="{ row }">{{ ACTION_LABELS[row.action] || row.action }}</template>
      </el-table-column>
      <el-table-column prop="target" label="操作对象" min-width="120" />
      <el-table-column prop="ip" label="IP" width="110" />
      <el-table-column prop="detail" label="详情" min-width="240">
        <template #default="{ row }">
          <el-tooltip v-if="row.detail" :content="row.detail" placement="top" :show-after="200">
            <span class="detail-text" @click="openLog(row)">{{ row.detail.slice(0, 60) }}{{ row.detail.length > 60 ? '…' : '' }}</span>
          </el-tooltip>
          <span v-else class="empty-text">—</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="70" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openLog(row)">详情</el-button>
        </template>
      </el-table-column>
      </el-table>


      <AdminMobileList :loading="loading" :empty="!state.list.length" empty-text="暂无操作日志">
        <article v-for="row in state.list" :key="row.id" class="admin-mobile-card">
          <div class="amc-head">
            <div class="amc-prod-body">
              <div class="amc-title">{{ ACTION_LABELS[row.action] || row.action }}</div>
              <div class="amc-sub">{{ row.created_at?.replace?.('T', ' ')?.slice(0, 19) || row.created_at }}</div>
            </div>
            <el-button link type="primary" size="small" class="amc-detail-btn" @click="openLog(row)">详情</el-button>
          </div>
          <div class="amc-grid">
            <div class="amc-field">
              <span class="amc-label">管理员</span>
              <span class="amc-value">{{ row.admin_name || '—' }}</span>
            </div>
            <div class="amc-field">
              <span class="amc-label">角色</span>
              <span class="amc-value">{{ roleLabel(row.role) }}</span>
            </div>
            <div class="amc-field amc-field--wide">
              <span class="amc-label">IP</span>
              <span class="amc-value">{{ row.ip || '—' }}</span>
            </div>
            <div class="amc-field amc-field--wide">
              <span class="amc-label">操作对象</span>
              <span class="amc-value">{{ row.target || '—' }}</span>
            </div>
            <div class="amc-field amc-field--wide" v-if="row.detail">
              <span class="amc-label">详情</span>
              <span class="amc-value amc-value--muted">{{ row.detail }}</span>
            </div>
          </div>
        </article>
      </AdminMobileList>

      <template #footer>
        <el-pagination
          background
          layout="total, prev, pager, next, sizes"
          :total="state.total"
          v-model:current-page="state.page"
          v-model:page-size="state.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          @current-change="loadList"
          @size-change="loadList"
        />
      </template>
    </AdminTableCard>

    <el-drawer v-model="logDrawer" class="admin-log-drawer" title="日志详情" size="480px">
      <template v-if="activeLog">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="时间">{{ activeLog.created_at?.replace?.('T', ' ')?.slice(0, 19) || activeLog.created_at }}</el-descriptions-item>
          <el-descriptions-item label="管理员">{{ activeLog.admin_name }}</el-descriptions-item>
          <el-descriptions-item label="角色">{{ roleLabel(activeLog.role) }}</el-descriptions-item>
          <el-descriptions-item label="操作">{{ ACTION_LABELS[activeLog.action] || activeLog.action }}</el-descriptions-item>
          <el-descriptions-item label="对象">{{ activeLog.target || '—' }}</el-descriptions-item>
          <el-descriptions-item label="IP">{{ activeLog.ip || '—' }}</el-descriptions-item>
        </el-descriptions>
        <div class="drawer-title">操作详情</div>
        <pre class="json-box">{{ prettyDetail }}</pre>
      </template>
    </el-drawer>
  </div>
</template>

<style scoped>
.detail-text { color: var(--admin-text-2); font-family: ui-monospace, monospace; font-size: 12px; cursor: pointer; }
.empty-text { color: var(--admin-text-3); }
.drawer-title { font-size: 13px; font-weight: 600; margin: 18px 0 8px; }
.json-box { margin: 0; padding: 12px; background: var(--admin-fill); border: 1px solid var(--admin-border); border-radius: var(--radius-xs); font-size: 12px; line-height: 1.6; white-space: pre-wrap; word-break: break-all; max-height: 420px; overflow: auto; }
</style>
