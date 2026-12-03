<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
// echarts 按需引入：仅折线/柱状/饼图 + 必要组件，避免全量打包
import * as echarts from 'echarts/core'
import { LineChart, BarChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { getOverview, getMonthly, getCategoryDistribution } from '@/api/admin'
import { formatTime } from '@/utils/format'

echarts.use([LineChart, BarChart, PieChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

const user = useUserStore()
const router = useRouter()

const ROLE_MAP = {
  admin: { label: '超级管理员', type: 'danger' },
  operator: { label: '运营', type: '' },
  service: { label: '客服', type: 'success' },
  readonly: { label: '只读运营', type: 'info' }
}
const roleLabel = computed(() => ROLE_MAP[user.userInfo?.role]?.label || '未知')
const roleTagType = computed(() => ROLE_MAP[user.userInfo?.role]?.type || '')

const overview = ref({ productCount: 0, categoryCount: 0, visitCount: 0, userCount: 0, orderCount: 0 })
const statCards = [
  { key: 'productCount', label: '商品数量', color: '#a6532f' },
  { key: 'categoryCount', label: '分类个数', color: '#4f7a68' },
  { key: 'visitCount', label: '用户访问次数', color: '#c8843c' },
  { key: 'userCount', label: '注册用户数', color: '#c06b45' },
  { key: 'orderCount', label: '订单数量', color: 'var(--admin-text-2)' }
]

const year = ref(String(new Date().getFullYear()))
const amountRef = ref(null)
const countRef = ref(null)
const pieRef = ref(null)
let amountChart = null
let countChart = null
let pieChart = null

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
      symbolSize: 7,
      triggerLineEvent: true,
      cursor: 'pointer',
      data: months.map(m => m.amount),
      itemStyle: { color: '#a6532f' },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(166,83,47,0.35)' },
          { offset: 1, color: 'rgba(166,83,47,0.02)' }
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
      cursor: 'pointer',
      data: months.map(m => m.count),
      itemStyle: { color: '#c06b45', borderRadius: [4, 4, 0, 0] }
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

// 图表下钻：点击月份 → 订单管理（按月筛选）；点击分类 → 商品管理（按分类筛选）
const drillMonth = params => {
  const month = `${year.value}-${String(params.dataIndex + 1).padStart(2, '0')}`
  router.push({ path: '/admin/orders', query: { month } })
}

const loadDistribution = async () => {
  try {
    const data = await getCategoryDistribution()
    pieChart.setOption({
      color: ['#a6532f','#c06b45','#c8843c','#4f7a68','#9fb2c0','#6f6a62','#3a4a63'],
      tooltip: { trigger: 'item', formatter: '{b}: {c} 件 ({d}%)' },
      legend: { bottom: 0, type: 'scroll' },
      series: [{
        name: '商品分布',
        type: 'pie',
        radius: ['36%', '60%'],
        center: ['50%', '44%'],
        cursor: 'pointer',
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
        label: { show: false },
        emphasis: { label: { show: true, formatter: '{b}\n{c} 件' } },
        data: data.map(d => ({ name: d.name, value: d.count, categoryId: d.id }))
      }]
    })
  } catch (e) {
    ElMessage.error(e.message)
  }
}

const onResize = () => {
  amountChart?.resize()
  countChart?.resize()
  pieChart?.resize()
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
  pieChart = echarts.init(pieRef.value)
  amountChart.on('click', drillMonth)
  countChart.on('click', drillMonth)
  pieChart.on('click', params => {
    if (params.data?.categoryId) router.push({ path: '/admin/products', query: { categoryId: params.data.categoryId } })
  })
  window.addEventListener('resize', onResize)
  await Promise.all([loadMonthly(), loadDistribution()])
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  amountChart?.dispose()
  countChart?.dispose()
  pieChart?.dispose()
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
            <el-tag size="small" :type="roleTagType">
              {{ roleLabel }}
            </el-tag>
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
      <el-col :xs="24" :md="8">
        <el-card shadow="never" header="月度成交额 · 点击下钻">
          <div ref="amountRef" class="chart"></div>
        </el-card>
      </el-col>
      <el-col :xs="24" :md="8">
        <el-card shadow="never" header="月度订单数量 · 点击下钻">
          <div ref="countRef" class="chart"></div>
        </el-card>
      </el-col>
      <el-col :xs="24" :md="8">
        <el-card shadow="never" header="分类商品分布 · 点击下钻">
          <div ref="pieRef" class="chart"></div>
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
  color: var(--admin-text-2);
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
  color: var(--admin-text-1);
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
