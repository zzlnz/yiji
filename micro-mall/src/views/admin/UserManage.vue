<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAdminUsers, getAdminUser, updateUserStatus, resetUserPassword } from '@/api/admin'
import { orderStatusText } from '@/utils/format'
import { formatDateTime } from '@/utils/format'

const loading = ref(false)
const rows = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const keyword = ref('')

const drawer = ref(false)
const detailLoading = ref(false)
const detail = ref(null)

const statusTagType = {
  pending_payment: 'warning',
  pending_shipment: 'warning',
  pending_receipt: 'primary',
  pending_review: 'success',
  completed: 'info',
  cancelled: 'info',
  after_sale: 'danger'
}

const load = async () => {
  loading.value = true
  try {
    const data = await getAdminUsers({
      keyword: keyword.value.trim() || undefined,
      page: page.value,
      pageSize: pageSize.value
    })
    rows.value = data.list
    total.value = data.total
  } catch (e) {
    ElMessage.error(e.message || '加载失败')
  } finally {
    loading.value = false
  }
}

const onSearch = () => { page.value = 1; load() }
const onReset = () => { keyword.value = ''; page.value = 1; load() }
const onPage = p => { page.value = p; load() }
const onSize = s => { pageSize.value = s; page.value = 1; load() }

const openDetail = async row => {
  drawer.value = true
  detailLoading.value = true
  detail.value = null
  try {
    detail.value = await getAdminUser(row.id)
  } catch (e) {
    ElMessage.error(e.message || '加载详情失败')
  } finally {
    detailLoading.value = false
  }
}

const onStatusChange = async (row, val) => {
  const old = row.status
  try {
    await ElMessageBox.confirm(
      val === 0 ? `确定禁用用户「${row.nickname || row.username}」吗？禁用后该用户将无法登录。` : `确定启用用户「${row.nickname || row.username}」吗？`,
      val === 0 ? '禁用用户' : '启用用户',
      { type: 'warning' }
    )
  } catch {
    row.status = old // 取消则回滚
    return
  }
  try {
    await updateUserStatus(row.id, val)
    row.status = val
    ElMessage.success(val === 0 ? '已禁用' : '已启用')
    if (detail.value && detail.value.id === row.id) detail.value.status = val
  } catch (e) {
    row.status = old
    ElMessage.error(e.message || '操作失败')
  }
}

const onResetPassword = async row => {
  try {
    await ElMessageBox.confirm(
      `确定将用户「${row.nickname || row.username}」的密码重置为默认密码吗？`,
      '重置密码',
      { type: 'warning' }
    )
  } catch { return }
  try {
    const data = await resetUserPassword(row.id)
    await ElMessageBox.alert(
      `密码已重置为：${data.password}`,
      '重置成功',
      { type: 'success', confirmButtonText: '我知道了' }
    )
  } catch (e) {
    ElMessage.error(e.message || '重置失败')
  }
}

onMounted(load)
</script>

<template>
  <div class="user-manage">
    <div class="page-head">
      <h2>用户管理</h2>
      <p class="sub">管理平台注册用户，支持搜索、查看详情、禁用启用与重置密码</p>
    </div>

    <el-card class="filter-card" shadow="never">
      <div class="filter-bar">
        <el-input
          v-model="keyword"
          placeholder="搜索用户名 / 昵称 / 手机号"
          clearable
          style="width: 260px"
          @keyup.enter="onSearch"
        />
        <el-button type="primary" @click="onSearch">搜索</el-button>
        <el-button @click="onReset">重置</el-button>
      </div>
    </el-card>

    <el-card class="table-card" shadow="never">
      <el-table v-loading="loading" :data="rows" stripe style="width: 100%">
        <el-table-column label="用户" min-width="180">
          <template #default="{ row }">
            <div class="user-cell">
              <el-avatar :size="36" :src="row.avatar || undefined">
                {{ (row.nickname || row.username || 'U')[0] }}
              </el-avatar>
              <div class="user-meta">
                <div class="u-name">{{ row.nickname || '未设置昵称' }}</div>
                <div class="u-sub">@{{ row.username }} · ID {{ row.id }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="phone" label="手机号" min-width="130">
          <template #default="{ row }">{{ row.phone || '-' }}</template>
        </el-table-column>
        <el-table-column prop="order_count" label="订单数" width="90" align="center" />
        <el-table-column label="消费额" width="120" align="right">
          <template #default="{ row }">¥{{ Number(row.total_spent).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" effect="light">
              {{ row.status === 1 ? '正常' : '已禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="注册时间" min-width="160">
          <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-switch
              :model-value="row.status === 1"
              active-text="启用"
              inactive-text="禁用"
              inline-prompt
              @change="val => onStatusChange(row, val ? 1 : 0)"
            />
            <el-button link type="warning" @click="onResetPassword(row)">重置密码</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :page-sizes="[10, 20, 50]"
          :total="total"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="onPage"
          @size-change="onSize"
        />
      </div>
    </el-card>

    <el-drawer v-model="drawer" title="用户详情" size="460px" direction="rtl">
      <div v-loading="detailLoading" class="detail">
        <template v-if="detail">
          <div class="detail-head">
            <el-avatar :size="56" :src="detail.avatar || undefined">
              {{ (detail.nickname || detail.username || 'U')[0] }}
            </el-avatar>
            <div>
              <div class="d-name">{{ detail.nickname || '未设置昵称' }}</div>
              <div class="d-sub">@{{ detail.username }}</div>
              <el-tag :type="detail.status === 1 ? 'success' : 'info'" size="small" style="margin-top:4px">
                {{ detail.status === 1 ? '正常' : '已禁用' }}
              </el-tag>
            </div>
          </div>
          <el-descriptions :column="1" border size="small" class="desc">
            <el-descriptions-item label="用户 ID">{{ detail.id }}</el-descriptions-item>
            <el-descriptions-item label="手机号">{{ detail.phone || '-' }}</el-descriptions-item>
            <el-descriptions-item label="注册时间">{{ formatDateTime(detail.created_at) }}</el-descriptions-item>
            <el-descriptions-item label="订单数">{{ detail.orderCount }}</el-descriptions-item>
            <el-descriptions-item label="累计消费">¥{{ Number(detail.totalSpent).toFixed(2) }}</el-descriptions-item>
          </el-descriptions>

          <div class="recent-title">最近订单</div>
          <el-table :data="detail.orders" size="small" stripe>
            <el-table-column prop="order_no" label="订单号" min-width="150" />
            <el-table-column label="金额" width="90" align="right">
              <template #default="{ row }">¥{{ Number(row.total_amount).toFixed(2) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="90" align="center">
              <template #default="{ row }">
                <el-tag :type="statusTagType[row.status] || 'info'" size="small">
                  {{ orderStatusText[row.status] || row.status }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="下单时间" min-width="140">
              <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
            </el-table-column>
          </el-table>
          <el-empty v-if="!detail.orders.length" description="暂无订单" :image-size="80" />
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<style scoped>
.user-manage { padding-bottom: 16px; }
.page-head h2 { margin: 0 0 4px; font-size: 18px; }
.page-head .sub { margin: 0 0 12px; color: var(--admin-text-2); font-size: 13px; }
.filter-card { margin-bottom: 12px; }
.filter-bar { display: flex; gap: 8px; flex-wrap: wrap; }
.table-card { padding-bottom: 4px; }
.user-cell { display: flex; align-items: center; gap: 10px; }
.user-meta { line-height: 1.4; }
.u-name { font-size: 14px; font-weight: 600; color: var(--admin-text-1); }
.u-sub { font-size: 12px; color: var(--admin-text-2); }
.pager { display: flex; justify-content: flex-end; margin-top: 12px; }
.detail-head { display: flex; align-items: center; gap: 14px; margin-bottom: 16px; }
.d-name { font-size: 17px; font-weight: 600; }
.d-sub { font-size: 13px; color: var(--admin-text-2); }
.desc { margin-bottom: 16px; }
.recent-title { font-size: 14px; font-weight: 600; margin: 4px 0 8px; }
</style>
