<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAdminAfterSales, getAdminAfterSale, approveAfterSale, rejectAfterSale } from '@/api/admin'
import { formatPrice, formatTime, afterSaleStatusText, afterSaleTypeText } from '@/utils/format'

const loading = ref(false)
const rows = ref([])
const filterStatus = ref('')
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)

const statusOptions = [
  { value: '', label: '全部状态' },
  { value: 'processing', label: '审核中' },
  { value: 'approved', label: '退款中' },
  { value: 'completed', label: '已完成' },
  { value: 'rejected', label: '已拒绝' }
]
const tagType = {
  processing: 'warning',
  approved: 'primary',
  completed: 'success',
  rejected: 'info'
}

const load = async () => {
  loading.value = true
  try {
    const data = await getAdminAfterSales({
      status: filterStatus.value || undefined,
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
const onSearch = () => { page.value = 1; load() }
const onSizeChange = () => { page.value = 1; load() }

/* ---------- 详情抽屉 ---------- */
const drawerVisible = ref(false)
const drawerSize = ref('560px')
const detail = ref(null)
const proofImages = computed(() => {
  const raw = detail.value?.images
  if (Array.isArray(raw)) return raw.filter(Boolean)
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr.filter(Boolean) : []
  } catch {
    return [String(raw)].filter(Boolean)
  }
})

const timelineSteps = computed(() => {
  const d = detail.value
  if (!d) return []
  const steps = [{ label: '提交售后申请', time: d.created_at, note: afterSaleTypeText[d.type] || d.type }]
  if (d.status === 'processing') steps.push({ label: '等待审核', time: '', note: '客服/运营处理中' })
  if (d.handled_at) {
    steps.push({
      label: d.status === 'rejected' ? '审核拒绝' : '退款完成',
      time: d.handled_at,
      note: d.status === 'rejected' ? (d.reject_reason || '') : (d.admin_remark || '')
    })
  }
  return steps
})

const openDetail = async row => {
  try {
    detail.value = await getAdminAfterSale(row.id)
    drawerSize.value = window.innerWidth < 768 ? '100%' : '560px'
    drawerVisible.value = true
  } catch (e) {
    ElMessage.error(e.message)
  }
}

/* ---------- 审核通过 ---------- */
const approveDlg = ref(false)
const approveForm = reactive({ refundAmount: 0, remark: '' })
const approveTarget = ref(null)
const submitting = ref(false)

const openApprove = row => {
  approveTarget.value = row
  approveForm.refundAmount = Number(row.refund_amount) || 0
  approveForm.remark = ''
  approveDlg.value = true
}
const submitApprove = async () => {
  const amt = Number(approveForm.refundAmount)
  if (!Number.isFinite(amt) || amt <= 0) return ElMessage.warning('请输入有效的退款金额')
  submitting.value = true
  try {
    await approveAfterSale(approveTarget.value.id, {
      refundAmount: amt,
      remark: approveForm.remark
    })
    ElMessage.success('审核通过，退款已完成')
    approveDlg.value = false
    load()
    if (drawerVisible.value && detail.value?.id === approveTarget.value.id) {
      detail.value = await getAdminAfterSale(approveTarget.value.id)
    }
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    submitting.value = false
  }
}

/* ---------- 拒绝 ---------- */
const openReject = async row => {
  let reason
  try {
    const res = await ElMessageBox.prompt('请填写拒绝原因', '拒绝售后申请', {
      confirmButtonText: '确认拒绝',
      cancelButtonText: '取消',
      inputPlaceholder: '如：商品已使用/超出售后期等',
      inputValidator: v => !!String(v || '').trim() || '请填写拒绝原因'
    })
    reason = res.value
  } catch { return }
  try {
    await rejectAfterSale(row.id, { rejectReason: reason })
    ElMessage.success('已拒绝，订单状态已恢复')
    load()
    if (drawerVisible.value && detail.value?.id === row.id) {
      detail.value = await getAdminAfterSale(row.id)
    }
  } catch (e) {
    ElMessage.error(e.message)
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="eyebrow">SERVICE / 04</div>
        <h2>售后管理</h2>
        <p class="sub">查看用户凭证，完成退款或拒绝；拒绝原因会同步给用户。</p>
      </div>
    </div>

    <div class="toolbar">
      <div class="filters">
        <el-select v-model="filterStatus" placeholder="全部状态" clearable style="width: 150px" @change="onSearch">
          <el-option v-for="s in statusOptions" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button @click="filterStatus = ''; onSearch()">重置</el-button>
      </div>
    </div>

    <el-table v-loading="loading" :data="rows" border>
      <el-table-column label="售后单号" width="100">
        <template #default="{ row }">#{{ row.id }}</template>
      </el-table-column>
      <el-table-column prop="userNickname" label="用户" width="100" />
      <el-table-column prop="order_no" label="订单号" width="170" />
      <el-table-column label="类型" width="90">
        <template #default="{ row }">{{ afterSaleTypeText[row.type] || row.type }}</template>
      </el-table-column>
      <el-table-column label="退款金额" width="110">
        <template #default="{ row }">
          <span class="amount">{{ formatPrice(row.refund_amount) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="订单金额" width="100">
        <template #default="{ row }">{{ row.order_amount != null ? formatPrice(row.order_amount) : '—' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="tagType[row.status]" size="small">{{ afterSaleStatusText[row.status] || row.status }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="申请时间" width="150">
        <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row)">详情</el-button>
          <template v-if="row.status === 'processing'">
            <el-button link type="success" @click="openApprove(row)">通过</el-button>
            <el-button link type="danger" @click="openReject(row)">拒绝</el-button>
          </template>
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

    <!-- 详情抽屉 -->
    <el-drawer v-model="drawerVisible" title="售后详情" :size="drawerSize">
      <template v-if="detail">
        <div class="detail-top">
          <div>
            <div class="detail-no">售后单 #{{ detail.id }}</div>
            <div class="detail-sub">{{ formatTime(detail.created_at) }}</div>
          </div>
          <el-tag :type="tagType[detail.status]" effect="light">{{ afterSaleStatusText[detail.status] }}</el-tag>
        </div>

        <div class="timeline">
          <div v-for="(step, i) in timelineSteps" :key="i" class="timeline-item">
            <span class="timeline-dot"></span>
            <div class="timeline-copy">
              <strong>{{ step.label }}</strong>
              <span>{{ step.time ? formatTime(step.time) : '—' }}{{ step.note ? ` · ${step.note}` : '' }}</span>
            </div>
          </div>
        </div>

        <el-descriptions :column="1" border>
          <el-descriptions-item label="售后单号">#{{ detail.id }}</el-descriptions-item>
          <el-descriptions-item label="用户">
            {{ detail.userNickname }}{{ detail.userPhone ? `（${detail.userPhone}）` : '' }}
          </el-descriptions-item>
          <el-descriptions-item label="订单号">{{ detail.order_no }}</el-descriptions-item>
          <el-descriptions-item label="售后类型">{{ afterSaleTypeText[detail.type] || detail.type }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="tagType[detail.status]" size="small">{{ afterSaleStatusText[detail.status] }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="申请退款金额">
            <span class="amount">{{ formatPrice(detail.refund_amount) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="订单金额">
            {{ detail.order_amount != null ? formatPrice(detail.order_amount) : '—' }}
          </el-descriptions-item>
          <el-descriptions-item label="收货人">{{ detail.receiver }} {{ detail.address }}</el-descriptions-item>
          <el-descriptions-item label="申请时间">{{ formatTime(detail.created_at) }}</el-descriptions-item>
          <el-descriptions-item v-if="detail.handled_at" label="处理时间">{{ formatTime(detail.handled_at) }}</el-descriptions-item>
          <el-descriptions-item label="售后原因">{{ detail.reason }}</el-descriptions-item>
          <el-descriptions-item v-if="detail.admin_remark" label="商家备注">{{ detail.admin_remark }}</el-descriptions-item>
          <el-descriptions-item v-if="detail.reject_reason" label="拒绝原因">{{ detail.reject_reason }}</el-descriptions-item>
        </el-descriptions>

        <div v-if="proofImages.length" class="proof-block">
          <div class="d-title">用户凭证</div>
          <div class="proof-grid">
            <el-image
              v-for="(img, i) in proofImages"
              :key="i"
              :src="img"
              :preview-src-list="proofImages"
              :initial-index="i"
              fit="cover"
              class="proof-img"
            />
          </div>
        </div>

        <div v-if="detail.items?.length" class="detail-goods">
          <div class="d-title">订单商品</div>
          <div v-for="it in detail.items" :key="it.id" class="g-row">
            <img :src="it.image" />
            <span class="g-name">{{ it.product_name }}</span>
            <span class="g-qty">x{{ it.quantity }}</span>
            <span class="g-price">{{ formatPrice(it.price) }}</span>
          </div>
        </div>

        <div v-if="detail.status === 'processing'" class="detail-actions">
          <el-button type="success" @click="openApprove(detail)">审核通过</el-button>
          <el-button type="danger" @click="openReject(detail)">拒绝</el-button>
        </div>
      </template>
    </el-drawer>

    <!-- 审核通过弹窗 -->
    <el-dialog v-model="approveDlg" title="审核通过并退款" width="420px">
      <el-form label-width="90px">
        <el-form-item label="退款金额">
          <el-input-number
            v-model="approveForm.refundAmount"
            :min="0.01"
            :max="Number(approveTarget?.order_amount || approveTarget?.refund_amount) || 99999"
            :precision="2"
            :step="1"
            style="width: 100%"
          />
          <div class="tip">原订单金额：{{ approveTarget ? formatPrice(approveTarget.order_amount ?? approveTarget.refund_amount) : '—' }}，退款不超过订单总额</div>
        </el-form-item>
        <el-form-item label="处理备注">
          <el-input v-model="approveForm.remark" type="textarea" :rows="2" maxlength="255" show-word-limit placeholder="选填，将展示给用户" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="approveDlg = false">取消</el-button>
        <el-button type="success" :loading="submitting" @click="submitApprove">确认通过并退款</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 16px;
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
.toolbar {
  margin-bottom: 12px;
}
.filters {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
.pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
.amount {
  color: var(--brand);
  font-weight: 600;
}
.detail-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--admin-border);
}
.detail-no { font-family: var(--font-display); font-size: 20px; color: var(--admin-text-1); }
.detail-sub { margin-top: 4px; font-size: 12px; color: var(--admin-text-2); }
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
.proof-block { margin-top: 18px; }
.proof-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.proof-img {
  width: 100%;
  aspect-ratio: 1;
  border-radius: var(--radius-xs);
  border: 1px solid var(--admin-border);
  cursor: pointer;
}
.detail-goods {
  margin-top: 16px;
}
.d-title {
  font-weight: 600;
  margin-bottom: 8px;
}
.g-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--admin-border);
}
.g-row img {
  width: 40px;
  height: 40px;
  border-radius: 4px;
  object-fit: cover;
}
.g-name {
  flex: 1;
  font-size: 13px;
}
.g-qty {
  font-size: 12px;
  color: var(--admin-text-2);
}
.g-price {
  font-size: 13px;
}
.detail-actions {
  margin-top: 20px;
  display: flex;
  gap: 10px;
  justify-content: center;
}
.tip {
  font-size: 12px;
  color: var(--admin-text-2);
  margin-top: 4px;
}
</style>
