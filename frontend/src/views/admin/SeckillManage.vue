<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import AdminFilterBar from '@/components/admin/AdminFilterBar.vue'
import AdminTableCard from '@/components/admin/AdminTableCard.vue'
import AdminMobileList from '@/components/admin/AdminMobileList.vue'
import {
  getAdminSeckills, addSeckill, updateSeckill, updateSeckillStatus, deleteSeckill, getAdminProducts
} from '@/api/admin'
import { formatPrice, formatTime } from '@/utils/format'

const list = ref([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ keyword: '', page: 1, pageSize: 10 })

const load = async () => {
  loading.value = true
  try {
    const res = await getAdminSeckills({ ...query })
    list.value = res.list || []
    total.value = res.total || 0
  } catch (e) {
    ElMessage.error(e.message || '加载失败')
  } finally {
    loading.value = false
  }
}
onMounted(load)

// 根据时间动态计算活动状态
const liveStatus = row => {
  if (Number(row.status) !== 1) return 'disabled'
  const now = Date.now()
  const s = new Date(row.start_time).getTime()
  const e = new Date(row.end_time).getTime()
  if (now < s) return 'upcoming'
  if (now > e) return 'ended'
  return 'active'
}
const STATUS_LABEL = { active: '进行中', upcoming: '即将开始', ended: '已结束', disabled: '已停用' }
const STATUS_TAG = { active: 'danger', upcoming: 'warning', ended: 'info', disabled: 'info' }
const progress = row => {
  const stock = Number(row.stock) || 0
  if (!stock) return 0
  return Math.min(100, Math.round((Number(row.sold) / stock) * 100))
}

// ---------- 商品远程搜索 ----------
const productOptions = ref([])
const productLoading = ref(false)
const searchProducts = async kw => {
  if (!kw) { productOptions.value = []; return }
  productLoading.value = true
  try {
    const res = await getAdminProducts({ keyword: kw, page: 1, pageSize: 20 })
    productOptions.value = res.list || []
  } finally {
    productLoading.value = false
  }
}

// ---------- 新增 / 编辑 ----------
const showForm = ref(false)
const editing = ref(null)
const form = reactive({
  product_id: null, seckill_price: '', stock: 0, limit_per_user: 1,
  start_time: '', end_time: '', sort: 0, status: 1
})
const resetForm = () => {
  Object.assign(form, {
    product_id: null, seckill_price: '', stock: 0, limit_per_user: 1,
    start_time: '', end_time: '', sort: 0, status: 1
  })
  productOptions.value = []
}
const openCreate = () => { editing.value = null; resetForm(); showForm.value = true }
const openEdit = row => {
  editing.value = row
  Object.assign(form, {
    product_id: row.product_id, seckill_price: Number(row.seckill_price),
    stock: Number(row.stock), limit_per_user: Number(row.limit_per_user),
    start_time: formatTime(row.start_time, true), end_time: formatTime(row.end_time, true),
    sort: Number(row.sort), status: Number(row.status)
  })
  // 回填商品选项，使 el-select 能显示名称
  productOptions.value = [{ id: row.product_id, name: row.product_name, image: row.product_image, price: row.product_price }]
  showForm.value = true
}
const submitForm = async () => {
  if (!form.product_id) return ElMessage.warning('请选择商品')
  if (!form.seckill_price || Number(form.seckill_price) <= 0) return ElMessage.warning('请填写有效的秒杀价')
  if (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0) return ElMessage.warning('库存需为非负整数')
  if (!form.start_time || !form.end_time) return ElMessage.warning('请选择开始与结束时间')
  try {
    const payload = { ...form }
    if (editing.value) await updateSeckill(editing.value.id, payload)
    else await addSeckill(payload)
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
    await updateSeckillStatus(row.id, next)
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
    await ElMessageBox.confirm(`确定删除「${row.product_name}」的秒杀活动吗？`, '提示', { type: 'warning' })
  } catch { return }
  try {
    await deleteSeckill(row.id)
    ElMessage.success('已删除')
    load()
  } catch (e) { ElMessage.error(e.message || '删除失败') }
}
</script>

<template>
  <div class="seckill-manage">
    <AdminPageHeader
      eyebrow="MARKETING / 05"
      title="秒杀活动管理"
      subtitle="活动时段、秒杀库存与进度、上下架状态，集中处理。"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">+ 新增活动</el-button>
      </template>
    </AdminPageHeader>

    <AdminFilterBar>
      <template #primary>
        <el-input v-model="query.keyword" aria-label="搜索商品名称或活动 ID" placeholder="搜索商品名称 / 活动ID" clearable style="width:260px" @keyup.enter="query.page=1;load()" />
      </template>
      <template #actions>
        <el-button type="primary" @click="query.page=1;load()">查询</el-button>
      </template>
    </AdminFilterBar>

    <AdminTableCard :loading="loading">
      <el-table :data="list" stripe class="admin-desktop-table">
      <el-table-column label="商品" min-width="200">
        <template #default="{ row }">
          <div class="prod-cell">
            <img v-if="row.product_image" :src="row.product_image" class="prod-img" />
            <div class="prod-info">
              <div class="prod-name">{{ row.product_name }}</div>
              <div class="muted">ID {{ row.product_id }} · 原价 ¥{{ Number(row.product_price).toFixed(2) }}</div>
            </div>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="秒杀价" width="90">
        <template #default="{ row }"><span class="sk-price">¥{{ Number(row.seckill_price).toFixed(2) }}</span></template>
      </el-table-column>
      <el-table-column label="库存/进度" width="160">
        <template #default="{ row }">
          <div>已抢 {{ row.sold }} / {{ row.stock }}</div>
          <div class="bar"><div class="bar-inner" :style="{ width: progress(row) + '%' }"></div></div>
          <div class="muted">剩余 {{ Math.max(Number(row.stock) - Number(row.sold), 0) }} · {{ progress(row) }}%</div>
        </template>
      </el-table-column>
      <el-table-column label="限购" width="70">
        <template #default="{ row }">{{ Number(row.limit_per_user) > 0 ? row.limit_per_user + '件' : '不限' }}</template>
      </el-table-column>
      <el-table-column label="活动时段" min-width="220">
        <template #default="{ row }">
          <div>{{ formatTime(row.start_time) }}</div>
          <div class="muted">至 {{ formatTime(row.end_time) }}</div>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="150">
        <template #default="{ row }">
          <div class="status-cell">
            <el-tag :type="STATUS_TAG[liveStatus(row)]">{{ STATUS_LABEL[liveStatus(row)] }}</el-tag>
            <el-switch :model-value="Number(row.status) === 1" :aria-label="`启用秒杀活动 ${row.product_name}`" @change="val => onStatusChange(row, val)" />
          </div>
        </template>
      </el-table-column>
      <el-table-column label="排序" width="60" align="center">
        <template #default="{ row }">{{ row.sort }}</template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openEdit(row)">编辑</el-button>
          <el-button size="small" type="danger" @click="onDelete(row)">删除</el-button>
        </template>
      </el-table-column>
      </el-table>


      <AdminMobileList :loading="loading" :empty="!list.length" empty-text="暂无秒杀活动">
        <article v-for="row in list" :key="row.id" class="admin-mobile-card">
          <div class="amc-head">
            <div class="amc-prod">
              <img v-if="row.product_image" :src="row.product_image" class="amc-prod-img" alt="" />
              <div class="amc-prod-body">
                <div class="amc-title">{{ row.product_name }}</div>
                <div class="amc-sub">ID {{ row.product_id }} · 原价 ¥{{ Number(row.product_price).toFixed(2) }}</div>
              </div>
            </div>
            <el-tag :type="STATUS_TAG[liveStatus(row)]" size="small">{{ STATUS_LABEL[liveStatus(row)] }}</el-tag>
          </div>
          <div class="amc-grid">
            <div class="amc-field">
              <span class="amc-label">秒杀价</span>
              <span class="amc-value" style="color: var(--admin-primary); font-weight: 700">¥{{ Number(row.seckill_price).toFixed(2) }}</span>
            </div>
            <div class="amc-field">
              <span class="amc-label">限购</span>
              <span class="amc-value">{{ Number(row.limit_per_user) > 0 ? row.limit_per_user + ' 件' : '不限' }}</span>
            </div>
            <div class="amc-field amc-field--wide">
              <span class="amc-label">库存 / 进度</span>
              <span class="amc-value">已抢 {{ row.sold }} / {{ row.stock }} · 剩余 {{ Math.max(Number(row.stock) - Number(row.sold), 0) }} · {{ progress(row) }}%</span>
              <div class="amc-bar"><i :style="{ width: progress(row) + '%' }"></i></div>
            </div>
            <div class="amc-field amc-field--wide">
              <span class="amc-label">活动时段</span>
              <span class="amc-value amc-value--muted">{{ formatTime(row.start_time) }} 至 {{ formatTime(row.end_time) }}</span>
            </div>
          </div>
          <div class="amc-foot">
            <div class="amc-status-row">
              <el-switch :model-value="Number(row.status) === 1" :aria-label="`启用秒杀活动 ${row.product_name}`" @change="val => onStatusChange(row, val)" />
              <span class="amc-sub">{{ Number(row.status) === 1 ? '已启用' : '已停用' }}</span>
            </div>
            <div class="amc-actions">
              <el-button size="small" @click="openEdit(row)">编辑</el-button>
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

    <el-dialog v-model="showForm" class="admin-scroll-dialog" :title="editing ? '编辑秒杀活动' : '新增秒杀活动'" width="560px" top="6vh">
      <el-form :model="form" label-width="100px">
        <el-form-item label="选择商品">
          <el-select
            v-model="form.product_id" filterable remote reserve-keyword
            placeholder="输入商品名称搜索" style="width:100%"
            :remote-method="searchProducts" :loading="productLoading"
          >
            <el-option v-for="p in productOptions" :key="p.id" :label="`${p.name}（原价 ¥${Number(p.price).toFixed(2)}）`" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="秒杀价">
          <el-input-number v-model="form.seckill_price" :min="0.01" :precision="2" :step="1" style="width:100%" />
        </el-form-item>
        <el-form-item label="秒杀库存">
          <el-input-number v-model="form.stock" :min="0" :step="10" style="width:100%" />
          <span class="form-tip">独立于商品库存，仅扣减此处数量</span>
        </el-form-item>
        <el-form-item label="每人限购">
          <el-input-number v-model="form.limit_per_user" :min="0" :max="99" style="width:100%" />
          <span class="form-tip">0 表示不限</span>
        </el-form-item>
        <el-form-item label="开始时间">
          <el-date-picker v-model="form.start_time" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" style="width:100%" />
        </el-form-item>
        <el-form-item label="结束时间">
          <el-date-picker v-model="form.end_time" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" style="width:100%" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="9999" style="width:100%" />
          <span class="form-tip">数值越大越靠前</span>
        </el-form-item>
        <el-form-item label="启用"><el-switch v-model="form.status" :active-value="1" :inactive-value="0" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showForm=false">取消</el-button>
        <el-button type="primary" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.seckill-manage { padding: 4px; }
.prod-cell { display: flex; gap: 10px; align-items: center; }
.prod-img { width: 48px; height: 48px; object-fit: cover; border-radius: var(--radius-xs); background: var(--admin-fill); }
.prod-name { font-weight: 600; }
.status-cell { display: flex; align-items: center; gap: 8px; }
.muted { color: var(--admin-text-3); font-size: 12px; }
.sk-price { color: var(--admin-primary); font-weight: 700; }
.bar { height: 6px; background: var(--admin-fill); border-radius: 3px; margin: 4px 0; overflow: hidden; }
.bar-inner { height: 100%; background: linear-gradient(90deg, var(--admin-warning), var(--admin-primary)); }
.form-tip { font-size: 12px; color: var(--admin-text-3); margin-left: 8px; }
</style>
