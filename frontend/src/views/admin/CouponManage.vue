<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import AdminFilterBar from '@/components/admin/AdminFilterBar.vue'
import AdminTableCard from '@/components/admin/AdminTableCard.vue'
import AdminMobileList from '@/components/admin/AdminMobileList.vue'
import {
  getAdminCoupons, addCoupon, updateCoupon, updateCouponStatus, deleteCoupon, grantCoupon, getAdminCategories
} from '@/api/admin'

const TYPE_OPTIONS = [
  { value: 'full_reduction', label: '满减券' },
  { value: 'discount', label: '折扣券' },
  { value: 'no_threshold', label: '无门槛券' },
  { value: 'category', label: '品类券' },
  { value: 'new_user', label: '新人券' }
]
const typeLabel = t => TYPE_OPTIONS.find(o => o.value === t)?.label || t
const typeTagType = t => ({
  full_reduction: 'warning', discount: 'success', no_threshold: 'primary',
  category: 'info', new_user: 'danger'
}[t] || '')

const list = ref([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ type: '', keyword: '', page: 1, pageSize: 10 })

const categories = ref([])
const loadCategories = async () => {
  try {
    const all = await getAdminCategories()
    // 只保留一级与二级分类供选择（含 id/name/parent_id）
    categories.value = all || []
  } catch { /* 忽略 */ }
}

const load = async () => {
  loading.value = true
  try {
    const res = await getAdminCoupons({ ...query })
    list.value = res.list || []
    total.value = res.total || 0
  } catch (e) {
    ElMessage.error(e.message || '加载失败')
  } finally {
    loading.value = false
  }
}
onMounted(() => { loadCategories(); load() })

const catName = id => {
  const c = categories.value.find(x => x.id === id)
  return c ? c.name : (id ? `分类#${id}` : '-')
}

// ---------- 新增 / 编辑 ----------
const showForm = ref(false)
const editing = ref(null)
const form = reactive({
  name: '', type: 'full_reduction', amount: '', discount: '', min_amount: '',
  category_id: null, valid_days: 7, points_cost: 0, status: 1,
  total_count: 0, per_user_limit: 1, description: ''
})
const isDiscount = computed(() => form.type === 'discount')
const isCategory = computed(() => form.type === 'category')

const resetForm = () => {
  Object.assign(form, {
    name: '', type: 'full_reduction', amount: '', discount: '', min_amount: '',
    category_id: null, valid_days: 7, points_cost: 0, status: 1,
    total_count: 0, per_user_limit: 1, description: ''
  })
}
const openCreate = () => { editing.value = null; resetForm(); showForm.value = true }
const openEdit = row => {
  editing.value = row
  Object.assign(form, {
    name: row.name, type: row.type,
    amount: row.type === 'discount' ? '' : Number(row.amount),
    discount: row.discount ? Number(row.discount) : '',
    min_amount: Number(row.min_amount), category_id: row.category_id || null,
    valid_days: Number(row.valid_days), points_cost: Number(row.points_cost),
    status: Number(row.status), total_count: Number(row.total_count),
    per_user_limit: Number(row.per_user_limit), description: row.description || ''
  })
  showForm.value = true
}
const submitForm = async () => {
  if (!form.name.trim()) return ElMessage.warning('请填写券名称')
  if (form.type !== 'discount' && (!form.amount || Number(form.amount) <= 0)) return ElMessage.warning('请填写优惠金额')
  if (form.type === 'discount' && (!form.discount || Number(form.discount) <= 0 || Number(form.discount) >= 1)) {
    return ElMessage.warning('折扣率需在 0~1 之间（如 0.8 表示 8 折）')
  }
  try {
    const payload = { ...form }
    if (editing.value) await updateCoupon(editing.value.id, payload)
    else await addCoupon(payload)
    ElMessage.success(editing.value ? '已更新' : '已创建')
    showForm.value = false
    load()
  } catch (e) { ElMessage.error(e.message || '操作失败') }
}

// ---------- 状态 / 删除 ----------
const onStatusChange = async (row, val) => {
  const next = val ? 1 : 0
  row.status = next
  try {
    await updateCouponStatus(row.id, next)
    ElMessage.success(next ? '已启用' : '已停用')
    load()
  } catch (e) {
    row.status = next ? 0 : 1
    ElMessage.error(e.message || '操作失败')
    load()
  }
}
const onDelete = async row => {
  try {
    await ElMessageBox.confirm(`确定删除优惠券「${row.name}」吗？`, '提示', { type: 'warning' })
  } catch { return }
  try {
    await deleteCoupon(row.id)
    ElMessage.success('已删除')
    load()
  } catch (e) { ElMessage.error(e.message || '删除失败') }
}

// ---------- 发放 ----------
const showGrant = ref(false)
const grantRow = ref(null)
const grantForm = reactive({ username: '', toAll: false })
const openGrant = row => { grantRow.value = row; grantForm.username = ''; grantForm.toAll = false; showGrant.value = true }
const doGrant = async () => {
  if (!grantForm.toAll && !grantForm.username.trim()) return ElMessage.warning('请输入用户名或勾选批量发放')
  try {
    const payload = grantForm.toAll ? { toAll: true } : { username: grantForm.username.trim() }
    const res = await grantCoupon(grantRow.value.id, payload)
    ElMessage.success(`发放完成：成功 ${res.granted} 张（目标 ${res.total} 人）`)
    showGrant.value = false
    load()
  } catch (e) { ElMessage.error(e.message || '发放失败') }
}
</script>

<template>
  <div class="coupon-manage">
    <AdminPageHeader
      eyebrow="MARKETING / 05"
      title="优惠券管理"
      subtitle="券类型、门槛、有效期与领取进度，在一张表里看全。"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">+ 新增优惠券</el-button>
      </template>
    </AdminPageHeader>

    <AdminFilterBar :more-count="1">
      <template #primary>
        <el-input v-model="query.keyword" aria-label="搜索券名称" placeholder="搜索券名称" clearable style="width:220px" @keyup.enter="query.page=1;load()" />
      </template>
      <template #more>
        <el-select v-model="query.type" placeholder="券类型" clearable style="width:140px" @change="query.page=1;load()">
          <el-option v-for="t in TYPE_OPTIONS" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
      </template>
      <template #actions>
        <el-button type="primary" @click="query.page=1;load()">查询</el-button>
      </template>
    </AdminFilterBar>

    <AdminTableCard :loading="loading">
      <el-table :data="list" stripe class="admin-desktop-table">
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column label="名称" min-width="160">
        <template #default="{ row }">
          <div class="c-name">{{ row.name }}</div>
          <div class="c-desc" v-if="row.description">{{ row.description }}</div>
        </template>
      </el-table-column>
      <el-table-column label="类型" width="100">
        <template #default="{ row }">
          <el-tag :type="typeTagType(row.type)">{{ typeLabel(row.type) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="优惠" width="110">
        <template #default="{ row }">
          <span v-if="row.type === 'discount'">{{ (Number(row.discount) * 10).toFixed(1) }}折</span>
          <span v-else>¥{{ Number(row.amount).toFixed(0) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="门槛" width="100">
        <template #default="{ row }">{{ Number(row.min_amount) > 0 ? `满${Number(row.min_amount)}` : '无门槛' }}</template>
      </el-table-column>
      <el-table-column label="限用分类" width="120">
        <template #default="{ row }">{{ row.type === 'category' ? catName(row.category_id) : '全场' }}</template>
      </el-table-column>
      <el-table-column prop="valid_days" label="有效期" width="80">
        <template #default="{ row }">{{ row.valid_days }}天</template>
      </el-table-column>
      <el-table-column label="领取/使用" width="110">
        <template #default="{ row }">
          <div>已领 {{ row.received_total }} / {{ row.total_count > 0 ? row.total_count : '∞' }}</div>
          <div class="muted">已用 {{ row.used_total }}</div>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="80">
        <template #default="{ row }">
          <el-switch :model-value="row.status === 1" :aria-label="`启用优惠券 ${row.name}`" @change="val => onStatusChange(row, val)" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="210" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openEdit(row)">编辑</el-button>
          <el-button size="small" type="success" @click="openGrant(row)">发放</el-button>
          <el-button size="small" type="danger" @click="onDelete(row)">删除</el-button>
        </template>
      </el-table-column>
      </el-table>


      <AdminMobileList :loading="loading" :empty="!list.length" empty-text="暂无优惠券">
        <article v-for="row in list" :key="row.id" class="admin-mobile-card">
          <div class="amc-head">
            <div>
              <div class="amc-title">{{ row.name }}</div>
              <div v-if="row.description" class="amc-sub">{{ row.description }}</div>
            </div>
            <el-tag :type="typeTagType(row.type)" size="small">{{ typeLabel(row.type) }}</el-tag>
          </div>
          <div class="amc-grid">
            <div class="amc-field">
              <span class="amc-label">优惠</span>
              <span class="amc-value">{{ row.type === 'discount' ? (Number(row.discount) * 10).toFixed(1) + '折' : '¥' + Number(row.amount).toFixed(0) }}</span>
            </div>
            <div class="amc-field">
              <span class="amc-label">门槛</span>
              <span class="amc-value">{{ Number(row.min_amount) > 0 ? `满${Number(row.min_amount)}` : '无门槛' }}</span>
            </div>
            <div class="amc-field">
              <span class="amc-label">有效期</span>
              <span class="amc-value">{{ row.valid_days }} 天</span>
            </div>
            <div class="amc-field">
              <span class="amc-label">限用分类</span>
              <span class="amc-value">{{ row.type === 'category' ? catName(row.category_id) : '全场' }}</span>
            </div>
            <div class="amc-field amc-field--wide">
              <span class="amc-label">领取 / 使用</span>
              <span class="amc-value">已领 {{ row.received_total }} / {{ row.total_count > 0 ? row.total_count : '∞' }} · 已用 {{ row.used_total }}</span>
            </div>
          </div>
          <div class="amc-foot">
            <div class="amc-status-row">
              <el-switch :model-value="row.status === 1" :aria-label="`启用优惠券 ${row.name}`" @change="val => onStatusChange(row, val)" />
              <span class="amc-sub">{{ row.status === 1 ? '已启用' : '已停用' }}</span>
            </div>
            <div class="amc-actions">
              <el-button size="small" @click="openEdit(row)">编辑</el-button>
              <el-button size="small" type="success" @click="openGrant(row)">发放</el-button>
              <el-button size="small" type="danger" @click="onDelete(row)">删除</el-button>
            </div>
          </div>
        </article>
      </AdminMobileList>

      <template #footer>
        <el-pagination
          background layout="total, prev, pager, next"
          :total="total" :current-page="query.page" :page-size="query.pageSize"
          @current-change="p => { query.page = p; load() }" />
      </template>
    </AdminTableCard>

    <!-- 新增/编辑弹窗 -->
    <el-dialog v-model="showForm" class="admin-scroll-dialog" :title="editing ? '编辑优惠券' : '新增优惠券'" width="560px" top="6vh">
      <el-form :model="form" label-width="100px">
        <el-form-item label="券名称"><el-input v-model="form.name" placeholder="如：满99减10" /></el-form-item>
        <el-form-item label="券类型">
          <el-select v-model="form.type" style="width:100%">
            <el-option v-for="t in TYPE_OPTIONS" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="!isDiscount" label="优惠金额">
          <el-input-number v-model="form.amount" :min="0" :precision="2" :step="1" style="width:100%" />
        </el-form-item>
        <el-form-item v-if="isDiscount" label="折扣率">
          <el-input-number v-model="form.discount" :min="0.01" :max="0.99" :precision="2" :step="0.05" style="width:100%" />
          <div class="form-tip">0.8 表示 8 折（0~1 之间）</div>
        </el-form-item>
        <el-form-item label="使用门槛">
          <el-input-number v-model="form.min_amount" :min="0" :precision="2" :step="10" style="width:100%" />
          <div class="form-tip">0 表示无门槛</div>
        </el-form-item>
        <el-form-item v-if="isCategory" label="限用分类">
          <el-select v-model="form.category_id" placeholder="选择分类" style="width:100%">
            <el-option v-for="c in categories" :key="c.id" :label="`${c.level === 1 ? '' : '　'}${c.name}`" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="有效期">
          <el-input-number v-model="form.valid_days" :min="1" :max="3650" style="width:100%" />
          <span class="form-tip">天（领取后有效）</span>
        </el-form-item>
        <el-form-item label="积分成本">
          <el-input-number v-model="form.points_cost" :min="0" :step="50" style="width:100%" />
          <span class="form-tip">0 表示可在领券中心免费领取，>0 表示积分商城兑换</span>
        </el-form-item>
        <el-form-item label="每人限领">
          <el-input-number v-model="form.per_user_limit" :min="0" :max="999" style="width:100%" />
          <span class="form-tip">0 表示不限</span>
        </el-form-item>
        <el-form-item label="发放总量">
          <el-input-number v-model="form.total_count" :min="0" :step="10" style="width:100%" />
          <span class="form-tip">0 表示不限量</span>
        </el-form-item>
        <el-form-item label="启用"><el-switch v-model="form.status" :active-value="1" :inactive-value="0" /></el-form-item>
        <el-form-item label="描述"><el-input v-model="form.description" type="textarea" :rows="2" maxlength="200" show-word-limit /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showForm=false">取消</el-button>
        <el-button type="primary" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <!-- 发放弹窗 -->
    <el-dialog v-model="showGrant" class="admin-scroll-dialog" title="发放优惠券" width="420px" top="6vh">
      <p v-if="grantRow" class="grant-info">发放「{{ grantRow.name }}」</p>
      <el-form label-width="100px">
        <el-form-item label="发放给用户">
          <el-input v-model="grantForm.username" placeholder="输入用户名/昵称" :disabled="grantForm.toAll" />
        </el-form-item>
        <el-form-item label="批量发放">
          <el-checkbox v-model="grantForm.toAll">发放给所有启用用户（跳过已领满者）</el-checkbox>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showGrant=false">取消</el-button>
        <el-button type="primary" @click="doGrant">确认发放</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.coupon-manage { padding: 4px; }
.c-name { font-weight: 600; }
.c-desc { font-size: 12px; color: var(--admin-text-3); margin-top: 2px; }
.muted { color: var(--admin-text-3); font-size: 12px; }
.form-tip { font-size: 12px; color: var(--admin-text-3); margin-left: 8px; }
.grant-info { background: var(--admin-fill); padding: 8px 12px; border-radius: var(--radius-xs); }
</style>
