<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAdminInvoices, issueInvoice } from '@/api/admin'
import { formatPrice, formatTime } from '@/utils/format'

const list = ref([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ keyword: '', status: '', page: 1, pageSize: 10 })

const load = async () => {
  loading.value = true
  try {
    const data = await getAdminInvoices(query)
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}
onMounted(load)

const onSearch = () => {
  query.page = 1
  load()
}
const onPage = p => {
  query.page = p
  load()
}

const STATUS_TEXT = { pending: '待开票', issued: '已开票' }

// 标记开票：模拟开具电子发票并生成文件地址
const onIssue = async row => {
  try {
    await ElMessageBox.confirm(`确认为订单「${row.order_no}」开具发票吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    await issueInvoice(row.id, { status: 'issued' })
    ElMessage.success('已开具发票')
    load()
  } catch (e) {
    ElMessage.error(e.message || '操作失败')
  }
}
</script>

<template>
  <div class="invoice-manage">
    <div class="page-head">
      <h2>发票管理</h2>
    </div>

    <div class="filter-bar">
      <el-input
        v-model="query.keyword"
        placeholder="搜索订单号 / 发票抬头"
        clearable
        style="width: 260px"
        @keyup.enter="onSearch"
        @clear="onSearch"
      />
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 140px" @change="onSearch">
        <el-option label="待开票" value="pending" />
        <el-option label="已开票" value="issued" />
      </el-select>
      <el-button type="primary" @click="onSearch">查询</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border stripe>
      <el-table-column label="订单号" min-width="180" prop="order_no" show-overflow-tooltip />
      <el-table-column label="用户" width="120" prop="userNickname" show-overflow-tooltip />
      <el-table-column label="发票抬头" min-width="180" prop="title" show-overflow-tooltip />
      <el-table-column label="税号" min-width="160" prop="tax_no" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.tax_no">{{ row.tax_no }}</span>
          <span v-else class="muted">—</span>
        </template>
      </el-table-column>
      <el-table-column label="金额" width="110" align="right">
        <template #default="{ row }">{{ formatPrice(row.amount) }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="row.status === 'issued' ? 'success' : 'warning'">{{ STATUS_TEXT[row.status] || row.status }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="申请时间" width="170">
        <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="120" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'pending'" size="small" type="primary" @click="onIssue(row)">标记开票</el-button>
          <span v-else class="muted">已开票</span>
        </template>
      </el-table-column>
    </el-table>

    <div class="pager">
      <el-pagination
        background
        layout="total, prev, pager, next"
        :total="total"
        :page-size="query.pageSize"
        :current-page="query.page"
        @current-change="onPage"
      />
    </div>
  </div>
</template>

<style scoped>
.invoice-manage { padding: 4px; }
.page-head { margin-bottom: 12px; }
.page-head h2 { margin: 0; font-size: 18px; }
.filter-bar { display: flex; gap: 10px; align-items: center; margin-bottom: 12px; flex-wrap: wrap; }
.pager { display: flex; justify-content: flex-end; margin-top: 12px; }
.muted { color: #999; font-size: 12px; }
</style>
