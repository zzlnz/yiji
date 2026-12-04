<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
// echarts 按需引入：仅折线/柱状/饼图 + 必要组件，避免全量打包
import * as echarts from 'echarts/core'
import { LineChart, BarChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { getOverview, getMonthly, getCategoryDistribution, getAdminOrderStats, getAdminAfterSales } from '@/api/admin'
import { formatTime, formatPrice } from '@/utils/format'
import { theme } from '@/utils/theme'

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
const statCards = computed(() => {
  const dark = theme.value === 'dark'
  return [
    { key: 'productCount', label: '商品数量', color: dark ? '#8299a8' : '#409eff' },
    { key: 'categoryCount', label: '分类个数', color: dark ? '#6fa08c' : '#4f7a68' },
    { key: 'visitCount', label: '用户访问次数', color: dark ? '#d99a55' : '#c8843c' },
    { key: 'userCount', label: '注册用户数', color: dark ? '#cf6a58' : '#c06b45' },
    { key: 'orderCount', label: '订单数量', color: 'var(--admin-text-2)' }
  ]
})

const ops = ref({ todayAmount: 0, todayOrders: 0, pendingPayment: 0, pendingAfterSale: 0 })
const canSeeAfterSales = computed(() => ['admin', 'operator', 'service'].includes(user.role))

const loadOps = async () => {
  try {
    const [orderStats, afterSales] = await Promise.all([
      getAdminOrderStats(),
      canSeeAfterSales.value ? getAdminAfterSales({ status: 'processing', pageSize: 1 }) : Promise.resolve({ total: 0 })
    ])
    ops.value = {
      todayAmount: orderStats.todayAmount || 0,
      todayOrders: orderStats.todayOrders || 0,
      pendingPayment: orderStats.counts?.pending_payment || 0,
      pendingAfterSale: afterSales.total || 0
    }
  } catch {
    // 概览指标失败不影响图表
  }
}

const year = ref(String(new Date().getFullYear()))
const amountRef = ref(null)
const countRef = ref(null)
const pieRef = ref(null)
let amountChart = null
let countChart = null
let pieChart = null
const monthly = ref([])

const chartInk = () => {
  const dark = theme.value === 'dark'
  return {
    axis: dark ? '#b0a99d' : '#6f6a62',
    grid: dark ? '#3f3931' : '#ded6c8',
    name: dark ? '#8a8378' : '#8a8378',
    tooltipBg: dark ? '#211e17' : '#fffaf2',
    tooltipText: dark ? '#f2efe9' : '#4a4238'
  }
}

const renderCharts = months => {
  const labels = months.map(m => `${m.month}月`)
  const ink = chartInk()
  monthly.value = months
  amountChart.setOption({
    tooltip: { trigger: 'axis', valueFormatter: v => `¥${Number(v).toFixed(2)}`, backgroundColor: ink.tooltipBg, borderColor: ink.grid, textStyle: { color: ink.tooltipText } },
    grid: { left: 70, right: 20, top: 36, bottom: 30 },
    xAxis: { type: 'category', data: labels, axisLabel: { color: ink.axis }, axisLine: { lineStyle: { color: ink.grid } } },
    yAxis: { type: 'value', name: '成交额(元)', nameTextStyle: { color: ink.name }, axisLabel: { color: ink.axis }, splitLine: { lineStyle: { color: ink.grid, type: 'dashed' } } },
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
    tooltip: { trigger: 'axis', backgroundColor: ink.tooltipBg, borderColor: ink.grid, textStyle: { color: ink.tooltipText } },
    grid: { left: 50, right: 20, top: 36, bottom: 30 },
    xAxis: { type: 'category', data: labels, axisLabel: { color: ink.axis }, axisLine: { lineStyle: { color: ink.grid } } },
    yAxis: { type: 'value', name: '订单数', minInterval: 1, nameTextStyle: { color: ink.name }, axisLabel: { color: ink.axis }, splitLine: { lineStyle: { color: ink.grid, type: 'dashed' } } },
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
    const dark = theme.value === 'dark'
    pieChart.setOption({
      color: dark ? ['#cf8a63','#c06b45','#d99a55','#6fa08c','#8299a8','#9a9186','#677da0'] : ['#a6532f','#c06b45','#c8843c','#4f7a68','#9fb2c0','#6f6a62','#3a4a63'],
      tooltip: { trigger: 'item', formatter: '{b}: {c} 件 ({d}%)', backgroundColor: chartInk().tooltipBg, borderColor: chartInk().grid, textStyle: { color: chartInk().tooltipText } },
      legend: { bottom: 0, type: 'scroll', textStyle: { color: chartInk().axis } },
      series: [{
        name: '商品分布',
        type: 'pie',
        radius: ['36%', '60%'],
        center: ['50%', '44%'],
        cursor: 'pointer',
        itemStyle: { borderRadius: 6, borderColor: 'transparent', borderWidth: 0 },
        label: { show: false },
        emphasis: { label: { show: true, formatter: '{b}\n{c} 件', color: chartInk().tooltipText } },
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
  loadOps()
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
  watch(theme, () => {
    if (!amountChart) return
    if (monthly.value.length) renderCharts(monthly.value)
    loadDistribution()
  })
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
    <div class="page-head">
      <div>
        <div class="eyebrow">OVERVIEW / 01</div>
        <h2>今日运营</h2>
        <p class="sub">今天要处理的订单、售后和成交，先看这一排。</p>
      </div>
    </div>

    <div class="ops-row">
      <button type="button" class="ops-card" @click="router.push('/admin/orders?status=pending_payment')">
        <span class="ops-label">待付款</span>
        <strong>{{ ops.pendingPayment }}</strong>
        <span class="ops-note">去处理 →</span>
      </button>
      <button v-if="canSeeAfterSales" type="button" class="ops-card" @click="router.push('/admin/after-sales')">
        <span class="ops-label">待审核售后</span>
        <strong>{{ ops.pendingAfterSale }}</strong>
        <span class="ops-note">去处理 →</span>
      </button>
      <div class="ops-card ops-card--plain">
        <span class="ops-label">今日订单</span>
        <strong>{{ ops.todayOrders }}</strong>
        <span class="ops-note">已支付订单</span>
      </div>
      <div class="ops-card ops-card--plain">
        <span class="ops-label">今日成交</span>
        <strong>{{ formatPrice(ops.todayAmount) }}</strong>
        <span class="ops-note">不含已取消/待付款</span>
      </div>
    </div>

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
.page-head { margin-bottom: 16px; }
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
.page-head .sub { margin: 6px 0 0; color: var(--admin-text-2); font-size: 13px; }
.ops-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  border-top: 1px solid var(--admin-border);
  border-bottom: 1px solid var(--admin-border);
  margin-bottom: 16px;
}
.ops-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 16px 18px;
  border: none;
  border-right: 1px solid var(--admin-border);
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: inherit;
}
.ops-card:last-child { border-right: none; }
.ops-card:not(.ops-card--plain):hover { background: var(--admin-surface); }
.ops-label { font-size: 11px; color: var(--admin-text-2); }
.ops-card strong {
  font-family: var(--font-display);
  font-size: 30px;
  line-height: 1.1;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--admin-text-1);
}
.ops-note { font-size: 11px; color: var(--admin-text-3); }
.ops-card:not(.ops-card--plain) .ops-note { color: var(--admin-primary); }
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
  .ops-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ops-card:nth-child(2) { border-right: none; }
  .ops-card:nth-child(-n + 2) { border-bottom: 1px solid var(--admin-border); }
  .admin-info {
    flex-direction: column;
    align-items: flex-start;
  }
  .chart {
    height: 240px;
  }
}
</style>
