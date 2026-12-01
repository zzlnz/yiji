<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAdminOrders, getAdminOrder, refundOrder } from '@/api/admin'
import { formatPrice, formatTime, orderStatusText } from '@/utils/format'

const route = useRoute()
const loading = ref(false)
const rows = ref([])
const filter = reactive({ status: '', keyword: '', month: '' })
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)

const statusOptions = Object.entries(orderStatusText).map(([value, label]) => ({ value, label }))
const statusTagType = {
  pending_payment: 'warning',
  pending_receipt: 'primary',
  pending_review: 'success',
  completed: 'info',
  cancelled: 'info',
  after_sale: 'danger'
}

const load = async () => {
  loading.value = true
  try {
    const data = await getAdminOrders({
      status: filter.status || undefined,
      keyword: filter.keyword || undefined,
      month: filter.month || undefined,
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
}

const resetFilter = () => {
  filter.status = ''
  filter.keyword = ''
  filter.month = ''
  search()
}

const onSizeChange = () => {
  page.value = 1
  load()
}

onMounted(() => {
  if (route.query.month) filter.month = String(route.query.month)
  if (route.query.status) filter.status = String(route.query.status)
  load()
})

/* ---------- 详情抽屉 ---------- */
const drawerVisible = ref(false)
const drawerSize = ref('480px')
const detail = ref(null)

const openDetail = async row => {
  try {
    detail.value = await getAdminOrder(row.id)
    drawerSize.value = window.innerWidth < 768 ? '100%' : '480px'
    drawerVisible.value = true
  } catch (e) {
    ElMessage.error(e.message)
  }
}

/* ---------- 售后退款 ---------- */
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
    load()
    if (drawerVisible.value && detail.value?.id === row.id) {
      detail.value = await getAdminOrder(row.id)
    }
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    refunding.value = false
  }
}
</script>

<template>
  <div class="page">
    <div class="toolbar">
      <div class="filters">
        <el-select v-model="filter.status" placeholder="全部状态" clearable style="width: 150px" @change="search">
          <el-option v-for="s in statusOptions" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
        <el-date-picker
          v-model="filter.month"
          type="month"
          value-format="YYYY-MM"
          placeholder="下单月份"
          clearable
          style="width: 140px"
          @change="search"
        />
        <el-input
          v-model="filter.keyword"
          placeholder="订单号 / 收货人"
          clearable
          style="width: 200px"
          @keyup.enter="search"
          @clear="search"
        />
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="resetFilter">重置</el-button>
      </div>
    </div>

    <el-table v-loading="loading" :data="rows" border>
      <el-table-column prop="order_no" label="订单号" width="190" />
      <el-table-column prop="userNickname" label="用户" width="110" />
      <el-table-column prop="receiver" label="收货人" width="100" />
      <el-table-column prop="address" label="收货地址" min-width="180" show-overflow-tooltip />
      <el-table-column label="金额" width="100">
        <template #default="{ row }">{{ formatPrice(row.total_amount) }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagType[row.status]" size="small">{{ orderStatusText[row.status] }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="下单时间" width="150">
        <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row)">详情</el-button>
          <el-button v-if="row.status === 'after_sale'" link type="danger" @click="refund(row)">退款</el-button>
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
      <template v-if="detail">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="订单号">{{ detail.order_no }}</el-descriptions-item>
          <el-descriptions-item label="用户">{{ detail.userNickname }}</el-descriptions-item>
          <el-descriptions-item label="收货人">{{ detail.receiver }}</el-descriptions-item>
          <el-descriptions-item label="收货地址">{{ detail.address }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTagType[detail.status]" size="small">{{ orderStatusText[detail.status] }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="订单金额">{{ formatPrice(detail.total_amount) }}</el-descriptions-item>
          <el-descriptions-item label="下单时间">{{ formatTime(detail.created_at) }}</el-descriptions-item>
          <el-descriptions-item label="支付时间">{{ formatTime(detail.paid_at) || '—' }}</el-descriptions-item>
          <el-descriptions-item label="收货时间">{{ formatTime(detail.received_at) || '—' }}</el-descriptions-item>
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

        <template v-if="detail.afterSale">
          <div class="section-title">售后信息</div>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="申请原因">{{ detail.afterSale.reason }}</el-descriptions-item>
            <el-descriptions-item label="处理状态">
              <el-tag :type="detail.afterSale.status === 'done' ? 'success' : 'warning'" size="small">
                {{ detail.afterSale.status === 'done' ? '已退款' : '处理中' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="退款金额">{{ formatPrice(detail.afterSale.refund_amount) }}</el-descriptions-item>
            <el-descriptions-item label="申请时间">{{ formatTime(detail.afterSale.created_at) }}</el-descriptions-item>
            <el-descriptions-item label="处理时间">{{ formatTime(detail.afterSale.handled_at) || '—' }}</el-descriptions-item>
          </el-descriptions>
        </template>

        <div class="drawer-footer">
          <el-button
            v-if="detail.status === 'after_sale'"
            type="danger"
            :loading="refunding"
            @click="refund(detail)"
          >
            确认退款
          </el-button>
          <el-button @click="drawerVisible = false">关闭</el-button>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<style scoped>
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
.pagination {
  margin-top: 14px;
  justify-content: flex-end;
}
.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--admin-text-1);
  margin: 18px 0 10px;
}
.item-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.item-img {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-xs);
  flex-shrink: 0;
}
.drawer-footer {
  margin-top: 24px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
