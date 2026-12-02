<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getAdminLogs } from '@/api/admin'
import { exportCsv } from '@/utils/exportCsv'

const state = reactive({ list: [], total: 0, page: 1, pageSize: 20, action: '', keyword: '' })
const loading = ref(false)

const ACTION_LABELS = {
  create_product: '新增商品', update_product: '更新商品', delete_product: '删除商品',
  update_product_stock: '调整库存',
  create_category: '新增分类', update_category: '更新分类', delete_category: '删除分类',
  create_order: '创建订单', update_order_status: '更新订单状态', refund_order: '订单退款',
  approve_after_sale: '通过售后', reject_after_sale: '拒绝售后',
  issue_invoice: '开具发票',
  create_coupon: '新增优惠券', grant_coupon: '发放优惠券',
  create_seckill: '新增秒杀', update_seckill_status: '秒杀上下架',
  update_review_status: '评价审核', reply_review: '评价回复', approve_review: '通过评价',
  create_topic: '新增专题', update_topic_status: '专题上下架',
  create_article: '新增资讯',
  admin_login: '登录后台',
  update_admin_role: '修改管理员角色'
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

const onExport = () => {
  const headers = ['时间', '管理员', '角色', '操作类型', '操作对象', 'IP', '详情']
  const rows = state.list.map(l => ([
    l.created_at?.replace?.('T', ' ')?.slice(0, 19) || '',
    l.admin_name || '',
    l.admin_id === 1 ? 'admin' : '',
    ACTION_LABELS[l.action] || l.action,
    l.target || '',
    l.ip || '',
    l.detail || ''
  ]))
  exportCsv(headers, rows, `admin-logs-${Date.now()}.csv`)
  ElMessage.success('已导出 CSV')
}

onMounted(loadList)
</script>

<template>
  <div class="admin-logs">
    <div class="page-header">
      <h2>操作日志</h2>
      <el-button type="success" icon="Download" :disabled="!state.list.length" @click="onExport">导出 CSV</el-button>
    </div>

    <!-- 筛选 -->
    <div class="filters">
      <el-input v-model="state.action" placeholder="操作类型（模糊）" clearable style="width: 180px" />
      <el-input v-model="state.keyword" placeholder="关键字（管理员/对象）" clearable style="width: 220px" />
      <el-button type="primary" @click="search">搜索</el-button>
      <el-button @click="reset">重置</el-button>
    </div>

    <el-table :data="state.list" v-loading="loading" stripe style="margin-top: 12px" border>
      <el-table-column prop="created_at" label="时间" width="170">
        <template #default="{ row }">{{ row.created_at?.replace?.('T', ' ')?.slice(0, 19) || row.created_at }}</template>
      </el-table-column>
      <el-table-column prop="admin_name" label="管理员" width="110" />
      <el-table-column prop="action" label="操作类型" width="150">
        <template #default="{ row }">{{ ACTION_LABELS[row.action] || row.action }}</template>
      </el-table-column>
      <el-table-column prop="target" label="操作对象" min-width="140" />
      <el-table-column prop="ip" label="IP" width="130" />
      <el-table-column prop="detail" label="详情" min-width="180">
        <template #default="{ row }">
          <el-tooltip v-if="row.detail" :content="row.detail" placement="top" :show-after="200">
            <span class="detail-text">{{ row.detail.slice(0, 60) }}{{ row.detail.length > 60 ? '…' : '' }}</span>
          </el-tooltip>
          <span v-else class="empty-text">—</span>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      style="margin-top: 12px; justify-content: flex-end"
      background
      layout="total, prev, pager, next, sizes"
      :total="state.total"
      v-model:current-page="state.page"
      v-model:page-size="state.pageSize"
      :page-sizes="[10, 20, 50, 100]"
      @current-change="loadList"
      @size-change="loadList"
    />
  </div>
</template>

<style scoped>
.admin-logs { padding: 16px; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.page-header h2 { font-size: 18px; margin: 0; }
.filters { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.detail-text { color: var(--admin-text-2); font-family: ui-monospace, monospace; font-size: 12px; }
.empty-text { color: var(--admin-text-3); }
</style>
