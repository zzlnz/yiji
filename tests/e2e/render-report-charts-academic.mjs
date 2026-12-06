import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'artifacts/report/analytics.json'), 'utf8'))
const OUT = path.join(ROOT, 'artifacts/report/charts-academic')
const ECHARTS = path.join(ROOT, 'micro-mall/node_modules/echarts/dist/echarts.min.js')
fs.mkdirSync(OUT, { recursive: true })

const n = v => Number(v || 0)
const money = v => '¥' + n(v).toLocaleString('zh-CN', { maximumFractionDigits: 0 })
const pct = (a, b) => `${(n(a) / n(b) * 100).toFixed(1)}%`
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif'
const MONO = '"SF Mono","Menlo","Consolas",monospace'
const C = {
  ink: '#222222',
  muted: '#555555',
  grid: '#E3E3E3',
  axis: '#8C8C8C',
  blue: '#2F5597',
  blueLight: '#D9E2F3',
  orange: '#C55A11',
  orangeLight: '#FBE5D6',
  green: '#548235',
  greenLight: '#E2EFDA',
  gray: '#BFBFBF',
  grayLight: '#F2F2F2'
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars', '--force-color-profile=srgb']
})
const sleep = ms => new Promise(r => setTimeout(r, ms))

function pageHtml({ width, height, title, sub, body, css = '' }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:#fff;width:${width}px;height:${height}px;overflow:hidden;
    font-family:${FONT};color:${C.ink}}
  .frame{width:${width}px;height:${height}px;padding:34px 42px 26px;background:#fff;position:relative;overflow:hidden}
  h1{font-size:26px;line-height:1.25;margin:0 0 6px;font-weight:700;letter-spacing:.2px}
  .sub{font-size:16px;line-height:1.55;color:${C.muted};margin:0 0 10px}
  ${css}
  </style></head><body><div class="frame"><h1>${title}</h1><div class="sub">${sub}</div>${body}</div></body></html>`
}

async function renderHtml(html, width, height, file) {
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 2 })
  await page.setContent(html, { waitUntil: 'domcontentloaded' })
  await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready })
  await sleep(350)
  await page.screenshot({ path: file, fullPage: true })
  const stat = fs.statSync(file)
  console.log(`${path.basename(file)} ${width}x${height} ${(stat.size / 1024).toFixed(0)}KB`)
  await page.close()
}

async function renderEChart({ width, height, title, sub, option, file }) {
  const html = pageHtml({
    width, height, title, sub,
    body: `<div id="chart" style="width:100%;height:${height - 110}px"></div>`
  })
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 2 })
  await page.setContent(html, { waitUntil: 'domcontentloaded' })
  await page.addScriptTag({ path: ECHARTS })
  await page.evaluate(opt => {
    const chart = echarts.init(document.getElementById('chart'), null, { renderer: 'canvas' })
    chart.setOption(opt)
  }, option)
  await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready })
  await sleep(1500)
  await page.screenshot({ path: file, fullPage: true })
  const stat = fs.statSync(file)
  console.log(`${path.basename(file)} ${width}x${height} ${(stat.size / 1024).toFixed(0)}KB`)
  await page.close()
}

const axisCommon = {
  axisLine: { lineStyle: { color: C.axis, width: 1 } },
  axisTick: { show: false },
  axisLabel: { color: C.ink, fontSize: 18 },
  splitLine: { lineStyle: { color: C.grid, width: 1 } }
}

// 1. 系统功能树：HTML，避免 ECharts 标签互相挤压
const cGroups = [
  ['首页与内容', 12], ['交易', 9], ['会员', 11], ['消息客服', 2], ['布局', 1]
]
const bGroups = [
  ['登录与首页', 3], ['商品', 2], ['交易', 3], ['营销', 3],
  ['内容', 2], ['用户与服务', 3], ['系统与个人', 2]
]
const groupHtml = g => `<div class="group"><span>${g[0]}</span><b>${g[1]}</b></div>`
const functionTreeHtml = pageHtml({
  width: 1100, height: 760,
  title: '系统功能树',
  sub: '53 个视图按 C 端 / B 端与 12 个业务组分层；括号内为该组视图数。',
  css: `
  .tree{display:flex;align-items:center;gap:26px;margin-top:26px}
  .root{width:190px;border:2px solid ${C.ink};padding:20px 14px;text-align:center;font-size:22px;font-weight:700;line-height:1.35}
  .root small{display:block;font-size:17px;font-weight:400;color:${C.muted};margin-top:6px}
  .branches{display:flex;flex-direction:column;gap:22px;flex:1}
  .branch{display:flex;align-items:flex-start;gap:18px}
  .node{width:170px;border:1.5px solid ${C.blue};padding:14px 10px;text-align:center;font-size:21px;font-weight:700;color:${C.blue}}
  .node b{display:block;font-size:16px;font-weight:400;color:${C.muted};margin-top:4px}
  .groups{display:grid;grid-template-columns:1fr 1fr;gap:9px;flex:1}
  .group{display:flex;justify-content:space-between;align-items:center;border-left:4px solid ${C.blue};
    background:${C.grayLight};padding:8px 12px;font-size:18px}
  .group b{font-size:18px;color:${C.orange}}
  `,
  body: `<div class="tree">
    <div class="root">衣集 YIJI<small>53 个视图 · 2 条业务线</small></div>
    <div class="branches">
      <div class="branch">
        <div class="node">C 端商城<b>35 个视图</b></div>
        <div class="groups">${cGroups.map(groupHtml).join('')}</div>
      </div>
      <div class="branch">
        <div class="node">B 端后台<b>18 个视图</b></div>
        <div class="groups">${bGroups.map(groupHtml).join('')}</div>
      </div>
    </div>
  </div>`
})
await renderHtml(functionTreeHtml, 1100, 760, path.join(OUT, '01-系统功能树.png'))

// 2. 数据表结构树：HTML，只列代表表，避免 32 个叶子挤在一页
const domainTables = {
  '商品与内容': ['category', 'product', 'product_sku', 'product_image', 'article', 'banner'],
  '交易与售后': ['orders', 'order_item', 'invoice', 'after_sale', 'review', 'address'],
  '营销与会员': ['coupon', 'user_coupon', 'seckill', 'wallet', 'points_log', 'check_in'],
  '用户与客服': ['user', 'chat_record', 'notification', 'message_group', 'quick_reply'],
  '系统与统计': ['admin_user', 'admin_log', 'visit_log']
}
const domainRows = DATA.tableGroups.map(g => {
  const tables = domainTables[g.name] || g.tables.slice(0, 5)
  const total = g.tables.reduce((s, t) => s + n(g[t]), 0)
  return `<div class="domain">
    <div class="dname">${g.name}<small>${g.tables.length} 表 · ${total.toLocaleString()} 行</small></div>
    <div class="tables">${tables.map(t => `<span class="table">${t} <b>${n(g[t]).toLocaleString()}</b></span>`).join('')}</div>
  </div>`
}).join('')
const dataTreeHtml = pageHtml({
  width: 1100, height: 780,
  title: '数据表结构树',
  sub: '32 张表分为 5 个业务域；每域列出代表表与当前记录数，完整清单见表 2-2。',
  css: `
  .root{display:inline-block;border:2px solid ${C.ink};padding:14px 22px;font-size:21px;font-weight:700;margin:18px 0 14px}
  .root small{font-size:16px;font-weight:400;color:${C.muted};margin-left:8px}
  .domain{display:flex;align-items:flex-start;gap:18px;border-top:1px solid ${C.axis};padding:12px 0}
  .dname{width:185px;font-size:19px;font-weight:700;line-height:1.35;color:${C.blue}}
  .dname small{display:block;font-size:15px;font-weight:400;color:${C.muted};margin-top:3px}
  .tables{display:flex;flex-wrap:wrap;gap:7px;flex:1}
  .table{font-family:${MONO};font-size:15px;border:1px solid ${C.gray};background:#FAFAFA;padding:4px 7px}
  .table b{color:${C.orange};font-weight:700}
  `,
  body: `<div class="root">micro_mall<small>32 张表 · 5 个业务域 · 27,584 行</small></div>${domainRows}`
})
await renderHtml(dataTreeHtml, 1100, 780, path.join(OUT, '02-数据表结构树.png'))

// 3. 分类旭日图
const palette = ['#2F5597', '#C55A11', '#548235', '#7F7F7F', '#8FAADC', '#F4B183', '#A9D18E']
const shades = [
  ['#2F5597', '#5B7CB8', '#8FAADC'],
  ['#C55A11', '#D9834F', '#F4B183'],
  ['#548235', '#7FA65E', '#A9D18E'],
  ['#7F7F7F', '#A6A6A6', '#C9C9C9'],
  ['#1F4E79', '#4472A8', '#7C9DC4']
]
const productCount = new Map(DATA.categoryProducts.map(x => [x.id, n(x.products)]))
const parentById = new Map()
const shortCat = name => name.replace('与大衣','').replace('与毛衣','').replace('与半裙','').replace('与连体','').replace('与上衣','')
DATA.categoryTree.filter(c => !c.parent_id).forEach((p, i) => {
  parentById.set(p.id, { name: shortCat(p.name), fullName: p.name, itemStyle: { color: palette[i] }, children: [], shade: shades[i % shades.length] })
})
DATA.categoryTree.filter(c => c.parent_id).forEach(ch => {
  const parent = parentById.get(ch.parent_id)
  if (parent) {
    parent.children.push({
      name: ch.name, value: productCount.get(ch.id) || 0,
      itemStyle: { color: parent.shade[parent.children.length % 3] }
    })
  }
})
const categoryRoot = [...parentById.values()].map(p => {
  const { shade, ...rest } = p
  return { ...rest, value: p.children.reduce((s, c) => s + c.value, 0) }
})
const sunburstOption = {
  backgroundColor: '#fff',
  tooltip: { trigger: 'item', formatter: p => `${p.data.fullName || p.name}: ${p.value} 款` },
  series: [{
    type: 'sunburst', data: categoryRoot, radius: ['14%', '82%'], center: ['50%', '52%'],
    sort: null, nodeClick: false,
    itemStyle: { borderColor: '#fff', borderWidth: 2 },
    levels: [
      {},
      { r0: '14%', r: '48%', label: { rotate: 0, fontSize: 22, fontWeight: 700, color: '#fff' } },
      { r0: '48%', r: '82%', label: { rotate: 'radial', fontSize: 14, color: '#222', minAngle: 8 } }
    ]
  }]
}
await renderEChart({
  width: 1100, height: 760,
  title: '商品分类旭日图',
  sub: '7 个一级分类（图中用简称）展开为 21 个二级分类；扇区面积按在售商品数计。',
  option: sunburstOption,
  file: path.join(OUT, '03-分类旭日图.png')
})

// 4. 分类成交矩形树图
const treemapOption = {
  backgroundColor: '#fff',
  series: [{
    type: 'treemap', roam: false, nodeClick: false, breadcrumb: { show: false },
    width: '96%', height: '90%', left: '2%', top: '3%',
    label: {
      show: true, formatter: '{b}', fontSize: 17, fontWeight: 700, color: '#222',
      lineHeight: 23, overflow: 'break'
    },
    upperLabel: { show: false },
    itemStyle: { borderColor: '#fff', borderWidth: 4, gapWidth: 3 },
    data: DATA.categories.map((c, i) => ({
      name: `${c.name}\n${money(c.sales)}\n${n(c.products)}款 · ${n(c.sold)}件`,
      value: n(c.sales),
      itemStyle: { color: [C.blueLight, C.orangeLight, C.greenLight, '#EDEDED', '#DEEBF7', '#FCE4D6', '#E2EFDA'][i] }
    }))
  }]
}
await renderEChart({
  width: 1100, height: 700,
  title: '一级分类成交矩形树图',
  sub: '面积代表非取消订单的成交额；颜色仅用于区分分类，不表示数值大小。',
  option: treemapOption,
  file: path.join(OUT, '04-分类成交矩形树图.png')
})

// 5. 月度趋势
const months = DATA.monthly.map(m => m.month.slice(5) + ' 月')
const monthOrders = DATA.monthly.map(m => n(m.count))
const monthAmount = DATA.monthly.map(m => n(m.amount))
const trendOption = {
  backgroundColor: '#fff',
  tooltip: { trigger: 'axis' },
  legend: { bottom: 0, left: 'center', itemWidth: 18, itemHeight: 10, textStyle: { color: C.ink, fontSize: 18 } },
  grid: { left: 74, right: 86, top: 48, bottom: 82 },
  xAxis: { type: 'category', data: months, ...axisCommon, splitLine: { show: false } },
  yAxis: [
    { type: 'value', name: '订单数 / 单', nameTextStyle: { color: C.ink, fontSize: 17 }, max: 35, ...axisCommon },
    { type: 'value', name: '成交额 / 元', nameTextStyle: { color: C.ink, fontSize: 17 }, max: 28000, ...axisCommon, splitLine: { show: false } }
  ],
  series: [
    {
      name: '订单数', type: 'bar', barWidth: 58,
      itemStyle: { color: C.blue },
      data: monthOrders.map(v => ({ value: v, label: { show: true, position: v >= 5 ? 'insideTop' : 'top', color: v >= 5 ? '#fff' : C.ink, fontSize: 18, formatter: '{c} 单' } }))
    },
    {
      name: '成交额', type: 'line', yAxisIndex: 1, data: monthAmount, symbol: 'circle', symbolSize: 9,
      lineStyle: { color: C.orange, width: 3 }, itemStyle: { color: C.orange },
      label: { show: false }
    }
  ]
}
await renderEChart({
  width: 1100, height: 640,
  title: '月度成交与订单趋势',
  sub: '2026 年 9—12 月；柱形为订单数，折线为成交额（右轴）。',
  option: trendOption,
  file: path.join(OUT, '05-月度趋势.png')
})

// 6. 订单履约漏斗
const funnelOption = {
  backgroundColor: '#fff',
  tooltip: { trigger: 'item', formatter: '{b}: {c} 单' },
  series: [{
    type: 'funnel', left: '16%', right: '16%', top: '6%', bottom: '8%',
    minSize: '34%', maxSize: '96%', sort: 'descending', gap: 6,
    label: { show: true, position: 'inside', fontSize: 20, fontWeight: 700, color: '#fff', formatter: '{b}\n{c} 单' },
    itemStyle: { borderColor: '#fff', borderWidth: 2 },
    data: [
      { value: 51, name: '全部订单 100%', itemStyle: { color: '#8FAADC' } },
      { value: 47, name: '有效订单 92.2%', itemStyle: { color: '#5B7CB8' } },
      { value: 37, name: '已付款 72.5%', itemStyle: { color: '#2F5597' } },
      { value: 17, name: '已完成 33.3%', itemStyle: { color: '#1F3864' } }
    ]
  }]
}
await renderEChart({
  width: 1100, height: 620,
  title: '订单履约漏斗',
  sub: '从全部订单到已完成，逐层标注数量与占全部订单的比例。',
  option: funnelOption,
  file: path.join(OUT, '06-订单漏斗.png')
})

// 7. 价格带与库存
const priceBands = DATA.priceBands.map(x => ({ name: x.band.replace('-', '–'), value: n(x.count) }))
const stockData = [
  { name: '0 件（缺货）', value: n(DATA.stock.zero), color: C.orange },
  { name: '1–9 件', value: n(DATA.stock.low), color: C.orangeLight },
  { name: '10–19 件', value: n(DATA.stock.mid), color: C.blueLight },
  { name: '20 件以上', value: n(DATA.stock.high), color: C.blue }
]
const priceStockOption = {
  backgroundColor: '#fff',
  tooltip: { trigger: 'axis' },
  title: [
    { text: '商品价格带（款）', left: '4%', top: 0, textStyle: { fontSize: 20, fontWeight: 700, color: C.ink } },
    { text: 'SKU 库存结构（个）', left: '55%', top: 0, textStyle: { fontSize: 20, fontWeight: 700, color: C.ink } }
  ],
  grid: [
    { left: '7%', width: '38%', top: 56, bottom: 54 },
    { left: '57%', width: '37%', top: 56, bottom: 54 }
  ],
  xAxis: [
    { type: 'category', gridIndex: 0, data: priceBands.map(x => x.name), ...axisCommon, axisLabel: { color: C.ink, fontSize: 15, interval: 0, rotate: 20 }, splitLine: { show: false } },
    { type: 'value', gridIndex: 1, ...axisCommon, axisLabel: { color: C.ink, fontSize: 16 } }
  ],
  yAxis: [
    { type: 'value', gridIndex: 0, ...axisCommon, axisLabel: { color: C.ink, fontSize: 16 } },
    { type: 'category', gridIndex: 1, data: stockData.map(x => x.name), ...axisCommon, axisLabel: { color: C.ink, fontSize: 16 }, splitLine: { show: false } }
  ],
  series: [
    {
      type: 'bar', xAxisIndex: 0, yAxisIndex: 0, data: priceBands.map(x => x.value), barWidth: 44,
      itemStyle: { color: C.blue },
      label: { show: true, position: 'top', color: C.ink, fontSize: 17, formatter: '{c} 款' }
    },
    {
      type: 'bar', xAxisIndex: 1, yAxisIndex: 1, data: stockData.map(x => ({ value: x.value, itemStyle: { color: x.color } })), barWidth: 28,
      label: { show: true, position: 'right', color: C.ink, fontSize: 17, formatter: '{c} 个' }
    }
  ]
}
await renderEChart({
  width: 1100, height: 650,
  title: '价格带与库存结构',
  sub: '40 款在售商品的价格分布，以及 287 个 SKU 的库存分布。',
  option: priceStockOption,
  file: path.join(OUT, '07-价格库存.png')
})

// 8. 会员与营销资产：HTML 100% 比例条
const memberHtml = pageHtml({
  width: 1100, height: 520,
  title: '会员与营销资产',
  sub: '用 100% 比例条表示已用/未用、五星/四星与已答/未答；数量标注在条内或条右侧。',
  css: `
  .row{margin:26px 0 30px}
  .head{display:flex;justify-content:space-between;align-items:baseline;font-size:19px;margin-bottom:9px}
  .head b{font-size:19px}
  .head span{color:${C.muted};font-size:17px}
  .bar{display:flex;height:42px;border:1px solid ${C.axis};overflow:hidden}
  .seg{display:flex;align-items:center;justify-content:center;font-size:17px;color:#fff;white-space:nowrap}
  .seg.light{color:${C.ink}}
  .note{font-size:17px;color:${C.muted};margin-top:7px}
  `,
  body: `
  <div class="row">
    <div class="head"><b>优惠券 47 张</b><span>使用率 27.7%</span></div>
    <div class="bar"><div class="seg" style="width:27.7%;background:${C.orange}">已用 13</div><div class="seg light" style="width:72.3%;background:${C.orangeLight}">未用 34</div></div>
    <div class="note">已使用 13 张，未使用 34 张；使用率 13 ÷ 47 = 27.7%。</div>
  </div>
  <div class="row">
    <div class="head"><b>评价 21 条</b><span>均分 4.86</span></div>
    <div class="bar"><div class="seg" style="width:85.7%;background:${C.blue}">五星 18</div><div class="seg light" style="width:14.3%;background:${C.blueLight}">四星 3</div></div>
    <div class="note">五星 18 条、四星 3 条；均分 (18×5 + 3×4) ÷ 21 = 4.86。</div>
  </div>
  <div class="row">
    <div class="head"><b>商品问答 26 条</b><span>已答 100%</span></div>
    <div class="bar"><div class="seg" style="width:100%;background:${C.green}">已答 26 · 回复记录 19</div></div>
    <div class="note">26 条问答全部已答，回复记录 19 条。</div>
  </div>`
})
await renderHtml(memberHtml, 1100, 520, path.join(OUT, '08-会员资产.png'))

// 9. 测试质量：HTML 横向条形
const suites = [
  { name: '构建', total: 1, pass: 1 },
  { name: 'E2E', total: 2, pass: 2 },
  { name: 'API', total: 28, pass: 28 },
  { name: '验收', total: 57, pass: 57 }
]
const qualityRows = suites.map(s => {
  const width = n(s.total) / 57 * 100
  return `<div class="qrow"><div class="qname">${s.name}</div><div class="qbar"><div class="qfill" style="width:${width}%"></div><span class="qval">${s.pass} / ${s.total}</span></div></div>`
}).join('')
const qualityHtml = pageHtml({
  width: 1100, height: 520,
  title: '测试质量矩阵',
  sub: '构建 1 项、API 28 项、验收 57 项、E2E 2 项，合计 88 项全部通过。',
  css: `
  .kpi{font-size:44px;font-weight:700;color:${C.blue};margin:12px 0 2px}
  .kpi span{font-size:20px;font-weight:400;color:${C.muted};margin-left:10px}
  .qrow{display:flex;align-items:center;gap:14px;margin:16px 0}
  .qname{width:64px;font-size:19px;text-align:right;color:${C.ink}}
  .qbar{position:relative;flex:1;height:34px;background:${C.grayLight};border:1px solid ${C.gray}}
  .qfill{height:100%;background:${C.blue}}
  .qval{position:absolute;right:8px;top:4px;font-size:17px;font-weight:700;color:${C.ink}}
  `,
  body: `<div class="kpi">88 / 88<span>全部通过 · 差异 0 项</span></div>${qualityRows}`
})
await renderHtml(qualityHtml, 1100, 520, path.join(OUT, '09-测试质量.png'))

console.log('academic charts done')
await browser.close()
