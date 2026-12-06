import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const OUT = path.join(ROOT, 'artifacts/report/figures-academic')
fs.mkdirSync(OUT, { recursive: true })
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif'
const MONO = '"SF Mono","Menlo","Consolas",monospace'
const C = { ink: '#222', muted: '#555', line: '#8C8C8C', blue: '#2F5597', light: '#EDF2F9', gray: '#F5F5F5' }

function page({ width, height, title, sub, body, css = '' }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}
  html,body{margin:0;background:#fff;width:${width}px;height:${height}px;overflow:hidden;font-family:${FONT};color:${C.ink}}
  .frame{width:${width}px;height:${height}px;padding:34px 42px 24px;background:#fff}
  h1{font-size:26px;line-height:1.25;margin:0 0 6px;font-weight:700}
  .sub{font-size:16px;line-height:1.55;color:${C.muted};margin:0 0 12px}
  ${css}
  </style></head><body><div class="frame"><h1>${title}</h1><div class="sub">${sub}</div>${body}</div></body></html>`
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars', '--force-color-profile=srgb']
})
async function shot(html, width, height, file) {
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 2 })
  await page.setContent(html, { waitUntil: 'domcontentloaded' })
  await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready })
  await new Promise(r => setTimeout(r, 300))
  await page.screenshot({ path: file, fullPage: true })
  console.log(path.basename(file), width, height)
  await page.close()
}

const archCss = `
.layer{display:flex;align-items:stretch;gap:18px;margin:0}
.tag{width:112px;flex:none;border-left:5px solid ${C.blue};padding:10px 0 0 12px}
.tag b{display:block;font-size:19px;color:${C.blue}}
.tag span{font-size:15px;color:${C.muted}}
.layerbox{flex:1;border:1.5px solid ${C.ink};padding:14px 18px;background:#fff}
.layerbox h2{font-size:21px;margin:0 0 4px}
.layerbox .note{font-size:16px;color:${C.muted};margin-bottom:10px}
.row{display:flex;gap:10px}
.box{flex:1;border:1px solid ${C.line};padding:9px 12px;font-size:18px;background:${C.gray}}
.box b{color:${C.blue}}
.arrow{height:34px;margin-left:108px;position:relative;border-left:1.5px solid ${C.ink};width:1px}
.arrow span{position:absolute;left:10px;top:6px;font-size:15px;color:${C.muted};white-space:nowrap}
.arrow:after{content:"";position:absolute;left:-5px;bottom:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:8px solid ${C.ink}}
`

const archBody = `
<div class="layer">
  <div class="tag"><b>01 用户层</b><span>USER</span></div>
  <div class="layerbox"><h2>C 端商城 <b style="color:${C.blue}">35 个视图</b> &nbsp;|&nbsp; B 端后台 <b style="color:${C.blue}">18 个视图</b></h2>
    <div class="note">Vue 3 + Vite + Vant 4 / Element Plus；桌面端 1440px，移动端 425px。</div>
    <div class="row"><div class="box">首页 / 分类 / 详情</div><div class="box">购物车 / 结算 / 订单</div><div class="box">会员 / 消息 / 客服</div><div class="box">后台 12 个管理页</div></div>
  </div>
</div>
<div class="arrow"><span>Axios /api，统一携带 Bearer Token</span></div>
<div class="layer">
  <div class="tag"><b>02 接口层</b><span>API</span></div>
  <div class="layerbox"><h2>Express 4 <b style="color:${C.blue}">15 个路由模块</b></h2>
    <div class="note">先鉴权、再路由、最后统一响应；上传使用 multer。</div>
    <div class="row"><div class="box"><b>JWT 鉴权</b><br>authRequired / requireRole</div><div class="box"><b>业务路由</b><br>商品 / 订单 / 营销 / 客服</div><div class="box"><b>统一响应</b><br>code / message / data</div></div>
  </div>
</div>
<div class="arrow"><span>mysql2 连接池</span></div>
<div class="layer">
  <div class="tag"><b>03 数据层</b><span>DATA</span></div>
  <div class="layerbox"><h2>MySQL 8 · micro_mall <b style="color:${C.blue}">32 张表</b></h2>
    <div class="note">按商品与内容、交易与售后、营销与会员、用户与客服、系统与统计 5 个域组织。</div>
    <div class="row"><div class="box">商品与内容 9</div><div class="box">交易与售后 7</div><div class="box">营销与会员 8</div><div class="box">用户与客服 5</div><div class="box">系统与统计 3</div></div>
  </div>
</div>
<div class="arrow"><span>构建产物 / 运行脚本 / 测试结果</span></div>
<div class="layer">
  <div class="tag"><b>04 运行层</b><span>OPS</span></div>
  <div class="layerbox"><h2>Vite 6 &nbsp;|&nbsp; start.sh &nbsp;|&nbsp; 88 项测试</h2>
    <div class="note">生产构建 5.46s；start.sh 探活 MySQL，拉起 3000 与 5173；构建 1、API 28、验收 57、E2E 2。</div>
    <div class="row"><div class="box">前端构建</div><div class="box">服务编排</div><div class="box">接口与验收</div><div class="box">浏览器 E2E</div></div>
  </div>
</div>`
await shot(page({
  width: 1100, height: 840,
  title: '系统架构与数据流',
  sub: '浏览器只访问同源 /api；Express 先鉴权再进业务路由；mysql2 连接池访问 32 张表。',
  body: archBody, css: archCss
}), 1100, 840, path.join(OUT, '00-系统架构与数据流.png'))

const dirCss = `
.tree{font-family:${MONO};font-size:19px;line-height:1.72;border-left:4px solid ${C.blue};padding:6px 0 6px 20px;margin-top:12px}
.tree .dir{color:${C.blue};font-weight:700}
.tree .note{font-family:${FONT};color:${C.muted};font-size:16px;margin-left:14px}
.tree .row{white-space:nowrap}
`
const dirBody = `
<div class="tree">
  <div class="row"><span class="dir">web期末大作业/</span></div>
  <div class="row">&nbsp;&nbsp;├─ <span class="dir">micro-mall/</span><span class="note">前端工程：Vue 3 + Vite + Pinia</span></div>
  <div class="row">&nbsp;&nbsp;│&nbsp;&nbsp;├─ src/views/shop/<span class="note">C 端 35 个视图</span></div>
  <div class="row">&nbsp;&nbsp;│&nbsp;&nbsp;├─ src/views/admin/<span class="note">B 端 18 个视图</span></div>
  <div class="row">&nbsp;&nbsp;│&nbsp;&nbsp;├─ src/components/<span class="note">筛选、商品卡、图表等复用组件</span></div>
  <div class="row">&nbsp;&nbsp;│&nbsp;&nbsp;├─ src/stores/<span class="note">Pinia：购物车、用户、收藏、足迹</span></div>
  <div class="row">&nbsp;&nbsp;│&nbsp;&nbsp;└─ src/api/<span class="note">Axios 实例与接口封装</span></div>
  <div class="row">&nbsp;&nbsp;├─ <span class="dir">server/</span><span class="note">后端工程：Express 4 + mysql2</span></div>
  <div class="row">&nbsp;&nbsp;│&nbsp;&nbsp;├─ src/routes/<span class="note">15 个路由模块</span></div>
  <div class="row">&nbsp;&nbsp;│&nbsp;&nbsp;├─ src/middleware/<span class="note">JWT 鉴权、角色校验、错误处理</span></div>
  <div class="row">&nbsp;&nbsp;│&nbsp;&nbsp;└─ scripts/report/<span class="note">统计导出与图表数据</span></div>
  <div class="row">&nbsp;&nbsp;├─ <span class="dir">tests/e2e/</span><span class="note">Playwright E2E 与报告图渲染脚本</span></div>
  <div class="row">&nbsp;&nbsp;├─ <span class="dir">docs/delivery/</span><span class="note">桌面端 17 张、移动端 15 张交付截图</span></div>
  <div class="row">&nbsp;&nbsp;├─ <span class="dir">artifacts/report/</span><span class="note">analytics.json、图表与代码图</span></div>
  <div class="row">&nbsp;&nbsp;└─ <span class="dir">report_work/</span><span class="note">报告重建脚本与图表 HTML 源</span></div>
</div>`
await shot(page({
  width: 1100, height: 700,
  title: '工程目录与分层',
  sub: '按“前端 / 后端 / 测试 / 交付 / 报告”拆分，目录名直接对应答辩时要打开的位置。',
  body: dirBody, css: dirCss
}), 1100, 700, path.join(OUT, '01-工程目录与分层.png'))

const ftpCss = `
.tree{font-family:${MONO};font-size:19px;line-height:1.85;border-left:4px solid ${C.blue};padding:6px 0 6px 20px;margin-top:10px}
.tree .dir{color:${C.blue};font-weight:700}
.tree .note{font-family:${FONT};color:${C.muted};font-size:16px;margin-left:12px}
`
const ftpBody = `
<div class="tree">
  <div><span class="dir">web期末大作业/</span><span class="note">提交根目录，保持可直接打开与运行</span></div>
  <div>&nbsp;&nbsp;├─ <span class="dir">01-源代码/</span><span class="note">micro-mall/ 与 server/，不含 node_modules</span></div>
  <div>&nbsp;&nbsp;├─ <span class="dir">02-数据库/</span><span class="note">micro_mall.sql：建库、建表、种子数据</span></div>
  <div>&nbsp;&nbsp;├─ <span class="dir">03-报告/</span><span class="note">web前端框架技术-期末大作业.docx</span></div>
  <div>&nbsp;&nbsp;├─ <span class="dir">04-演示/</span><span class="note">答辩提纲.md、桌面端/移动端截图</span></div>
  <div>&nbsp;&nbsp;├─ <span class="dir">05-说明/</span><span class="note">README.md：环境、启动、账号、测试命令</span></div>
  <div>&nbsp;&nbsp;└─ <span class="dir">start.sh</span><span class="note">一键探活 MySQL、启动 3000 与 5173</span></div>
</div>`
await shot(page({
  width: 1100, height: 520,
  title: '提交目录示意',
  sub: '按“源码、数据库、报告、演示、说明”五类归档；压缩包解压后即可按 README 启动。',
  body: ftpBody, css: ftpCss
}), 1100, 520, path.join(OUT, '02-提交目录示意.png'))

await browser.close()
