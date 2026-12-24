import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
router.use(authRequired('admin'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const num = value => Number(value || 0)

const pad2 = value => String(value).padStart(2, '0')
const formatDate = date => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
const parseDate = value => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''))
  if (!match) return null
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? null : date
}
const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
const dayCount = (start, end) => Math.round((end - start) / 86400000) + 1
const startOfWeek = date => addDays(date, -((date.getDay() + 6) % 7))
const startOfMonth = date => new Date(date.getFullYear(), date.getMonth(), 1)

const RANGE_LABELS = {
  today: '今日',
  '7d': '近 7 天',
  '30d': '近 30 天',
  month: '本月',
  custom: '自定义'
}

const bjToday = () => {
  const bj = new Date(Date.now() + 8 * 3600_000)
  return new Date(bj.getUTCFullYear(), bj.getUTCMonth(), bj.getUTCDate())
}

const resolveRange = query => {
  const today = bjToday()
  let key = String(query.range || '30d')
  let start
  let end = today

  if (key === 'custom') {
    start = parseDate(query.start)
    end = parseDate(query.end) || today
    if (!start) key = '30d'
  }

  if (key === 'today') {
    start = today
  } else if (key === '7d') {
    start = addDays(today, -6)
  } else if (key === '30d') {
    start = addDays(today, -29)
  } else if (key === 'month') {
    start = startOfMonth(today)
  } else if (key === 'custom' && start) {
    // 保留用户选择
  } else {
    key = '30d'
    start = addDays(today, -29)
  }

  if (start > end) [start, end] = [end, start]
  // 防止自定义范围过大拖慢统计查询
  if (dayCount(start, end) > 366) start = addDays(end, -365)

  const days = dayCount(start, end)
  const previousEnd = addDays(start, -1)
  const previousStart = addDays(previousEnd, -(days - 1))

  return {
    key,
    label: RANGE_LABELS[key] || RANGE_LABELS['30d'],
    start,
    end,
    startStr: formatDate(start),
    endStr: formatDate(end),
    endExclusive: formatDate(addDays(end, 1)),
    previousStartStr: formatDate(previousStart),
    previousEndExclusive: formatDate(addDays(previousEnd, 1)),
    days
  }
}

const rangeData = range => ({
  key: range.key,
  label: range.label,
  start: range.startStr,
  end: range.endStr,
  days: range.days
})

const queryRange = async (sql, range) => {
  const [rows] = await pool.query(sql, [range.startStr, range.endExclusive])
  return rows
}

const metricsFor = async range => {
  const [salesRows, submittedRows, refundRows, userRows] = await Promise.all([
    queryRange(
      `SELECT COALESCE(SUM(total_amount + balance_used), 0) AS gmv,
              COUNT(*) AS paidOrders,
              COUNT(DISTINCT user_id) AS payingUsers
       FROM orders
       WHERE paid_at >= ? AND paid_at < ? AND status <> 'cancelled'`,
      range
    ),
    queryRange(
      `SELECT COUNT(*) AS submittedOrders,
              COALESCE(SUM(paid_at IS NOT NULL), 0) AS paidCreatedOrders
       FROM orders
       WHERE created_at >= ? AND created_at < ?`,
      range
    ),
    queryRange(
      `SELECT COUNT(*) AS refundOrders,
              COALESCE(SUM(refund_amount), 0) AS refundAmount
       FROM after_sale
       WHERE status = 'completed'
         AND COALESCE(handled_at, created_at) >= ? AND COALESCE(handled_at, created_at) < ?`,
      range
    ),
    queryRange('SELECT COUNT(*) AS newUsers FROM user WHERE created_at >= ? AND created_at < ?', range)
  ])

  const sales = salesRows[0] || {}
  const submitted = submittedRows[0] || {}
  const refund = refundRows[0] || {}
  const gmv = num(sales.gmv)
  const paidOrders = num(sales.paidOrders)
  const submittedOrders = num(submitted.submittedOrders)
  const paidCreatedOrders = num(submitted.paidCreatedOrders)
  const refundAmount = num(refund.refundAmount)

  return {
    gmv,
    paidOrders,
    aov: paidOrders ? gmv / paidOrders : null,
    submittedOrders,
    payRate: submittedOrders ? (paidCreatedOrders / submittedOrders) * 100 : null,
    refundAmount,
    refundOrders: num(refund.refundOrders),
    refundRate: gmv ? (refundAmount / gmv) * 100 : null,
    newUsers: num(userRows[0]?.newUsers),
    payingUsers: num(sales.payingUsers)
  }
}

const changePct = (current, previous) => {
  if (current == null || previous == null) return null
  if (!previous) return current ? null : 0
  return ((current - previous) / Math.abs(previous)) * 100
}

/* 概览：成交、支付、客单、退款、新增用户，并与上一周期对比 */
router.get('/overview', async (req, res, next) => {
  try {
    const range = resolveRange(req.query)
    const previousRange = {
      ...range,
      startStr: range.previousStartStr,
      endExclusive: range.previousEndExclusive
    }
    const [current, previous] = await Promise.all([metricsFor(range), metricsFor(previousRange)])

    const keys = ['gmv', 'paidOrders', 'aov', 'payRate', 'refundAmount', 'refundRate', 'newUsers', 'payingUsers', 'submittedOrders']
    const delta = Object.fromEntries(keys.map(key => [key, changePct(current[key], previous[key])]))

    const [[productCount], [categoryCount], [visitCount], [userCount], [orderCount]] = await Promise.all([
      pool.query('SELECT COUNT(*) AS n FROM product').then(([rows]) => rows),
      pool.query('SELECT COUNT(*) AS n FROM category').then(([rows]) => rows),
      pool.query('SELECT COUNT(*) AS n FROM visit_log').then(([rows]) => rows),
      pool.query('SELECT COUNT(*) AS n FROM user').then(([rows]) => rows),
      pool.query('SELECT COUNT(*) AS n FROM orders').then(([rows]) => rows)
    ])

    const totals = {
      productCount: num(productCount?.n),
      categoryCount: num(categoryCount?.n),
      visitCount: num(visitCount?.n),
      userCount: num(userCount?.n),
      orderCount: num(orderCount?.n)
    }

    ok(res, {
      range: rangeData(range),
      current,
      previous,
      delta,
      totals,
      ...totals
    })
  } catch (e) { next(e) }
})

const bucketExpression = granularity => {
  if (granularity === 'month') return "DATE_FORMAT(paid_at, '%Y-%m-01')"
  if (granularity === 'week') return "DATE_FORMAT(DATE_SUB(DATE(paid_at), INTERVAL WEEKDAY(paid_at) DAY), '%Y-%m-%d')"
  return "DATE_FORMAT(paid_at, '%Y-%m-%d')"
}

const buildBuckets = (start, end, granularity) => {
  const buckets = []
  if (granularity === 'month') {
    let cursor = startOfMonth(start)
    while (cursor <= end) {
      buckets.push(new Date(cursor))
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
    }
    return buckets
  }
  if (granularity === 'week') {
    let cursor = startOfWeek(start)
    while (cursor <= end) {
      buckets.push(new Date(cursor))
      cursor = addDays(cursor, 7)
    }
    return buckets
  }
  let cursor = new Date(start)
  while (cursor <= end) {
    buckets.push(new Date(cursor))
    cursor = addDays(cursor, 1)
  }
  return buckets
}

const bucketLabel = (date, granularity) => {
  if (granularity === 'month') return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
  return `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

// 周/月趋势固定看最近 12 个完整周期，不随上方经营周期筛选变化
const fixedTrendRange = granularity => {
  const today = bjToday()

  if (granularity === 'month') {
    const currentMonth = startOfMonth(today)
    const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 11, 1)
    const nextMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
    const end = addDays(nextMonth, -1)
    return {
      key: 'trend-12m',
      label: '最近 12 个月',
      start,
      end,
      startStr: formatDate(start),
      endStr: formatDate(end),
      endExclusive: formatDate(nextMonth),
      days: dayCount(start, end)
    }
  }

  if (granularity === 'week') {
    const currentWeek = startOfWeek(today)
    const start = addDays(currentWeek, -7 * 11)
    const end = addDays(currentWeek, 6)
    const endExclusive = addDays(currentWeek, 7)
    return {
      key: 'trend-12w',
      label: '最近 12 周',
      start,
      end,
      startStr: formatDate(start),
      endStr: formatDate(end),
      endExclusive: formatDate(endExclusive),
      days: dayCount(start, end)
    }
  }

  return null
}

/* 成交趋势：按日跟随筛选周期；按周/月固定最近 12 个周期 */
router.get('/trend', async (req, res, next) => {
  try {
    const selectedRange = resolveRange(req.query)
    const requested = String(req.query.granularity || 'day')
    const granularity = ['day', 'week', 'month'].includes(requested) ? requested : 'day'
    const range = fixedTrendRange(granularity) || selectedRange
    const bucketExpr = bucketExpression(granularity)

    const [rows] = await pool.query(
      `SELECT ${bucketExpr} AS bucket,
              COALESCE(SUM(total_amount + balance_used), 0) AS amount,
              COUNT(*) AS count
       FROM orders
       WHERE paid_at >= ? AND paid_at < ? AND status <> 'cancelled'
       GROUP BY bucket
       ORDER BY bucket`,
      [range.startStr, range.endExclusive]
    )
    const byBucket = new Map(rows.map(row => [String(row.bucket), row]))

    const points = buildBuckets(range.start, range.end, granularity).map(bucket => {
      const key = formatDate(bucket)
      const hit = byBucket.get(key) || {}
      const amount = num(hit.amount)
      const count = num(hit.count)
      return {
        bucket: key,
        label: bucketLabel(bucket, granularity),
        date: key,
        amount,
        count,
        aov: count ? amount / count : null
      }
    })

    ok(res, { range: rangeData(range), granularity, points })
  } catch (e) { next(e) }
})

const ORDER_STATUSES = [
  ['pending_payment', '待付款'],
  ['pending_receipt', '待收货'],
  ['pending_review', '待评价'],
  ['completed', '已完成'],
  ['after_sale', '售后中'],
  ['cancelled', '已取消']
]

/* 订单状态结构：用于看支付、履约、取消和售后占比 */
router.get('/order-status', async (req, res, next) => {
  try {
    const range = resolveRange(req.query)
    const rows = await queryRange(
      `SELECT status, COUNT(*) AS count, COALESCE(SUM(total_amount + balance_used), 0) AS amount
       FROM orders
       WHERE created_at >= ? AND created_at < ?
       GROUP BY status`,
      range
    )
    const byStatus = new Map(rows.map(row => [row.status, row]))
    const total = rows.reduce((sum, row) => sum + num(row.count), 0)
    const items = ORDER_STATUSES.map(([status, label]) => {
      const hit = byStatus.get(status) || {}
      const count = num(hit.count)
      return {
        status,
        label,
        count,
        amount: num(hit.amount),
        ratio: total ? (count / total) * 100 : 0
      }
    })
    ok(res, { range: rangeData(range), total, items })
  } catch (e) { next(e) }
})

/* 品类销售贡献：按一级分类统计销售额、销量和订单数 */
router.get('/category-sales', async (req, res, next) => {
  try {
    const range = resolveRange(req.query)
    const rows = await queryRange(
      `SELECT COALESCE(pc.id, cc.id) AS id,
              COALESCE(pc.name, cc.name) AS name,
              COALESCE(SUM(oi.price * oi.quantity), 0) AS amount,
              COALESCE(SUM(oi.quantity), 0) AS units,
              COUNT(DISTINCT o.id) AS orders
       FROM order_item oi
       JOIN orders o ON o.id = oi.order_id
       JOIN product p ON p.id = oi.product_id
       JOIN category cc ON cc.id = p.category_id
       LEFT JOIN category pc ON pc.id = cc.parent_id
       WHERE o.paid_at >= ? AND o.paid_at < ? AND o.status <> 'cancelled'
       GROUP BY COALESCE(pc.id, cc.id), COALESCE(pc.name, cc.name)
       ORDER BY amount DESC`,
      range
    )
    const total = rows.reduce((sum, row) => sum + num(row.amount), 0)
    const items = rows.map(row => ({
      id: num(row.id),
      name: row.name,
      amount: num(row.amount),
      units: num(row.units),
      orders: num(row.orders),
      ratio: total ? (num(row.amount) / total) * 100 : 0
    }))
    ok(res, { range: rangeData(range), total, items })
  } catch (e) { next(e) }
})

/* 商品销售榜：按成交额或销量排序，默认取前 10 */
router.get('/product-ranking', async (req, res, next) => {
  try {
    const range = resolveRange(req.query)
    const sort = req.query.sort === 'units' ? 'units' : 'amount'
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10))
    const [rows] = await pool.query(
      `SELECT oi.product_id AS id,
              MAX(oi.product_name) AS name,
              MAX(COALESCE(p.image, oi.image)) AS image,
              COALESCE(SUM(oi.price * oi.quantity), 0) AS amount,
              COALESCE(SUM(oi.quantity), 0) AS units,
              COUNT(DISTINCT o.id) AS orders
       FROM order_item oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN product p ON p.id = oi.product_id
       WHERE o.paid_at >= ? AND o.paid_at < ? AND o.status <> 'cancelled'
       GROUP BY oi.product_id
       ORDER BY ${sort === 'units' ? 'units' : 'amount'} DESC
       LIMIT ?`,
      [range.startStr, range.endExclusive, limit]
    )
    ok(res, {
      range: rangeData(range),
      sort,
      items: rows.map(row => ({
        id: num(row.id),
        name: row.name,
        image: row.image,
        amount: num(row.amount),
        units: num(row.units),
        orders: num(row.orders)
      }))
    })
  } catch (e) { next(e) }
})

/* 访问 → 支付转化漏斗：按会话去重，要求用户依次经过每一层 */
const FUNNEL_STAGES = [
  ['page_view', '访问'],
  ['product_view', '商品详情'],
  ['add_cart', '加入购物车'],
  ['order_created', '提交订单'],
  ['pay_success', '支付成功']
]

router.get('/funnel', async (req, res, next) => {
  try {
    const range = resolveRange(req.query)
    const [rows] = await pool.query(
      `SELECT session_id, event_type
       FROM analytics_event
       WHERE created_at >= ? AND created_at < ?
       ORDER BY created_at ASC`,
      [range.startStr, range.endExclusive]
    )

    const eventsBySession = new Map()
    for (const row of rows) {
      if (!row.session_id) continue
      if (!eventsBySession.has(row.session_id)) eventsBySession.set(row.session_id, new Set())
      eventsBySession.get(row.session_id).add(row.event_type)
    }

    // 用集合做嵌套：只有完成前一层，才计入下一层，避免各阶段独立去重导致倒挂
    const stages = FUNNEL_STAGES.map(([event, label]) => ({ event, label, count: 0 }))
    for (const events of eventsBySession.values()) {
      let passed = true
      stages.forEach(stage => {
        if (!passed) return
        if (!events.has(stage.event)) {
          passed = false
          return
        }
        stage.count += 1
      })
    }

    const base = stages[0]?.count || 0
    const items = stages.map((stage, index) => ({
      ...stage,
      ratio: base ? (stage.count / base) * 100 : 0,
      stepRate: index === 0 ? 100 : (stages[index - 1].count ? (stage.count / stages[index - 1].count) * 100 : 0),
      drop: index === 0 ? 0 : Math.max(0, stages[index - 1].count - stage.count)
    }))

    ok(res, {
      range: rangeData(range),
      hasData: base > 0,
      sessions: base,
      stages: items
    })
  } catch (e) { next(e) }
})

/* 兼容旧首页图表：年度月度成交额 / 商品数量分布 */
router.get('/monthly', async (req, res, next) => {
  try {
    const year = Number(req.query.year) || bjToday().getFullYear()
    const [rows] = await pool.query(
      `SELECT MONTH(paid_at) AS month, SUM(total_amount + balance_used) AS amount, COUNT(*) AS count
       FROM orders WHERE YEAR(paid_at) = ? AND status != 'cancelled'
       GROUP BY MONTH(paid_at)`,
      [year]
    )
    const data = Array.from({ length: 12 }, (_, i) => {
      const hit = rows.find(r => r.month === i + 1)
      return { month: i + 1, amount: hit ? Number(hit.amount) : 0, count: hit ? hit.count : 0 }
    })
    ok(res, { year, months: data })
  } catch (e) { next(e) }
})

router.get('/category-distribution', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT pc.id, pc.name, COUNT(DISTINCT p.id) AS count
       FROM category pc
       LEFT JOIN category cc ON cc.parent_id = pc.id
       LEFT JOIN product p ON (p.category_id = cc.id OR p.category_id = pc.id)
       WHERE pc.level = 1
       GROUP BY pc.id, pc.name ORDER BY count DESC, pc.id`
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

export default router
