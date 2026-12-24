<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getAdminOrders,
  getAdminOrderStats,
  getAdminOrder,
  refundOrder,
  closeOrder,
  updateOrderTracking,
  exportOrders
} from '@/api/admin'
import { useUserStore } from '@/stores/user'
import { canWrite } from '@/constants/admin'
import { formatPrice, formatTime, formatDate, afterSaleStatusText } from '@/utils/format'

const route = useRoute()
const user = useUserStore()
const canManage = computed(() => canWrite(user.role, 'orders'))

const isMobile = ref(window.innerWidth < 768)
const onResize = () => { isMobile.value = window.innerWidth < 768 }

const loading = ref(false)
const rows = ref([])
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const counts = ref({})
const stats = ref({ total: 0, amount: 0, todayOrders: 0, todayAmount: 0 })

const filter = reactive({
  status: '',
  keyword: '',
  month: '',
  dateRange: []
})

const statusTabs = [
  { value: '', label: '全部' },
  { value: 'pending_payment', label: '待付款' },
  { value: 'pending_receipt', label: '待收货' },
  { value: 'pending_review', label: '待评价' },
  { value: 'completed', label: '已完成' },
  { value: 'after_sale', label: '售后中' },
  { value: 'cancelled', label: '已取消' }
]

const statusText = {
  pending_payment: '待付款',
  pending_receipt: '待收货',
  pending_review: '待评价',
  completed: '已完成',
  cancelled: '已取消',
  after_sale: '售后中'
}

const statusTagType = {
  pending_payment: 'warning',
  pending_receipt: 'primary',
  pending_review: 'success',
  completed: 'info',
  cancelled: 'info',
  after_sale: 'danger'
}

const dateParams = () => {
  const range = filter.dateRange || []
  return {
    startDate: range[0] || undefined,
    endDate: range[1] || undefined
  }
}

const baseParams = () => ({
  keyword: filter.keyword || undefined,
  month: filter.month || undefined,
  ...dateParams()
})

const countFor = value => (value ? Number(counts.value[value] || 0) : Number(stats.value.total || 0))

const loadStats = async () => {
  try {
    const data = await getAdminOrderStats(baseParams())
    counts.value = data.counts || {}
    stats.value = data
  } catch {
    // 统计失败不阻断列表
  }
}

const load = async () => {
  loading.value = true
  try {
    const data = await getAdminOrders({
      ...baseParams(),
      status: filter.status || undefined,
      page: page.value,
      pageSize: pageSize.value
    })
    rows.value = data.list
    total.value = data.total
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
}

const search = () => {
  page.value = 1
  load()
  loadStats()
}

const resetFilter = () => {
  filter.status = ''
  filter.keyword = ''
  filter.month = ''
  filter.dateRange = []
  search()
}

const clearMonth = () => {
  filter.month = ''
  search()
}

const onSizeChange = () => {
  page.value = 1
  load()
}

onMounted(() => {
  window.addEventListener('resize', onResize)
  if (route.query.month) filter.month = String(route.query.month)
  if (route.query.startDate && route.query.endDate) {
    filter.dateRange = [String(route.query.startDate), String(route.query.endDate)]
  }
  if (route.query.status) filter.status = String(route.query.status)
  load()
  loadStats()
})
onBeforeUnmount(() => window.removeEventListener('resize', onResize))

/* ---------- 详情抽屉 ---------- */
const drawerVisible = ref(false)
const drawerSize = ref('560px')
const detail = ref(null)
const detailLoading = ref(false)
const trackingForm = reactive({ carrier: '', trackingNo: '' })
const savingTracking = ref(false)

const canEditTracking = computed(() => {
  if (!detail.value || !canManage.value) return false
  return ['pending_receipt', 'pending_review', 'completed', 'after_sale'].includes(detail.value.status)
})

const openDetail = async row => {
  detailLoading.value = true
  drawerSize.value = window.innerWidth < 768 ? '100%' : '560px'
  drawerVisible.value = true
  try {
    detail.value = await getAdminOrder(row.id)
    trackingForm.carrier = detail.value.carrier || ''
    trackingForm.trackingNo = detail.value.tracking_no || ''
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    detailLoading.value = false
  }
}

const timelineSteps = computed(() => {
  const d = detail.value
  if (!d) return []
  const steps = [{ label: '创建订单', time: d.created_at, note: '' }]
  if (d.paid_at) steps.push({ label: '完成支付', time: d.paid_at, note: d.pay_method || '' })
  if (d.tracking_no) {
    steps.push({
      label: '已生成运单',
      time: d.paid_at || d.created_at,
      note: [d.carrier, d.tracking_no].filter(Boolean).join(' · ')
    })
  }
  if (d.received_at) steps.push({ label: '确认收货', time: d.received_at, note: '' })
  if (d.afterSale) {
    const asLabel = ['done', 'completed'].includes(d.afterSale.status)
      ? '售后退款完成'
      : d.afterSale.status === 'rejected'
        ? '售后申请已拒绝'
        : '售后处理中'
    steps.push({
      label: asLabel,
      time: d.afterSale.handled_at || d.afterSale.created_at,
      note: d.afterSale.status === 'rejected' && d.afterSale.reject_reason
        ? d.afterSale.reject_reason
        : (d.afterSale.reason || '')
    })
  }
  if (d.status === 'completed' && !d.afterSale) steps.push({ label: '订单完成', time: d.received_at || d.paid_at, note: '' })
  if (d.status === 'cancelled') steps.push({ label: '订单关闭', time: d.created_at, note: '' })
  return steps
})

/* ---------- 操作 ---------- */
const refunding = ref(false)
const refund = async row => {
  try {
    await ElMessageBox.confirm(
      `确认为订单 ${row.order_no} 办理退款？退款后订单完成，库存自动回滚。`,
      '退款确认',
      { type: 'warning', confirmButtonText: '确认退款', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  refunding.value = true
  try {
    await refundOrder(row.id)
    ElMessage.success('退款成功')
    await refreshAfterAction()
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    refunding.value = false
  }
}

const closing = ref(false)
const closePending = async row => {
  try {
    await ElMessageBox.confirm(
      `确认关闭订单 ${row.order_no}？库存、积分与余额会退回。`,
      '关闭订单',
      { type: 'warning', confirmButtonText: '确认关闭', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  closing.value = true
  try {
    await closeOrder(row.id)
    ElMessage.success('订单已关闭')
    drawerVisible.value = false
    await refreshAfterAction()
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    closing.value = false
  }
}

const saveTracking = async () => {
  if (!detail.value) return
  if (!trackingForm.carrier.trim() || !trackingForm.trackingNo.trim()) {
    ElMessage.warning('请填写承运商和运单号')
    return
  }
  savingTracking.value = true
  try {
    const data = await updateOrderTracking(detail.value.id, {
      carrier: trackingForm.carrier.trim(),
      trackingNo: trackingForm.trackingNo.trim()
    })
    detail.value.carrier = data.carrier
    detail.value.tracking_no = data.trackingNo
    ElMessage.success('物流信息已更新')
    load()
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    savingTracking.value = false
  }
}

const refreshAfterAction = async () => {
  await Promise.all([load(), loadStats()])
  if (drawerVisible.value && detail.value?.id) {
    try {
      detail.value = await getAdminOrder(detail.value.id)
      trackingForm.carrier = detail.value.carrier || ''
      trackingForm.trackingNo = detail.value.tracking_no || ''
    } catch {
      // 详情刷新失败时保留旧内容
    }
  }
}

/* ---------- 导出 ---------- */
const exporting = ref(false)
const exportCsv = async () => {
  exporting.value = true
  try {
    const blob = await exportOrders({
      ...baseParams(),
      status: filter.status || undefined
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `orders-${formatDate(new Date())}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    ElMessage.success('已开始下载')
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <div class="page order-page">
    <div class="page-head">
      <div>
        <div class="eyebrow">TRANSACTION / 03</div>
        <h2>订单管理</h2>
        <p class="sub">查订单、处理异常、修正物流；支付后运单由系统自动生成。</p>
      </div>
      <div class="head-actions">
        <el-button v-if="canManage" :loading="exporting" @click="exportCsv">导出 CSV</el-button>
      </div>
    </div>

    <div class="summary-row">
      <div class="summary-item">
        <span class="summary-label">今日订单</span>
        <strong>{{ stats.todayOrders || 0 }}</strong>
      </div>
      <div class="summary-item">
        <span class="summary-label">今日成交</span>
        <strong>{{ formatPrice(stats.todayAmount || 0) }}</strong>
      </div>
      <div class="summary-item">
        <span class="summary-label">当前筛选</span>
        <strong>{{ stats.total || 0 }} 单</strong>
      </div>
      <div class="summary-item">
        <span class="summary-label">筛选金额</span>
        <strong>{{ formatPrice(stats.amount || 0) }}</strong>
      </div>
    </div>

    <div class="status-tabs">
      <button
        v-for="tab in statusTabs"
        :key="tab.value"
        type="button"
        class="status-tab"
        :class="{ active: filter.status === tab.value }"
        @click="filter.status = tab.value; search()"
      >
        {{ tab.label }}<span>{{ countFor(tab.value) }}</span>
      </button>
    </div>

    <div class="toolbar">
      <div class="filters">
        <el-date-picker
          v-model="filter.dateRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          style="width: 250px"
          @change="search"
        />
        <el-input
          v-model="filter.keyword"
          placeholder="订单号 / 收货人 / 手机号"
          clearable
          style="width: 220px"
          @keyup.enter="search"
          @clear="search"
        />
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="resetFilter">重置</el-button>
        <button v-if="filter.month" type="button" class="month-chip" @click="clearMonth">
          月份 {{ filter.month }} <span>×</span>
        </button>
      </div>
    </div>

    <el-table v-loading="loading" :data="rows" border class="order-table">
      <el-table-column prop="order_no" label="订单号" :width="isMobile ? 136 : 188" />
      <el-table-column v-if="!isMobile" label="用户" width="120">
        <template #default="{ row }">
          <div class="user-cell">
            <span>{{ row.userNickname || '—' }}</span>
            <small v-if="row.userPhone">{{ row.userPhone }}</small>
          </div>
        </template>
      </el-table-column>
      <el-table-column v-if="!isMobile" prop="receiver" label="收货人" width="100" />
      <el-table-column v-if="!isMobile" prop="address" label="收货地址" min-width="180" show-overflow-tooltip />
      <el-table-column label="金额" :width="isMobile ? 70 : 100">
        <template #default="{ row }">{{ formatPrice(row.total_amount) }}</template>
      </el-table-column>
      <el-table-column label="状态" :width="isMobile ? 60 : 100">
        <template #default="{ row }">
          <el-tag :type="statusTagType[row.status]" size="small">{{ statusText[row.status] || row.status }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="!isMobile" label="下单时间" width="150">
        <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
      </el-table-column>
      <el-table-column label="操作" :width="isMobile ? 100 : 160" :fixed="isMobile ? false : 'right'">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row)">详情</el-button>
          <el-button v-if="canManage && row.status === 'pending_payment'" link type="warning" @click="closePending(row)">关闭</el-button>
          <el-button v-if="canManage && row.status === 'after_sale'" link type="danger" @click="refund(row)">退款</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-model:current-page="page"
      v-model:page-size="pageSize"
      class="pagination"
      :total="total"
      :page-sizes="[10, 20, 50]"
      layout="total, sizes, prev, pager, next, jumper"
      @current-change="load"
      @size-change="onSizeChange"
    />

    <el-drawer v-model="drawerVisible" title="订单详情" :size="drawerSize">
      <div v-loading="detailLoading" class="drawer-body">
        <template v-if="detail">
          <div class="detail-head">
            <div>
              <div class="detail-no">{{ detail.order_no }}</div>
              <div class="detail-sub">{{ formatTime(detail.created_at) }} · {{ detail.userNickname || '—' }}</div>
            </div>
            <el-tag :type="statusTagType[detail.status]" effect="light">{{ statusText[detail.status] || detail.status }}</el-tag>
          </div>

          <div class="timeline">
            <div v-for="(step, i) in timelineSteps" :key="i" class="timeline-item">
              <span class="timeline-dot"></span>
              <div class="timeline-copy">
                <strong>{{ step.label }}</strong>
                <span>{{ formatTime(step.time) || '—' }}{{ step.note ? ` · ${step.note}` : '' }}</span>
              </div>
            </div>
          </div>

          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="收货人">{{ detail.receiver }}</el-descriptions-item>
            <el-descriptions-item label="收货地址">{{ detail.address }}</el-descriptions-item>
            <el-descriptions-item label="订单金额">{{ formatPrice(detail.total_amount) }}</el-descriptions-item>
            <el-descriptions-item label="支付方式">{{ detail.pay_method || '—' }}</el-descriptions-item>
            <el-descriptions-item label="支付时间">{{ formatTime(detail.paid_at) || '—' }}</el-descriptions-item>
            <el-descriptions-item label="买家备注">{{ detail.remark || '—' }}</el-descriptions-item>
          </el-descriptions>

          <div class="section-title">商品清单</div>
          <el-table :data="detail.items" border size="small">
            <el-table-column label="商品" min-width="160">
              <template #default="{ row }">
                <div class="item-cell">
                  <el-image v-if="row.image" :src="row.image" fit="cover" class="item-img" />
                  <span>{{ row.product_name }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="单价" width="90">
              <template #default="{ row }">{{ formatPrice(row.price) }}</template>
            </el-table-column>
            <el-table-column prop="quantity" label="数量" width="60" />
            <el-table-column label="小计" width="90">
              <template #default="{ row }">{{ formatPrice(row.price * row.quantity) }}</template>
            </el-table-column>
          </el-table>

          <div v-if="canEditTracking" class="logistics-box">
            <div class="section-title">物流信息</div>
            <div class="logistics-form">
              <el-input v-model="trackingForm.carrier" placeholder="承运商，如顺丰" style="width: 150px" />
              <el-input v-model="trackingForm.trackingNo" placeholder="运单号" style="flex: 1" />
              <el-button :loading="savingTracking" @click="saveTracking">保存</el-button>
            </div>
          </div>

          <template v-if="detail.afterSale">
            <div class="section-title">售后信息</div>
            <el-descriptions :column="1" border size="small">
              <el-descriptions-item label="申请原因">{{ detail.afterSale.reason }}</el-descriptions-item>
              <el-descriptions-item label="处理状态">
                <el-tag
                  :type="['done', 'completed'].includes(detail.afterSale.status) ? 'success' : detail.afterSale.status === 'rejected' ? 'danger' : 'warning'"
                  size="small"
                >
                  {{ afterSaleStatusText[detail.afterSale.status] || detail.afterSale.status }}
                </el-tag>
              </el-descriptions-item>
              <el-descriptions-item v-if="detail.afterSale.status === 'rejected' && detail.afterSale.reject_reason" label="拒绝原因">
                {{ detail.afterSale.reject_reason }}
              </el-descriptions-item>
              <el-descriptions-item label="退款金额">{{ formatPrice(detail.afterSale.refund_amount) }}</el-descriptions-item>
              <el-descriptions-item label="申请时间">{{ formatTime(detail.afterSale.created_at) }}</el-descriptions-item>
              <el-descriptions-item label="处理时间">{{ formatTime(detail.afterSale.handled_at) || '—' }}</el-descriptions-item>
            </el-descriptions>
          </template>

          <div class="drawer-footer">
            <el-button
              v-if="canManage && detail.status === 'pending_payment'"
              type="warning"
              :loading="closing"
              @click="closePending(detail)"
            >
              关闭订单
            </el-button>
            <el-button
              v-if="canManage && detail.status === 'after_sale'"
              type="danger"
              :loading="refunding"
              @click="refund(detail)"
            >
              确认退款
            </el-button>
            <el-button @click="drawerVisible = false">关闭</el-button>
          </div>
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<style scoped>
.order-page { padding-bottom: 20px; }
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}
.eyebrow {
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--admin-text-2);
  margin-bottom: 6px;
}
.page-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 500;
  color: var(--admin-text-1);
}
.page-head .sub {
  margin: 6px 0 0;
  color: var(--admin-text-2);
  font-size: 13px;
}
.head-actions { flex-shrink: 0; }
.summary-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-top: 1px solid var(--admin-border);
  border-bottom: 1px solid var(--admin-border);
  margin-bottom: 16px;
}
.summary-item {
  padding: 14px 16px;
  border-right: 1px solid var(--admin-border);
}
.summary-item:last-child { border-right: none; }
.summary-label {
  display: block;
  font-size: 11px;
  color: var(--admin-text-2);
  margin-bottom: 4px;
}
.summary-item strong {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--admin-text-1);
}
.status-tabs {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  border-bottom: 1px solid var(--admin-border);
  margin-bottom: 14px;
}
.status-tab {
  border: none;
  background: transparent;
  padding: 10px 12px;
  color: var(--admin-text-2);
  font-size: 13px;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  white-space: nowrap;
}
.status-tab span {
  margin-left: 5px;
  font-size: 11px;
  color: var(--admin-text-3);
  font-variant-numeric: tabular-nums;
}
.status-tab.active {
  color: var(--admin-primary);
  border-bottom-color: var(--admin-primary);
}
.status-tab.active span { color: var(--admin-primary); }
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}
.filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.month-chip {
  border: 1px solid var(--admin-border);
  background: var(--admin-surface);
  color: var(--admin-text-2);
  border-radius: 999px;
  padding: 5px 10px;
  font-size: 12px;
  cursor: pointer;
}
.month-chip span { margin-left: 4px; color: var(--admin-primary); }
.user-cell { display: flex; flex-direction: column; line-height: 1.35; }
.user-cell small { color: var(--admin-text-3); font-size: 11px; }
.pagination { margin-top: 14px; justify-content: flex-end; }
.drawer-body { min-height: 200px; }
.detail-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--admin-border);
}
.detail-no { font-family: var(--font-display); font-size: 20px; color: var(--admin-text-1); }
.detail-sub { margin-top: 4px; color: var(--admin-text-2); font-size: 12px; }
.timeline {
  padding: 16px 0 8px;
  border-bottom: 1px solid var(--admin-border);
  margin-bottom: 16px;
}
.timeline-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding-bottom: 12px;
}
.timeline-item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 10px;
  bottom: 0;
  width: 1px;
  background: var(--admin-border);
}
.timeline-dot {
  width: 7px;
  height: 7px;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--admin-primary);
  flex-shrink: 0;
  z-index: 1;
}
.timeline-copy { display: flex; flex-direction: column; gap: 3px; }
.timeline-copy strong { font-size: 13px; font-weight: 600; color: var(--admin-text-1); }
.timeline-copy span { font-size: 12px; color: var(--admin-text-2); }
.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--admin-text-1);
  margin: 18px 0 10px;
}
.item-cell { display: flex; align-items: center; gap: 8px; }
.item-img {
  width: 38px;
  height: 48px;
  border-radius: var(--radius-xs);
  flex-shrink: 0;
}
.logistics-box { margin-top: 2px; }
.logistics-form { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.drawer-footer {
  margin-top: 24px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
@media (max-width: 767px) {
  .page-head { align-items: flex-start; flex-direction: column; }
  .page-head h2 { font-size: 24px; }
  .summary-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .summary-item:nth-child(2) { border-right: none; }
  .summary-item:nth-child(-n + 2) { border-bottom: 1px solid var(--admin-border); }
  .order-table { font-size: 12px; }
  .order-table :deep(.cell) { padding: 0 4px; font-size: 12px; }
  .order-table :deep(.el-table__cell) { padding: 8px 0; }
  .order-table :deep(.el-button) { padding: 0; font-size: 11px; }
  .order-table :deep(.el-button + .el-button) { margin-left: 4px; }
}
</style>
