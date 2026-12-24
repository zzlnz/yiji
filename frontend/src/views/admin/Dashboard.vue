<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
// echarts 按需引入：折线 / 柱状 / 漏斗图 + 必要组件
import * as echarts from 'echarts/core'
import { LineChart, BarChart, FunnelChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import {
  getOverview, getTrend, getOrderStatus, getCategorySales, getProductRanking, getFunnel,
  getAdminOrderStats, getAdminAfterSales
} from '@/api/admin'
import { formatTime, formatPrice, formatPriceEditorial } from '@/utils/format'
import { effectiveTheme } from '@/utils/theme'

echarts.use([LineChart, BarChart, FunnelChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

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
    // 今日待办失败不影响经营分析
  }
}

const RANGE_OPTIONS = [
  { key: 'today', label: '今日' },
  { key: '7d', label: '近 7 天' },
  { key: '30d', label: '近 30 天' },
  { key: 'month', label: '本月' }
]
const range = ref('30d')
const customRange = ref([])
const granularity = ref('day')
const analysisLoading = ref(false)
let analysisSeq = 0

const overview = ref(null)
const trend = ref([])
const orderStatus = ref({ total: 0, items: [] })
const categories = ref({ total: 0, items: [] })
const products = ref([])
const funnel = ref({ hasData: false, sessions: 0, stages: [] })

const trendRef = ref(null)
const statusRef = ref(null)
const categoryRef = ref(null)
const funnelRef = ref(null)
let trendChart = null
let statusChart = null
let categoryChart = null
let funnelChart = null

const fmtNumber = value => Number(value || 0).toLocaleString('zh-CN')
const fmtRate = value => (value == null || !Number.isFinite(Number(value)) ? '—' : `${Number(value).toFixed(1)}%`)
const deltaText = value => {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  const n = Number(value)
  return `${n > 0 ? '+' : ''}${n.toFixed(1)}%`
}
const deltaTone = (key, value) => {
  if (value == null || Math.abs(Number(value)) < 0.05) return 'flat'
  const inverse = key === 'refundRate' || key === 'refundAmount'
  return (Number(value) > 0) !== inverse ? 'good' : 'bad'
}
const deltaLabel = (key, value) => {
  if (value == null) {
    const current = Number(overview.value?.current?.[key] || 0)
    const previous = Number(overview.value?.previous?.[key] || 0)
    if (!previous && current) return '新增'
  }
  return deltaText(value)
}

const kpiCards = computed(() => {
  const c = overview.value?.current || {}
  const p = overview.value?.previous || {}
  const d = overview.value?.delta || {}
  const cards = [
    {
      key: 'gmv', label: '成交额', value: formatPriceEditorial(c.gmv),
      note: `已支付 GMV · 上期 ${formatPriceEditorial(p.gmv)}`, delta: d.gmv
    },
    {
      key: 'paidOrders', label: '支付订单', value: fmtNumber(c.paidOrders),
      note: `上期 ${fmtNumber(p.paidOrders)} 单 · 支付用户 ${fmtNumber(c.payingUsers)} 人`, delta: d.paidOrders
    },
    {
      key: 'aov', label: '客单价', value: c.aov == null ? '—' : formatPriceEditorial(c.aov),
      note: `上期 ${p.aov == null ? '—' : formatPriceEditorial(p.aov)}`, delta: d.aov
    },
    {
      key: 'payRate', label: '支付转化率', value: fmtRate(c.payRate),
      note: `上期 ${fmtRate(p.payRate)} · 提交 ${fmtNumber(c.submittedOrders)} 单`, delta: d.payRate
    },
    {
      key: 'refundRate', label: '退款率', value: fmtRate(c.refundRate),
      note: `退款 ${formatPriceEditorial(c.refundAmount)} · 上期 ${fmtRate(p.refundRate)}`, delta: d.refundRate
    },
    {
      key: 'newUsers', label: '新增用户', value: fmtNumber(c.newUsers),
      note: `上期 ${fmtNumber(p.newUsers)} 人`, delta: d.newUsers
    }
  ]
  return cards.map(card => ({ ...card, deltaLabel: deltaLabel(card.key, card.delta) }))
})

const rangeText = computed(() => {
  const r = overview.value?.range
  return r ? `${r.start} — ${r.end}` : '—'
})

const rangeLabel = computed(() => overview.value?.range?.label || '经营周期')
const hasTrendData = computed(() => (trend.value || []).some(point => Number(point.amount) > 0 || Number(point.count) > 0))
const trendScopeLabel = computed(() => {
  if (granularity.value === 'week') return '最近 12 周'
  if (granularity.value === 'month') return '最近 12 个月'
  return rangeLabel.value
})
const trendEmptyText = computed(() => {
  if (granularity.value === 'week') return '最近 12 周暂无成交数据'
  if (granularity.value === 'month') return '最近 12 个月暂无成交数据'
  return '当前周期暂无成交数据'
})
const shiftDate = (dateStr, days) => {
  const [year, month, day] = String(dateStr).split('-').map(Number)
  const date = new Date(year, month - 1, day + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const analysisParams = () => {
  if (range.value === 'custom' && Array.isArray(customRange.value) && customRange.value.length === 2) {
    return { range: 'custom', start: customRange.value[0], end: customRange.value[1] }
  }
  return { range: range.value }
}

const chartInk = () => {
  const dark = effectiveTheme.value === 'dark'
  return {
    axis: dark ? '#b0a99d' : '#6f6a62',
    grid: dark ? '#3f3931' : '#ded6c8',
    name: dark ? '#8a8378' : '#8a8378',
    tooltipBg: dark ? '#211e17' : '#fffaf2',
    tooltipText: dark ? '#f2efe9' : '#4a4238',
    primary: dark ? '#cf8a63' : '#a6532f',
    secondary: dark ? '#8299a8' : '#6f8a96'
  }
}

const chartBase = () => {
  const ink = chartInk()
  return {
    backgroundColor: 'transparent',
    textStyle: { color: ink.axis, fontFamily: 'inherit' },
    tooltip: {
      backgroundColor: ink.tooltipBg,
      borderColor: ink.grid,
      textStyle: { color: ink.tooltipText }
    }
  }
}

const renderTrend = () => {
  if (!trendChart) return
  const points = trend.value || []
  if (!points.length) {
    trendChart.clear()
    return
  }
  const ink = chartInk()
  const labels = points.map(p => p.label)
  trendChart.setOption({
    ...chartBase(),
    tooltip: {
      ...chartBase().tooltip,
      trigger: 'axis',
      formatter: params => {
        const head = params?.[0]?.axisValue || ''
        return [head, ...params.map(p => {
          const value = p.seriesName === '成交额' ? formatPriceEditorial(p.value) : `${p.value} 单`
          return `${p.marker}${p.seriesName}　${value}`
        })].join('<br/>')
      }
    },
    legend: {
      top: 0,
      left: 'center',
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { color: ink.axis, fontSize: 11 }
    },
    grid: { left: 62, right: 52, top: 38, bottom: labels.length > 8 ? 48 : 30 },
    xAxis: {
      type: 'category',
      data: labels,
      boundaryGap: false,
      axisLabel: {
        color: ink.axis,
        fontSize: 10,
        interval: labels.length > 12 ? 'auto' : 0,
        rotate: labels.length > 8 ? 28 : 0
      },
      axisLine: { lineStyle: { color: ink.grid } },
      axisTick: { show: false }
    },
    yAxis: [
      {
        type: 'value',
        name: '成交额',
        nameTextStyle: { color: ink.name, fontSize: 10 },
        axisLabel: { color: ink.axis, fontSize: 10, formatter: value => `¥${value}` },
        splitLine: { lineStyle: { color: ink.grid, type: 'dashed' } }
      },
      {
        type: 'value',
        name: '订单数',
        minInterval: 1,
        nameTextStyle: { color: ink.name, fontSize: 10 },
        axisLabel: { color: ink.axis, fontSize: 10 },
        splitLine: { show: false }
      }
    ],
    series: [
      {
        name: '成交额',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        data: points.map(p => p.amount),
        itemStyle: { color: ink.primary },
        lineStyle: { color: ink.primary, width: 2 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: effectiveTheme.value === 'dark' ? 'rgba(207,138,99,0.30)' : 'rgba(166,83,47,0.24)' },
            { offset: 1, color: 'rgba(166,83,47,0.01)' }
          ])
        }
      },
      {
        name: '订单数',
        type: 'bar',
        yAxisIndex: 1,
        barMaxWidth: 18,
        data: points.map(p => p.count),
        itemStyle: { color: effectiveTheme.value === 'dark' ? '#8299a8' : '#9fb2c0', borderRadius: [3, 3, 0, 0] }
      }
    ]
  })
}

const renderStatus = () => {
  if (!statusChart) return
  const items = orderStatus.value?.items || []
  if (!items.length) {
    statusChart.clear()
    return
  }
  const ink = chartInk()
  const statusColors = effectiveTheme.value === 'dark'
    ? ['#d7a266', '#8299a8', '#9a9186', '#6fa08c', '#cf6a58', '#69635b']
    : ['#c8843c', '#9fb2c0', '#8a8378', '#4f7a68', '#a6532f', '#6f6a62']
  statusChart.setOption({
    ...chartBase(),
    tooltip: {
      ...chartBase().tooltip,
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: params => {
        const p = params?.[0]
        const item = items[p.dataIndex] || {}
        return `${p.name}<br/>${p.value} 单 · ${fmtRate(item.ratio)}<br/>${formatPriceEditorial(item.amount)}`
      }
    },
    grid: { left: 76, right: 26, top: 8, bottom: 22 },
    xAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: ink.axis, fontSize: 10 },
      splitLine: { lineStyle: { color: ink.grid, type: 'dashed' } }
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: items.map(item => item.label),
      axisLabel: { color: ink.axis, fontSize: 11 },
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: [{
      type: 'bar',
      data: items.map((item, index) => ({
        value: item.count,
        itemStyle: { color: statusColors[index] || ink.primary, borderRadius: [0, 4, 4, 0] }
      })),
      barMaxWidth: 18,
      label: { show: true, position: 'right', color: ink.axis, fontSize: 10, formatter: '{c}' }
    }]
  })
}

const renderCategories = () => {
  if (!categoryChart) return
  const items = categories.value?.items || []
  if (!items.length) {
    categoryChart.clear()
    return
  }
  const ink = chartInk()
  categoryChart.setOption({
    ...chartBase(),
    tooltip: {
      ...chartBase().tooltip,
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: params => {
        const item = items[params?.[0]?.dataIndex] || {}
        return `${item.name}<br/>${formatPriceEditorial(item.amount)} · ${fmtRate(item.ratio)}<br/>${item.units} 件 / ${item.orders} 单`
      }
    },
    grid: { left: 90, right: 54, top: 8, bottom: 24 },
    xAxis: {
      type: 'value',
      axisLabel: { color: ink.axis, fontSize: 10, formatter: value => `¥${value}` },
      splitLine: { lineStyle: { color: ink.grid, type: 'dashed' } }
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: items.map(item => item.name),
      axisLabel: { color: ink.axis, fontSize: 11 },
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: [{
      type: 'bar',
      data: items.map(item => item.amount),
      barMaxWidth: 18,
      itemStyle: { color: ink.primary, borderRadius: [0, 4, 4, 0] },
      label: {
        show: true,
        position: 'right',
        color: ink.axis,
        fontSize: 10,
        formatter: params => fmtRate(items[params.dataIndex]?.ratio)
      }
    }]
  })
}

const renderFunnel = () => {
  const stages = funnel.value?.stages || []
  if (!funnel.value?.hasData || !stages.length) {
    funnelChart?.dispose()
    funnelChart = null
    return
  }
  if (!funnelRef.value) return
  if (!funnelChart) funnelChart = echarts.init(funnelRef.value)
  const ink = chartInk()
  const colors = effectiveTheme.value === 'dark'
    ? ['#cf8a63', '#c58a54', '#b58e68', '#8299a8', '#6fa08c']
    : ['#a6532f', '#b9643a', '#c8843c', '#9fb2c0', '#4f7a68']
  funnelChart.setOption({
    ...chartBase(),
    tooltip: {
      ...chartBase().tooltip,
      trigger: 'item',
      formatter: params => `${params.name}<br/>${params.value} 个会话 · ${fmtRate(stages[params.dataIndex]?.ratio)}`
    },
    series: [{
      type: 'funnel',
      left: '6%',
      right: '6%',
      top: 18,
      bottom: 8,
      minSize: '34%',
      maxSize: '100%',
      sort: 'descending',
      gap: 3,
      label: {
        show: true,
        position: 'inside',
        color: '#fffaf2',
        fontSize: 11,
        formatter: params => `${params.name}  ${params.value}`
      },
      labelLine: { show: false },
      itemStyle: { borderWidth: 0 },
      emphasis: { label: { fontSize: 12 } },
      data: stages.map((stage, index) => ({
        name: stage.label,
        value: stage.count,
        itemStyle: { color: colors[index] || ink.primary }
      }))
    }]
  })
}

const renderAll = () => {
  renderTrend()
  renderStatus()
  renderCategories()
  renderFunnel()
}

const loadAnalysis = async () => {
  const seq = ++analysisSeq
  analysisLoading.value = true
  const params = analysisParams()
  const [overviewRes, trendRes, statusRes, categoryRes, productRes, funnelRes] = await Promise.allSettled([
    getOverview(params),
    getTrend({ ...params, granularity: granularity.value }),
    getOrderStatus(params),
    getCategorySales(params),
    getProductRanking({ ...params, limit: 10 }),
    getFunnel(params)
  ])
  if (seq !== analysisSeq) return
  if (overviewRes.status === 'fulfilled') overview.value = overviewRes.value
  if (trendRes.status === 'fulfilled') trend.value = trendRes.value.points || []
  if (statusRes.status === 'fulfilled') orderStatus.value = statusRes.value
  if (categoryRes.status === 'fulfilled') categories.value = categoryRes.value
  if (productRes.status === 'fulfilled') products.value = productRes.value.items || []
  if (funnelRes.status === 'fulfilled') funnel.value = funnelRes.value
  if ([overviewRes, trendRes, statusRes, categoryRes, productRes, funnelRes].some(item => item.status === 'rejected')) {
    ElMessage.warning('部分经营数据加载失败，请稍后重试')
  }
  analysisLoading.value = false
  await nextTick()
  if (seq !== analysisSeq) return
  renderAll()
}

const selectRange = key => {
  if (range.value === key) return
  range.value = key
  customRange.value = []
  loadAnalysis()
}

const onCustomRange = value => {
  if (Array.isArray(value) && value.length === 2) {
    range.value = 'custom'
    loadAnalysis()
  } else {
    range.value = '30d'
    loadAnalysis()
  }
}

const initCharts = () => {
  trendChart = echarts.init(trendRef.value)
  statusChart = echarts.init(statusRef.value)
  categoryChart = echarts.init(categoryRef.value)

  trendChart.on('click', params => {
    const point = trend.value[params.dataIndex]
    if (!point?.date) return
    if (granularity.value === 'month') {
      router.push({ path: '/admin/orders', query: { month: point.date.slice(0, 7) } })
    } else if (granularity.value === 'week') {
      router.push({ path: '/admin/orders', query: { startDate: point.date, endDate: shiftDate(point.date, 6) } })
    } else {
      router.push({ path: '/admin/orders', query: { startDate: point.date, endDate: point.date } })
    }
  })
  categoryChart.on('click', params => {
    const item = categories.value.items?.[params.dataIndex]
    if (item?.id) router.push({ path: '/admin/products', query: { categoryId: item.id } })
  })
}

const onResize = () => {
  trendChart?.resize()
  statusChart?.resize()
  categoryChart?.resize()
  funnelChart?.resize()
}

onMounted(async () => {
  user.fetchProfile().catch(() => {})
  loadOps()
  initCharts()
  window.addEventListener('resize', onResize)
  watch(effectiveTheme, () => renderAll())
  await loadAnalysis()
})

onBeforeUnmount(() => {
  analysisSeq += 1
  window.removeEventListener('resize', onResize)
  trendChart?.dispose(); trendChart = null
  statusChart?.dispose(); statusChart = null
  categoryChart?.dispose(); categoryChart = null
  funnelChart?.dispose(); funnelChart = null
})
</script>

<template>
  <div class="dashboard">
    <div class="page-head">
      <div>
        <div class="eyebrow">OVERVIEW / 01</div>
        <h2>经营分析</h2>
        <p class="sub">先看今日待办，再看周期内的成交结构、商品表现和访问转化。</p>
      </div>
      <div class="head-account">
        <el-avatar :size="38" :src="user.userInfo?.avatar || undefined">
          {{ (user.userInfo?.nickname || '管')[0] }}
        </el-avatar>
        <div class="head-account-copy">
          <strong>{{ user.userInfo?.nickname || user.userInfo?.username || '管理员' }}</strong>
          <span>{{ roleLabel }} · {{ user.userInfo?.loginPlace || '广东' }} · {{ formatTime(user.userInfo?.loginTime) || '—' }}</span>
        </div>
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
        <span class="ops-note">不含已取消 / 待付款</span>
      </div>
    </div>

    <div class="analysis-head">
      <div>
        <div class="eyebrow">PERFORMANCE / 02</div>
        <h3>经营总览</h3>
        <p class="sub">成交、支付、退款和新增用户，和上一周期放在一起看。</p>
      </div>
      <div class="analysis-filters">
        <div class="range-tabs" role="group" aria-label="统计周期">
          <button
            v-for="item in RANGE_OPTIONS"
            :key="item.key"
            type="button"
            :class="{ active: range === item.key }"
            @click="selectRange(item.key)"
          >{{ item.label }}</button>
        </div>
        <el-date-picker
          v-model="customRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          size="small"
          class="range-picker"
          @change="onCustomRange"
        />
      </div>
    </div>

    <div class="range-caption">
      <span>{{ rangeLabel }} · {{ rangeText }}</span>
      <span>环比对比上一周期，金额为已支付订单口径</span>
    </div>

    <div v-loading="analysisLoading" class="analysis-body">
      <div class="kpi-grid">
        <el-card v-for="card in kpiCards" :key="card.key" shadow="never" class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">{{ card.label }}</span>
            <span class="kpi-delta" :class="`is-${deltaTone(card.key, card.delta)}`">
              {{ card.deltaLabel }} <em>较上期</em>
            </span>
          </div>
          <div class="kpi-value">{{ card.value }}</div>
          <div class="kpi-note">{{ card.note }}</div>
        </el-card>
      </div>

      <div class="panel-grid panel-grid--main">
        <el-card shadow="never" class="panel-card">
          <template #header>
            <div class="panel-head">
              <div>
                <span class="panel-kicker">TREND</span>
                <h3>成交趋势</h3>
              </div>
              <div class="panel-tools">
                <span class="panel-hint">{{ trendScopeLabel }} · 点击折线点下钻订单</span>
                <el-select v-model="granularity" size="small" class="granularity-select" @change="loadAnalysis">
                  <el-option label="按日" value="day" />
                  <el-option label="按周" value="week" />
                  <el-option label="按月" value="month" />
                </el-select>
              </div>
            </div>
          </template>
          <div class="chart-wrap">
            <div ref="trendRef" class="chart chart--trend"></div>
            <div v-if="!hasTrendData" class="chart-empty">{{ trendEmptyText }}</div>
          </div>
          <p v-if="granularity !== 'day'" class="trend-note">周/月趋势固定最近 12 个周期，KPI 与结构图仍按上方统计周期。</p>
        </el-card>

        <el-card shadow="never" class="panel-card">
          <template #header>
            <div class="panel-head">
              <div>
                <span class="panel-kicker">STRUCTURE</span>
                <h3>订单状态结构</h3>
              </div>
              <span class="panel-hint">共 {{ fmtNumber(orderStatus.total) }} 单</span>
            </div>
          </template>
          <div class="chart-wrap">
            <div ref="statusRef" class="chart chart--status"></div>
            <div v-if="!orderStatus.total" class="chart-empty">当前周期暂无订单</div>
          </div>
        </el-card>
      </div>

      <div class="panel-grid panel-grid--two">
        <el-card shadow="never" class="panel-card">
          <template #header>
            <div class="panel-head">
              <div>
                <span class="panel-kicker">CATEGORY</span>
                <h3>品类销售贡献</h3>
              </div>
              <span class="panel-hint">按成交额排序 · 点击下钻商品</span>
            </div>
          </template>
          <div class="chart-wrap">
            <div ref="categoryRef" class="chart chart--category"></div>
            <div v-if="!categories.items?.length" class="chart-empty">当前周期暂无品类成交</div>
          </div>
        </el-card>

        <el-card shadow="never" class="panel-card">
          <template #header>
            <div class="panel-head">
              <div>
                <span class="panel-kicker">PRODUCTS</span>
                <h3>商品销售榜</h3>
              </div>
              <span class="panel-hint">TOP 10</span>
            </div>
          </template>
          <el-table v-if="products.length" :data="products" size="small" class="rank-table" max-height="300">
            <el-table-column label="商品" min-width="210">
              <template #default="{ row }">
                <div class="rank-product">
                  <el-image v-if="row.image" :src="row.image" fit="cover" class="rank-thumb" />
                  <span v-else class="rank-thumb rank-thumb--empty">{{ (row.name || '衣')[0] }}</span>
                  <span class="rank-name">{{ row.name }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="销量" width="64" align="right">
              <template #default="{ row }">{{ row.units }}</template>
            </el-table-column>
            <el-table-column label="销售额" width="104" align="right">
              <template #default="{ row }">{{ formatPriceEditorial(row.amount) }}</template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="当前周期暂无成交商品" :image-size="64" />
        </el-card>
      </div>

      <el-card shadow="never" class="panel-card funnel-card">
        <template #header>
          <div class="panel-head">
            <div>
              <span class="panel-kicker">CONVERSION</span>
              <h3>访问 → 支付转化漏斗</h3>
            </div>
            <span class="panel-hint">按会话去重 · {{ funnel.sessions || 0 }} 个访问会话</span>
          </div>
        </template>
        <div v-if="funnel.hasData" class="funnel-layout">
          <div ref="funnelRef" class="chart chart--funnel"></div>
          <div class="funnel-steps">
            <div v-for="(stage, index) in funnel.stages" :key="stage.event" class="funnel-step">
              <span class="funnel-index">0{{ index + 1 }}</span>
              <div class="funnel-step-main">
                <div class="funnel-step-line">
                  <span>{{ stage.label }}</span>
                  <strong>{{ fmtNumber(stage.count) }}</strong>
                </div>
                <div class="funnel-track"><i :style="{ width: `${stage.ratio}%` }"></i></div>
              </div>
              <span class="funnel-rate">{{ fmtRate(stage.ratio) }}</span>
            </div>
          </div>
        </div>
        <el-empty
          v-else
          description="还没有足够的埋点数据，先在前台浏览商品、加购并完成一次支付"
          :image-size="72"
        />
        <p class="funnel-note">
          口径：同一会话内依次完成访问、商品详情、加购、提交订单、支付，才计入下一层；数据从埋点上线后开始累计。
        </p>
      </el-card>

      <el-card shadow="never" class="account-card">
        <div class="account-strip">
          <div class="account-copy">
            <span class="account-label">当前账号</span>
            <strong>{{ user.userInfo?.nickname || user.userInfo?.username || '—' }}</strong>
            <el-tag size="small" :type="roleTagType">{{ roleLabel }}</el-tag>
          </div>
          <div class="account-meta">
            <span>登录地点 <b>{{ user.userInfo?.loginPlace || '广东' }}</b></span>
            <span>登录时间 <b>{{ formatTime(user.userInfo?.loginTime) || '—' }}</b></span>
          </div>
        </div>
        <div class="totals-row">
          <div><span>商品</span><strong>{{ fmtNumber(overview?.totals?.productCount) }}</strong></div>
          <div><span>分类</span><strong>{{ fmtNumber(overview?.totals?.categoryCount) }}</strong></div>
          <div><span>累计访问</span><strong>{{ fmtNumber(overview?.totals?.visitCount) }}</strong></div>
          <div><span>注册用户</span><strong>{{ fmtNumber(overview?.totals?.userCount) }}</strong></div>
          <div><span>累计订单</span><strong>{{ fmtNumber(overview?.totals?.orderCount) }}</strong></div>
        </div>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.dashboard { padding-bottom: 28px; }
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 16px;
}
.eyebrow {
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--admin-text-2);
  margin-bottom: 6px;
}
.page-head h2,
.analysis-head h3,
.panel-head h3 {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 500;
  color: var(--admin-text-1);
}
.page-head h2 { font-size: 30px; }
.page-head .sub,
.analysis-head .sub { margin: 6px 0 0; color: var(--admin-text-2); font-size: 13px; }
.head-account {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 13px;
  border: 1px solid var(--admin-border);
  border-radius: 4px;
  background: var(--admin-surface);
}
.head-account-copy { display: flex; flex-direction: column; gap: 2px; }
.head-account-copy strong { font-size: 12px; font-weight: 500; color: var(--admin-text-1); }
.head-account-copy span { font-size: 10px; color: var(--admin-text-2); }

.ops-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  border-top: 1px solid var(--admin-border);
  border-bottom: 1px solid var(--admin-border);
  margin-bottom: 26px;
}
.ops-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 15px 18px;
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
  font-size: 28px;
  line-height: 1.1;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--admin-text-1);
}
.ops-note { font-size: 11px; color: var(--admin-text-3); }
.ops-card:not(.ops-card--plain) .ops-note { color: var(--admin-primary); }

.analysis-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 7px;
}
.analysis-head h3 { font-size: 22px; }
.analysis-head > div:first-child { min-width: 0; }
.analysis-filters { display: flex; align-items: center; gap: 9px; flex-wrap: nowrap; justify-content: flex-end; flex: none; }
.range-tabs {
  display: inline-flex;
  border: 1px solid var(--admin-border);
  border-radius: 4px;
  overflow: hidden;
}
.range-tabs button {
  padding: 6px 11px;
  border: 0;
  border-right: 1px solid var(--admin-border);
  background: transparent;
  color: var(--admin-text-2);
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
}
.range-tabs button:last-child { border-right: 0; }
.range-tabs button:hover { color: var(--admin-text-1); background: var(--admin-surface); }
.range-tabs button.active { color: var(--admin-primary); background: var(--admin-surface); font-weight: 600; }
.range-picker { width: 235px; }
.analysis-filters :deep(.range-picker) { width: 235px; flex: 0 0 235px; }
.range-caption {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin: 0 0 12px;
  color: var(--admin-text-3);
  font-size: 10px;
  letter-spacing: 0.02em;
}
.analysis-body { min-height: 240px; }
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.kpi-card {
  border: 1px solid var(--admin-border);
  border-radius: 4px;
  background: var(--admin-surface);
}
.kpi-card :deep(.el-card__body) { padding: 15px 17px 14px; }
.kpi-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.kpi-label { font-size: 11px; color: var(--admin-text-2); }
.kpi-delta {
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.kpi-delta em { font-style: normal; color: var(--admin-text-3); margin-left: 2px; }
.kpi-delta.is-good { color: #4f7a68; }
.kpi-delta.is-bad { color: #a6532f; }
.kpi-delta.is-flat { color: var(--admin-text-3); }
.kpi-value {
  margin-top: 10px;
  font-family: var(--font-display);
  font-size: 25px;
  line-height: 1.15;
  font-weight: 500;
  letter-spacing: -0.02em;
  color: var(--admin-text-1);
  font-variant-numeric: tabular-nums;
}
.kpi-note { margin-top: 5px; font-size: 10px; color: var(--admin-text-3); }

.panel-grid { display: grid; gap: 16px; margin-bottom: 16px; }
.panel-grid--main { grid-template-columns: minmax(0, 1.62fr) minmax(320px, 1fr); }
.panel-grid--two { grid-template-columns: minmax(0, 1.2fr) minmax(340px, 1fr); }
.panel-card {
  border: 1px solid var(--admin-border);
  border-radius: 4px;
  background: var(--admin-surface);
}
.panel-card :deep(.el-card__header) { padding: 13px 17px 11px; border-bottom: 1px solid var(--admin-border); }
.panel-card :deep(.el-card__body) { padding: 10px 13px 12px; }
.panel-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
.panel-kicker {
  display: block;
  margin-bottom: 3px;
  color: var(--admin-text-3);
  font-size: 9px;
  letter-spacing: 0.16em;
}
.panel-head h3 { font-size: 17px; line-height: 1.2; }
.panel-hint { color: var(--admin-text-3); font-size: 10px; }
.panel-tools { display: flex; align-items: center; gap: 9px; }
.granularity-select { width: 82px; }
.chart { width: 100%; }
.chart-wrap { position: relative; }
.chart-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  background: var(--admin-surface);
  color: var(--admin-text-3);
  font-size: 12px;
  letter-spacing: 0.04em;
}
.chart--trend { height: 318px; }
.trend-note {
  margin: 8px 0 0;
  color: var(--admin-text-3);
  font-size: 11px;
  letter-spacing: 0.02em;
}
.chart--status { height: 318px; }
.chart--category { height: 300px; }
.rank-table :deep(.el-table__cell) { padding: 7px 0; }
.rank-product { display: flex; align-items: center; gap: 8px; min-width: 0; }
.rank-thumb {
  width: 30px;
  height: 36px;
  flex: none;
  border-radius: 2px;
  background: var(--admin-bg);
}
.rank-thumb--empty {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--admin-text-3);
  font-family: var(--font-display);
  font-size: 13px;
}
.rank-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--admin-text-1);
  font-size: 11px;
}

.funnel-card { margin-bottom: 16px; }
.funnel-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(300px, 1fr);
  align-items: center;
  gap: 24px;
  padding: 4px 4px 0;
}
.chart--funnel { height: 260px; }
.funnel-steps { display: flex; flex-direction: column; gap: 12px; }
.funnel-step { display: flex; align-items: center; gap: 11px; }
.funnel-index {
  color: var(--admin-text-3);
  font-size: 9px;
  letter-spacing: 0.1em;
  font-variant-numeric: tabular-nums;
  width: 18px;
}
.funnel-step-main { flex: 1; min-width: 0; }
.funnel-step-line { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 4px; }
.funnel-step-line span { color: var(--admin-text-2); font-size: 11px; }
.funnel-step-line strong {
  color: var(--admin-text-1);
  font-size: 14px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.funnel-track { height: 3px; background: var(--admin-border); overflow: hidden; }
.funnel-track i { display: block; height: 100%; background: var(--admin-primary); transition: width 0.35s ease; }
.funnel-rate {
  width: 48px;
  text-align: right;
  color: var(--admin-text-3);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}
.funnel-note { margin: 12px 2px 0; color: var(--admin-text-3); font-size: 10px; line-height: 1.6; }

.account-card {
  border: 1px solid var(--admin-border);
  border-radius: 4px;
  background: var(--admin-surface);
}
.account-card :deep(.el-card__body) { padding: 14px 17px; }
.account-strip { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.account-copy { display: flex; align-items: center; gap: 9px; }
.account-label { color: var(--admin-text-3); font-size: 10px; letter-spacing: 0.08em; }
.account-copy strong { color: var(--admin-text-1); font-size: 12px; font-weight: 500; }
.account-meta { display: flex; gap: 18px; color: var(--admin-text-3); font-size: 10px; }
.account-meta b { color: var(--admin-text-2); font-weight: 400; }
.totals-row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  margin-top: 13px;
  padding-top: 12px;
  border-top: 1px solid var(--admin-border);
}
.totals-row div { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.totals-row span { color: var(--admin-text-3); font-size: 10px; }
.totals-row strong { color: var(--admin-text-2); font-size: 12px; font-weight: 500; font-variant-numeric: tabular-nums; }

@media (max-width: 1180px) {
  .panel-grid--main,
  .panel-grid--two { grid-template-columns: minmax(0, 1fr); }
  .funnel-layout { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .chart--funnel { height: 230px; }
  .analysis-head { align-items: flex-start; flex-direction: column; gap: 12px; }
  .analysis-filters { justify-content: flex-start; flex-wrap: wrap; }
}
@media (max-width: 900px) {
  .page-head { align-items: flex-start; flex-direction: column; gap: 12px; }
  .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .page-head h2 { font-size: 26px; }
  .head-account { width: 100%; }
  .ops-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ops-card:nth-child(2) { border-right: none; }
  .ops-card:nth-child(-n + 2) { border-bottom: 1px solid var(--admin-border); }
  .kpi-grid { grid-template-columns: minmax(0, 1fr); }
  .kpi-value { font-size: 24px; }
  .range-caption { flex-direction: column; gap: 3px; }
  .range-tabs button { padding: 6px 8px; }
  .range-picker { width: 100%; }
  .analysis-filters :deep(.range-picker) { width: 100%; flex: 0 0 100%; }
  .panel-head { align-items: flex-start; flex-direction: column; gap: 5px; }
  .panel-tools { width: 100%; justify-content: space-between; }
  .chart--trend,
  .chart--status,
  .chart--category { height: 250px; }
  .account-strip { align-items: flex-start; flex-direction: column; gap: 8px; }
  .account-meta { flex-direction: column; gap: 4px; }
  .totals-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
