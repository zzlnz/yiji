<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { getOverview, getMonthly } from '@/api/admin'
import { formatTime } from '@/utils/format'

const user = useUserStore()

const overview = ref({ productCount: 0, categoryCount: 0, visitCount: 0, userCount: 0, orderCount: 0 })
const statCards = [
  { key: 'productCount', label: '商品数量', color: '#409eff' },
  { key: 'categoryCount', label: '分类个数', color: '#67c23a' },
  { key: 'visitCount', label: '用户访问次数', color: '#e6a23c' },
  { key: 'userCount', label: '注册用户数', color: '#f56c6c' },
  { key: 'orderCount', label: '订单数量', color: '#909399' }
]

const year = ref(String(new Date().getFullYear()))
const amountRef = ref(null)
const countRef = ref(null)
let amountChart = null
let countChart = null

const renderCharts = months => {
  const labels = months.map(m => `${m.month}月`)
  amountChart.setOption({
    tooltip: { trigger: 'axis', valueFormatter: v => `¥${Number(v).toFixed(2)}` },
    grid: { left: 70, right: 20, top: 36, bottom: 30 },
    xAxis: { type: 'category', data: labels },
    yAxis: { type: 'value', name: '成交额(元)' },
    series: [{
      name: '成交额',
      type: 'line',
      smooth: true,
      data: months.map(m => m.amount),
      itemStyle: { color: '#409eff' },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(64,158,255,0.35)' },
          { offset: 1, color: 'rgba(64,158,255,0.02)' }
        ])
      }
    }]
  })
  countChart.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: 50, right: 20, top: 36, bottom: 30 },
    xAxis: { type: 'category', data: labels },
    yAxis: { type: 'value', name: '订单数', minInterval: 1 },
    series: [{
      name: '订单数',
      type: 'bar',
      barMaxWidth: 28,
      data: months.map(m => m.count),
      itemStyle: { color: '#67c23a', borderRadius: [4, 4, 0, 0] }
    }]
  })
}

const loadMonthly = async () => {
  try {
    const data = await getMonthly(year.value)
    renderCharts(data.months)
  } catch (e) {
    ElMessage.error(e.message)
  }
}

const onResize = () => {
  amountChart?.resize()
  countChart?.resize()
}

onMounted(async () => {
  user.fetchProfile().catch(() => {})
  try {
    overview.value = await getOverview()
  } catch (e) {
    ElMessage.error(e.message)
  }
  amountChart = echarts.init(amountRef.value)
  countChart = echarts.init(countRef.value)
  window.addEventListener('resize', onResize)
  await loadMonthly()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  amountChart?.dispose()
  countChart?.dispose()
})
</script>

<template>
  <div class="dashboard">
    <el-card shadow="never" class="info-card">
      <div class="admin-info">
        <el-avatar :size="56" :src="user.userInfo?.avatar || undefined">
          {{ (user.userInfo?.nickname || '管')[0] }}
        </el-avatar>
        <el-descriptions :column="2" class="info-desc">
          <el-descriptions-item label="管理员">
            {{ user.userInfo?.nickname || user.userInfo?.username || '—' }}
          </el-descriptions-item>
          <el-descriptions-item label="角色">
            <el-tag size="small">超级管理员</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="登录时间">
            {{ formatTime(user.userInfo?.loginTime) || '—' }}
          </el-descriptions-item>
          <el-descriptions-item label="登录地点">
            {{ user.userInfo?.loginPlace || '本地' }}
          </el-descriptions-item>
        </el-descriptions>
      </div>
    </el-card>

    <div class="stat-row">
      <el-card v-for="c in statCards" :key="c.key" shadow="hover" class="stat-card">
        <div class="stat-num" :style="{ color: c.color }">{{ overview[c.key] }}</div>
        <div class="stat-label">{{ c.label }}</div>
      </el-card>
    </div>

    <div class="chart-toolbar">
      <span class="chart-title">年度交易统计</span>
      <el-date-picker
        v-model="year"
        type="year"
        value-format="YYYY"
        :clearable="false"
        style="width: 120px"
        @change="loadMonthly"
      />
    </div>
    <el-row :gutter="16">
      <el-col :xs="24" :md="12">
        <el-card shadow="never" header="月度成交额（折线图）">
          <div ref="amountRef" class="chart"></div>
        </el-card>
      </el-col>
      <el-col :xs="24" :md="12">
        <el-card shadow="never" header="月度订单数量（柱状图）">
          <div ref="countRef" class="chart"></div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped>
.info-card {
  margin-bottom: 16px;
}
.admin-info {
  display: flex;
  align-items: center;
  gap: 20px;
}
.info-desc {
  flex: 1;
}
.stat-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}
.stat-card {
  flex: 1;
  min-width: 140px;
  text-align: center;
}
.stat-num {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.3;
}
.stat-label {
  margin-top: 6px;
  font-size: 13px;
  color: #909399;
}
.chart-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.chart-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
}
.chart {
  width: 100%;
  height: 300px;
}
@media (max-width: 768px) {
  .admin-info {
    flex-direction: column;
    align-items: flex-start;
  }
  .chart {
    height: 240px;
  }
}
</style>
