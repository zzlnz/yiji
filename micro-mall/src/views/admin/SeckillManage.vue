<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getAdminSeckills, addSeckill, updateSeckill, updateSeckillStatus, deleteSeckill, getAdminProducts
} from '@/api/admin'
import { formatPrice } from '@/utils/format'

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
    start_time: row.start_time, end_time: row.end_time,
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
  } catch { row.status = next ? 0 : 1; load() }
}
const onDelete = async row => {
  try {
    await ElMessageBox.confirm(`确定删除「${row.product_name}」的秒杀活动吗？`, '提示', { type: 'warning' })
    await deleteSeckill(row.id)
    ElMessage.success('已删除')
    load()
  } catch { /* 取消 */ }
}
</script>

<template>
  <div class="seckill-manage">
    <div class="page-head">
      <h2>秒杀活动管理</h2>
      <el-button type="primary" @click="openCreate">+ 新增活动</el-button>
    </div>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="搜索商品名称 / 活动ID" clearable style="width:260px" @keyup.enter="query.page=1;load()" />
      <el-button @click="query.page=1;load()">查询</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border stripe>
      <el-table-column label="商品" min-width="220">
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
      <el-table-column label="秒杀价" width="100">
        <template #default="{ row }"><span class="sk-price">¥{{ Number(row.seckill_price).toFixed(2) }}</span></template>
      </el-table-column>
      <el-table-column label="库存/进度" width="180">
        <template #default="{ row }">
          <div>已抢 {{ row.sold }} / {{ row.stock }}</div>
          <div class="bar"><div class="bar-inner" :style="{ width: progress(row) + '%' }"></div></div>
          <div class="muted">剩余 {{ Math.max(Number(row.stock) - Number(row.sold), 0) }} · {{ progress(row) }}%</div>
        </template>
      </el-table-column>
      <el-table-column label="限购" width="80">
        <template #default="{ row }">{{ Number(row.limit_per_user) > 0 ? row.limit_per_user + '件' : '不限' }}</template>
      </el-table-column>
      <el-table-column label="活动时段" min-width="300">
        <template #default="{ row }">
          <div>{{ row.start_time }}</div>
          <div class="muted">至 {{ row.end_time }}</div>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="STATUS_TAG[liveStatus(row)]">{{ STATUS_LABEL[liveStatus(row)] }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="启用" width="80">
        <template #default="{ row }">
          <el-switch :model-value="Number(row.status) === 1" @change="val => onStatusChange(row, val)" />
        </template>
      </el-table-column>
      <el-table-column label="排序" width="70">
        <template #default="{ row }">{{ row.sort }}</template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openEdit(row)">编辑</el-button>
          <el-button size="small" type="danger" @click="onDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      class="pager" background layout="total, prev, pager, next"
      :total="total" :current-page="query.page" :page-size="query.pageSize"
      @current-change="p => { query.page = p; load() }" />

    <el-dialog v-model="showForm" :title="editing ? '编辑秒杀活动' : '新增秒杀活动'" width="560px">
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
.page-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.page-head h2 { margin: 0; font-size: 18px; }
.toolbar { display: flex; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
.prod-cell { display: flex; gap: 10px; align-items: center; }
.prod-img { width: 48px; height: 48px; object-fit: cover; border-radius: 4px; background: #f5f5f5; }
.prod-name { font-weight: 600; }
.muted { color: #999; font-size: 12px; }
.sk-price { color: #ff4d4f; font-weight: 700; }
.bar { height: 6px; background: #ffe0e0; border-radius: 3px; margin: 4px 0; overflow: hidden; }
.bar-inner { height: 100%; background: linear-gradient(90deg, #ff7a45, #ff4d4f); }
.pager { margin-top: 16px; justify-content: flex-end; display: flex; }
.form-tip { font-size: 12px; color: #999; margin-left: 8px; }
</style>
