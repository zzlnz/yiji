import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'artifacts/report/analytics.json'), 'utf8'))
const OUT = path.join(ROOT, 'artifacts/report/charts')
const ECHARTS = path.join(ROOT, 'micro-mall/node_modules/echarts/dist/echarts.min.js')
fs.mkdirSync(OUT, { recursive: true })

const n = v => Number(v || 0)
const money = v => '¥' + n(v).toLocaleString('zh-CN', { maximumFractionDigits: 0 })
const wan = v => n(v) >= 10000 ? `¥${(n(v) / 10000).toFixed(2)} 万` : money(v)

const C = {
  paper: '#FBF8F2',
  ink: '#241F1A',
  muted: '#7D7468',
  line: '#D8CDC0',
  soft: '#E9DFD2',
  terra: '#B85C38',
  terra2: '#D08A63',
  blue: '#3E5C6B',
  sage: '#7E8E72',
  gold: '#C49A5A',
  plum: '#7A5B62',
  brown: '#8C6A4F'
}
const palette = [C.terra, C.brown, C.gold, C.sage, C.blue, C.plum, '#A98B73']

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars', '--force-color-profile=srgb']
})

const sleep = ms => new Promise(r => setTimeout(r, ms))

function baseHtml({ width, height, kicker, title, sub, source, body, extraCss = '' }) {
  return `<!doctype html><html><head><meta charset="utf-8">
<style>
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:${C.paper};width:${width}px;height:${height}px;overflow:hidden}
  body{font-family:"Hiragino Sans GB","PingFang SC","Microsoft YaHei",sans-serif;color:${C.ink}}
  .frame{position:relative;width:${width}px;height:${height}px;padding:46px 58px 34px;background:${C.paper};overflow:hidden}
  .frame:before{content:"";position:absolute;left:58px;right:58px;top:22px;height:1px;background:${C.line}}
  .kicker{margin-top:16px;font-family:Georgia,"Times New Roman",serif;font-size:14px;letter-spacing:3.2px;color:${C.terra}}
  h1{font-family:"Songti SC","Source Han Serif SC",serif;font-weight:600;font-size:42px;line-height:1.18;margin:8px 0 6px;letter-spacing:1px}
  .sub{font-size:16px;line-height:1.6;color:${C.muted};letter-spacing:.2px}
  .source{position:absolute;left:58px;right:58px;bottom:16px;padding-top:7px;border-top:1px solid ${C.soft};font-size:11.5px;color:#9A9084;letter-spacing:.3px}
  ${extraCss}
</style></head><body><div class="frame">
  <div class="kicker">${kicker}</div><h1>${title}</h1><div class="sub">${sub}</div>
  ${body}
  <div class="source">${source}</div>
</div></body></html>`
}

async function renderHtml(html, width, height, file) {
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 1.6 })
  await page.setContent(html, { waitUntil: 'domcontentloaded' })
  await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready })
  await sleep(250)
  await page.screenshot({ path: file, fullPage: true })
  const stat = fs.statSync(file)
  if (stat.size < 15000) throw new Error(`chart too small: ${file}`)
  const dim = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }))
  console.log(`${path.basename(file)} ${dim.w}x${dim.h} ${(stat.size / 1024).toFixed(0)}KB`)
  await page.close()
}

async function renderChart({ width, height, kicker, title, sub, source, option, extraCss = '' }) {
  const chartHeight = height - 190
  const html = baseHtml({
    width, height, kicker, title, sub, source,
    body: `<div id="chart" style="height:${chartHeight}px;margin-top:4px"></div>`,
    extraCss
  })
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 1.6 })
  await page.setContent(html, { waitUntil: 'domcontentloaded' })
  await page.addScriptTag({ path: ECHARTS })
  await page.evaluate(opt => {
    const el = document.getElementById('chart')
    const chart = echarts.init(el, null, { renderer: 'canvas' })
    chart.setOption(opt)
    window.__chart = chart
  }, option)
  await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready })
  await sleep(1700)
  const file = path.join(OUT, `${kickerFile(kicker)}-${titleFile(title)}.png`)
  await page.screenshot({ path: file, fullPage: true })
  const dim = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }))
  const stat = fs.statSync(file)
  if (stat.size < 15000) throw new Error(`chart too small: ${file}`)
  console.log(`${path.basename(file)} ${dim.w}x${dim.h} ${(stat.size / 1024).toFixed(0)}KB`)
  await page.close()
  return file
}

let seq = 0
const names = new Map()
function kickerFile(kicker) { return String(++seq).padStart(2, '0') + '-' + kickerTitle(kicker) }
function titleFile(title) { return title.replace(/[\\/:*?"<>|\s]/g, '').slice(0, 28) }
function kickerTitle(kicker) { return kicker.split('/').pop().trim().replace(/\s+/g, '') }

// ---------- 1. 系统功能树 ----------
const cGroups = [
  ['首页与内容', 12, 'Home / Search / Category / Brand'],
  ['交易', 9, 'Detail / Cart / Checkout / Orders'],
  ['会员', 11, 'Login / Mine / Wallet / Coupons'],
  ['消息客服', 2, 'Message / Chat'],
  ['布局', 1, 'ShopLayout']
]
const bGroups = [
  ['登录与首页', 3, 'Login / Dashboard / AdminLayout'],
  ['商品', 2, 'CategoryManage / ProductManage'],
  ['交易', 3, 'Order / AfterSale / Invoice'],
  ['营销', 3, 'Coupon / Seckill / Banner'],
  ['内容', 2, 'Article / Topic'],
  ['用户与服务', 3, 'User / Review / ServiceWorkbench'],
  ['系统与个人', 2, 'AdminLog / Profile']
]
const groupNode = ([name, count, sample], color) => ({
  name: `${name}  ${count} 视图`,
  value: count,
  itemStyle: { color },
  label: { position: 'right', formatter: `{name|${name}}  {count|${count} 视图}\n{sample|${sample}}`, rich: {
    name: { fontSize: 20, fontWeight: 600, color: C.ink, lineHeight: 24 },
    count: { fontSize: 14, color: color, lineHeight: 24 },
    sample: { fontSize: 12, color: C.muted, lineHeight: 17 }
  } }
})
const functionTree = {
  backgroundColor: 'transparent',
  tooltip: { show: false },
  series: [{
    type: 'tree',
    orient: 'LR',
    top: '13%', left: '5%', right: '43%', bottom: '7%',
    symbol: 'circle',
    symbolSize: 8,
    initialTreeDepth: -1,
    roam: false,
    expandAndCollapse: false,
    animationDuration: 900,
    lineStyle: { color: C.line, width: 1.3, curveness: 0.55 },
    label: { position: 'right', verticalAlign: 'middle', align: 'left' },
    data: [{
      name: '衣集 YIJI\n53 视图 · 2 条业务线',
      value: 53,
      itemStyle: { color: C.terra, borderColor: C.paper, borderWidth: 3 },
      label: { position: 'top', align: 'left', offset: [0, -8], formatter: '{title|衣集 YIJI}\n{sub|53 个视图 · 2 条业务线}', rich: {
        title: { fontSize: 26, fontFamily: 'Songti SC', fontWeight: 600, color: C.ink, lineHeight: 32 },
        sub: { fontSize: 14, color: C.muted, lineHeight: 21 }
      } },
      children: [
        {
          name: 'C 端商城  35 视图', value: 35,
          itemStyle: { color: C.terra },
          label: { position: 'top', offset: [0, -26], formatter: '{name|C 端商城}\n{count|35 个视图}', rich: {
            name: { fontSize: 20, fontWeight: 700, color: C.terra, lineHeight: 26 },
            count: { fontSize: 13, color: C.muted, lineHeight: 18 }
          } },
          children: cGroups.map((g, i) => groupNode(g, ['#C46A46', '#CE7C58', '#D78E6C', '#E0A181', '#E8B69B'][i]))
        },
        {
          name: 'B 端后台  18 视图', value: 18,
          itemStyle: { color: C.blue },
          label: { position: 'top', offset: [0, -26], formatter: '{name|B 端后台}\n{count|18 个视图}', rich: {
            name: { fontSize: 20, fontWeight: 700, color: C.blue, lineHeight: 26 },
            count: { fontSize: 13, color: C.muted, lineHeight: 18 }
          } },
          children: bGroups.map((g, i) => groupNode(g, ['#4D6C7A', '#5C7C8A', '#6C8C99', '#7E9DA9', '#91ADB7', '#A5BEC7', '#B9CFD6'][i]))
        }
      ]
    }]
  }]
}
await renderChart({
  width: 1600, height: 1080,
  kicker: 'YIJI / SYSTEM MAP',
  title: '系统功能树',
  sub: '53 个视图按 C 端“逛—选—买—收”与 B 端“商品—交易—营销—服务”组织，两条线共用一套工程。',
  source: '数据来源：micro-mall/src/views 页面文件与 router 路由表（2026-12-06 统计）',
  option: functionTree
})

// ---------- 2. 数据表结构树 ----------
const groupColors = [C.terra, C.brown, C.gold, C.sage, C.blue]
const tableNodes = DATA.tableGroups.map((g, gi) => {
  const total = g.tables.reduce((s, t) => s + n(g[t]), 0)
  return {
    name: `${g.name}\n${g.tables.length} 表 / ${total.toLocaleString()} 行`,
    value: g.tables.length,
    itemStyle: { color: groupColors[gi] },
    lineStyle: { color: groupColors[gi], width: 1.4 },
    label: { position: 'top', align: 'center', offset: [0, -8], backgroundColor: C.paper, padding: [3, 6], formatter: `{name|${g.name}}\n{meta|${g.tables.length} 表 · ${total.toLocaleString()} 行}`, rich: {
      name: { fontSize: 22, fontWeight: 600, color: C.ink, lineHeight: 27 },
      meta: { fontSize: 14, color: groupColors[gi], lineHeight: 19 }
    } },
    children: g.tables.map(t => ({
      name: `${t}  ${n(g[t]).toLocaleString()}`,
      value: 1,
      itemStyle: { color: groupColors[gi] },
      label: { position: 'right', align: 'left', formatter: `{t|${t}}  {c|${n(g[t]).toLocaleString()}}`, rich: {
        t: { fontSize: 18, color: C.ink, fontFamily: 'Menlo,monospace', lineHeight: 22 },
        c: { fontSize: 16, color: C.muted, fontFamily: 'Menlo,monospace', lineHeight: 22 }
      } }
    }))
  }
})
const dataTree = {
  backgroundColor: 'transparent',
  series: [{
    type: 'tree',
    orient: 'LR',
    top: '13%', left: '20%', right: '26%', bottom: '3%',
    symbol: 'circle', symbolSize: 5,
    initialTreeDepth: -1, roam: false, expandAndCollapse: false,
    animationDuration: 900,
    lineStyle: { color: C.line, width: 1.1, curveness: 0.4 },
    label: { position: 'right', verticalAlign: 'middle', fontSize: 18, color: C.ink },
    data: [{
      name: 'micro_mall\n32 张表',
      value: 32,
      itemStyle: { color: C.ink, borderColor: C.paper, borderWidth: 3 },
      label: { position: 'left', align: 'right', offset: [-10, 0], formatter: '{title|micro_mall}\n{sub|32 张表 · 5 个业务域 · 27,584 行}', rich: {
        title: { fontSize: 32, fontFamily: 'Menlo,monospace', fontWeight: 700, color: C.ink, lineHeight: 38 },
        sub: { fontSize: 15, color: C.muted, lineHeight: 22 }
      } },
      children: tableNodes
    }]
  }]
}
await renderChart({
  width: 1500, height: 1650,
  kicker: 'YIJI / DATA MAP',
  title: '数据表结构树',
  sub: '32 张表按业务域分组；右侧数字为该表当前记录数，系统与统计域包含 2.7 万条访问日志。',
  source: '数据来源：MySQL micro_mall，SHOW TABLES 与逐表 COUNT(*)（2026-12-06 20:07）',
  option: dataTree
})

// ---------- 3. 分类结构旭日图 ----------
const catPalette = ['#B85C38', '#8C6A4F', '#C49A5A', '#7E8E72', '#3E5C6B', '#7A5B62', '#A98B73']
const catShades = [
  ['#B85C38', '#C97A57', '#D99A7C'],
  ['#8C6A4F', '#A98366', '#C4A188'],
  ['#C49A5A', '#D3B078', '#E2C79B'],
  ['#7E8E72', '#98A88C', '#B3C0A8'],
  ['#3E5C6B', '#5C7A88', '#7F9AA6'],
  ['#7A5B62', '#96777E', '#B2959B'],
  ['#A98B73', '#BDA48F', '#D1BDAC']
]
const productCount = new Map(DATA.categoryProducts.map(x => [x.id, n(x.products)]))
const parentById = new Map()
DATA.categoryTree.filter(c => !c.parent_id).forEach((p, i) => {
  parentById.set(p.id, { name: p.name, itemStyle: { color: catPalette[i] }, children: [], shade: catShades[i] })
})
DATA.categoryTree.filter(c => c.parent_id).forEach(ch => {
  const parent = parentById.get(ch.parent_id)
  if (parent) {
    const v = productCount.get(ch.id) || 0
    parent.children.push({ name: ch.name, value: v, itemStyle: { color: parent.shade[parent.children.length % 3] } })
  }
})
const categoryRoot = [...parentById.values()].map(p => {
  const { shade, ...rest } = p
  return { ...rest, value: p.children.reduce((s, c) => s + c.value, 0) }
})
const sunburst = {
  backgroundColor: 'transparent',
  series: [{
    type: 'sunburst',
    data: categoryRoot,
    radius: ['14%', '86%'],
    center: ['50%', '52%'],
    sort: null,
    nodeClick: false,
    emphasis: { focus: 'ancestor' },
    itemStyle: { borderColor: C.paper, borderWidth: 2 },
    levels: [
      {},
      { r0: '14%', r: '53%', label: { rotate: 0, fontSize: 22, fontWeight: 700, color: '#fff' } },
      { r0: '53%', r: '86%', label: { rotate: 0, fontSize: 15, color: C.ink, minAngle: 6 } }
    ]
  }]
}
await renderChart({
  width: 1600, height: 1300,
  kicker: 'YIJI / CATEGORY',
  title: '商品分类旭日图',
  sub: '7 个一级分类展开为 21 个二级分类；扇区面积按在售商品数计，外套与大衣 8 款最宽。',
  source: '数据来源：category 表 28 条记录与 product 表 40 款在售商品（按 category_id 汇总）',
  option: sunburst
})

// ---------- 4. 分类销售矩形树图 ----------
const treemapData = DATA.categories.map((c, i) => ({
  name: `${c.name}\n${wan(c.sales)}\n${n(c.products)} 款 · 售出 ${n(c.sold)} 件`,
  value: n(c.sales),
  itemStyle: { color: catPalette[i] }
}))
const treemap = {
  backgroundColor: 'transparent',
  series: [{
    type: 'treemap',
    data: treemapData,
    width: '94%', height: '86%', left: '3%', top: '4%',
    roam: false, nodeClick: false, breadcrumb: { show: false },
    visibleMin: 10,
    label: {
      show: true,
      formatter: '{b}',
      fontSize: 15,
      fontWeight: 600,
      color: '#fff',
      lineHeight: 24,
      overflow: 'break'
    },
    upperLabel: { show: false },
    itemStyle: { borderColor: C.paper, borderWidth: 4, gapWidth: 3 },
    levels: [{ itemStyle: { borderWidth: 0, gapWidth: 4 } }]
  }]
}
await renderChart({
  width: 1900, height: 1250,
  kicker: 'YIJI / SALES',
  title: '一级分类成交矩形树图',
  sub: '面积代表非取消订单的成交额，外套与大衣以 ¥1.62 万居首，占全部成交额的 38.8%。',
  source: '数据来源：orders / order_item / product / category 联表，排除 cancelled 订单（2026-09—12）',
  option: treemap
})

// ---------- 5. 月度交易趋势 ----------
const months = DATA.monthly.map(m => m.month.slice(5) + ' 月')
const monthOrders = DATA.monthly.map(m => n(m.count))
const monthAmount = DATA.monthly.map(m => n(m.amount))
const monthly = {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  legend: { top: 8, right: 28, itemWidth: 16, itemHeight: 8, textStyle: { color: C.muted, fontSize: 13 } },
  grid: { left: 82, right: 96, top: 70, bottom: 54 },
  xAxis: { type: 'category', data: months, axisLine: { lineStyle: { color: C.line } }, axisTick: { show: false }, axisLabel: { color: C.muted, fontSize: 15 } },
  yAxis: [
    { type: 'value', max: 35, name: '订单数 / 单', nameTextStyle: { color: C.muted, fontSize: 12, padding: [0, 0, 8, 0] }, splitLine: { lineStyle: { color: C.soft } }, axisLabel: { color: C.muted, fontSize: 12 } },
    { type: 'value', max: 28000, name: '成交额 / 元', nameTextStyle: { color: C.muted, fontSize: 12, padding: [0, 0, 8, 0] }, splitLine: { show: false }, axisLabel: { color: C.muted, fontSize: 12 } }
  ],
  series: [
    {
      name: '订单数', type: 'bar', data: monthOrders.map((v, i) => ({ value: v, label: { show: i >= 2, position: 'insideTop', color: '#fff', fontSize: 20, fontWeight: 600, formatter: `${v} 单`, offset: [0, 8] } })), barWidth: 54,
      itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#D08A63' }, { offset: 1, color: '#B85C38' }] }, borderRadius: [3, 3, 0, 0] },
    },
    {
      name: '成交额', type: 'line', yAxisIndex: 1, data: monthAmount, smooth: true,
      symbol: 'circle', symbolSize: 9, lineStyle: { width: 2.6, color: C.blue }, itemStyle: { color: C.blue, borderColor: C.paper, borderWidth: 2 },
      label: { show: false },
      markLine: {
        silent: true, symbol: 'none',
        lineStyle: { type: 'dashed', color: C.gold, width: 1.4 },
        label: { position: 'insideEndTop', color: C.gold, fontSize: 12, formatter: '月均 ¥1.04 万' },
        data: [{ type: 'average' }]
      }
    }
  ]
}
await renderChart({
  width: 2000, height: 1200,
  kicker: 'YIJI / TREND',
  title: '月度成交与订单趋势',
  sub: '演示数据覆盖 2026 年 9—12 月：11 月 28 单、¥2.31 万；12 月截至 6 日已 16 单、¥1.59 万。',
  source: '数据来源：orders 表按 MONTH(created_at) 聚合，排除 cancelled 订单',
  option: monthly
})

// ---------- 6. 订单履约漏斗 ----------
const funnelData = [
  { value: 51, name: '全部订单 · 100%', itemStyle: { color: '#D9B49A' }, label: { color: C.ink } },
  { value: 47, name: '有效订单 · 92.2%', itemStyle: { color: '#CE8D69' } },
  { value: 37, name: '已付款 · 72.5%', itemStyle: { color: '#B85C38' } },
  { value: 17, name: '已完成 · 33.3%', itemStyle: { color: '#8C4329' } }
]
const funnel = {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'item', formatter: '{b}: {c} 单' },
  series: [{
    type: 'funnel',
    left: '13%', right: '13%', top: '5%', bottom: '10%',
    minSize: '30%', maxSize: '94%', sort: 'descending', gap: 5,
    label: { show: true, position: 'inside', formatter: '{b}\n{c} 单', fontSize: 17, fontWeight: 600, color: '#fff' },
    itemStyle: { borderColor: C.paper, borderWidth: 2 },
    emphasis: { label: { fontSize: 19 } },
    data: funnelData
  }]
}
await renderChart({
  width: 1700, height: 1250,
  kicker: 'YIJI / ORDER FLOW',
  title: '订单履约漏斗',
  sub: '51 单中取消 4 单、待付款 10 单；已付款 37 单，最终完成 17 单，整体完成率 33.3%。',
  source: '数据来源：orders.status 六类状态聚合（completed / pending_payment / pending_receipt / pending_review / cancelled / after_sale）',
  option: funnel
})

// ---------- 7. 价格带与库存 ----------
const priceBands = DATA.priceBands.map(x => ({ name: x.band, value: n(x.count) }))
const stockData = [
  { name: '缺货 0', value: n(DATA.stock.zero), color: C.terra },
  { name: '低库存 1–9', value: n(DATA.stock.low), color: '#D08A63' },
  { name: '中库存 10–19', value: n(DATA.stock.mid), color: C.gold },
  { name: '充足 20+', value: n(DATA.stock.high), color: C.sage }
]
const priceStock = {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  title: [
    { text: '商品价格带', left: '6%', top: 2, textStyle: { fontSize: 17, color: C.ink, fontWeight: 600 } },
    { text: 'SKU 库存结构', left: '55%', top: 2, textStyle: { fontSize: 17, color: C.ink, fontWeight: 600 } }
  ],
  grid: [
    { left: '7%', width: '38%', top: 58, bottom: 46 },
    { left: '57%', width: '36%', top: 58, bottom: 46 }
  ],
  xAxis: [
    { type: 'category', gridIndex: 0, data: priceBands.map(x => x.name), axisLine: { lineStyle: { color: C.line } }, axisTick: { show: false }, axisLabel: { color: C.muted, fontSize: 12 } },
    { type: 'value', gridIndex: 1, splitLine: { lineStyle: { color: C.soft } }, axisLabel: { color: C.muted, fontSize: 11 } }
  ],
  yAxis: [
    { type: 'value', gridIndex: 0, splitLine: { lineStyle: { color: C.soft } }, axisLabel: { color: C.muted, fontSize: 11 } },
    { type: 'category', gridIndex: 1, data: stockData.map(x => x.name), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: C.muted, fontSize: 12 } }
  ],
  series: [
    {
      type: 'bar', xAxisIndex: 0, yAxisIndex: 0, data: priceBands.map((x, i) => ({ value: x.value, itemStyle: { color: [C.terra, C.terra2, C.gold, C.sage, C.blue][i] } })),
      barWidth: 42, label: { show: true, position: 'top', color: C.ink, fontSize: 12, fontWeight: 600, formatter: '{c} 款' }
    },
    {
      type: 'bar', xAxisIndex: 1, yAxisIndex: 1, data: stockData.map(x => ({ value: x.value, itemStyle: { color: x.color } })),
      barWidth: 26, label: { show: true, position: 'right', color: C.ink, fontSize: 12, formatter: '{c} 个' }
    }
  ]
}
await renderChart({
  width: 2000, height: 1050,
  kicker: 'YIJI / PRODUCT & STOCK',
  title: '价格带与库存结构',
  sub: '40 款在售商品中 22 款集中在 ¥300–599；287 个 SKU 中 40 个缺货（13.9%），但没有整款售罄。',
  source: '数据来源：product 表 40 款在售商品；product_sku 表 287 个 SKU 的 stock 字段',
  option: priceStock
})

// ---------- 8. 会员与营销资产 ----------
function donutSeries(center, data, colors, name) {
  return {
    type: 'pie', radius: ['44%', '66%'], center, avoidLabelOverlap: true,
    label: { show: false }, labelLine: { show: false },
    itemStyle: { borderColor: C.paper, borderWidth: 3 },
    data: data.map((v, i) => ({ value: v, name: name[i], itemStyle: { color: colors[i] } }))
  }
}
const member = {
  backgroundColor: 'transparent',
  title: [
    { text: '27.7%', left: '13.5%', top: '38%', textStyle: { fontSize: 26, color: C.terra, fontWeight: 700 } },
    { text: '优惠券使用率', left: '11.4%', top: '47%', textStyle: { fontSize: 12, color: C.muted, fontWeight: 400 } },
    { text: '13 / 47 已使用', left: '11.4%', top: '52%', textStyle: { fontSize: 11, color: '#9A9084', fontWeight: 400 } },
    { text: '4.86', left: '47%', top: '38%', textStyle: { fontSize: 26, color: C.blue, fontWeight: 700 } },
    { text: '平均评分', left: '46.4%', top: '47%', textStyle: { fontSize: 12, color: C.muted, fontWeight: 400 } },
    { text: '18 五星 · 3 四星', left: '44.9%', top: '52%', textStyle: { fontSize: 11, color: '#9A9084', fontWeight: 400 } },
    { text: '100%', left: '80%', top: '38%', textStyle: { fontSize: 26, color: C.sage, fontWeight: 700 } },
    { text: '问答响应率', left: '78.8%', top: '47%', textStyle: { fontSize: 12, color: C.muted, fontWeight: 400 } },
    { text: '26 已答 · 19 回复', left: '77.2%', top: '52%', textStyle: { fontSize: 11, color: '#9A9084', fontWeight: 400 } }
  ],
  series: [
    donutSeries(['18%', '55%'], [13, 34], [C.terra, '#E3D4C3'], ['已使用', '未使用']),
    donutSeries(['50%', '55%'], [18, 3], [C.blue, '#C9D6DA'], ['五星', '四星']),
    donutSeries(['82%', '55%'], [26], [C.sage], ['已答'])
  ]
}
await renderChart({
  width: 2000, height: 1150,
  kicker: 'YIJI / MEMBER',
  title: '会员与营销资产',
  sub: '优惠券使用率 27.7%，评价均分 4.86，商品问答 100% 已答；会员运营已形成“领券—下单—评价—答疑”的闭环。',
  source: '数据来源：user_coupon 47 条、review 21 条、product_qa 26 条与 product_qa_reply 19 条',
  option: member
})

// ---------- 9. 测试质量矩阵 ----------
const testSuites = [
  { name: '构建', total: 1, pass: 1 },
  { name: 'E2E', total: 2, pass: 2 },
  { name: 'API', total: 28, pass: 28 },
  { name: '验收', total: 57, pass: 57 }
]
const testChart = {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  title: [
    { text: '88 / 88', left: '7%', top: '31%', textStyle: { fontSize: 40, color: C.terra, fontWeight: 700 } },
    { text: '用例全部通过', left: '7.4%', top: '45%', textStyle: { fontSize: 15, color: C.ink, fontWeight: 600 } },
    { text: '通过率 100%  ·  差异 0 项', left: '7.4%', top: '52%', textStyle: { fontSize: 12, color: C.muted, fontWeight: 400 } },
    { text: '构建 1  ·  API 28  ·  验收 57  ·  E2E 2', left: '7.4%', top: '58%', textStyle: { fontSize: 12, color: C.sage, fontWeight: 500 } }
  ],
  grid: { left: '40%', right: '7%', top: 42, bottom: 38 },
  xAxis: { type: 'value', max: 65, splitLine: { lineStyle: { color: C.soft } }, axisLabel: { color: C.muted, fontSize: 11 } },
  yAxis: { type: 'category', data: testSuites.map(x => x.name), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: C.ink, fontSize: 15 } },
  series: [{
    type: 'bar',
    data: testSuites.map(x => ({ value: x.total, itemStyle: { color: x.name === '验收' ? C.blue : x.name === 'API' ? C.terra : x.name === 'E2E' ? C.gold : C.sage } })),
    barWidth: 30,
    label: { show: true, position: 'right', color: C.ink, fontSize: 14, fontWeight: 600, formatter: '{c} 项' }
  }]
}
await renderChart({
  width: 1900, height: 1000,
  kicker: 'YIJI / QUALITY',
  title: '测试质量矩阵',
  sub: '构建 1 项、API 28 项、验收 57 项、E2E 2 项，共 88 项全部通过；三条链路覆盖接口、权限与真实浏览器。',
  source: '数据来源：2026-12-06 复测，npm run build / test:api / test:acceptance / test:e2e / test:e2e:admin',
  option: testChart
})

console.log('charts done')
await browser.close()
