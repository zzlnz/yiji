import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const OUT = '/Users/zhanshuihua/Desktop/web期末大作业/report_work/backend_figures_work'
fs.mkdirSync(OUT, { recursive: true })
const r = await fetch('http://localhost:3000/api/auth/admin/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: '123456' })
})
const j = await r.json()
const sess = j.data
if (!sess) { console.log('login fail', JSON.stringify(j)); process.exit(1) }

const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
const p = await b.newPage()
await p.setViewport({ width: 1440, height: 1200, deviceScaleFactor: 2 })
await p.evaluateOnNewDocument(s => {
  localStorage.setItem('token', s.token)
  localStorage.setItem('userInfo', JSON.stringify(s.userInfo))
  localStorage.setItem('refreshToken', s.refreshToken)
}, sess)
await p.goto('http://localhost:5173/admin/dashboard', { waitUntil: 'networkidle0', timeout: 60000 })
await new Promise(r => setTimeout(r, 3500))
console.log('url', p.url())
console.log('title', await p.title())
console.log('h2', await p.$eval('h2', el => el.textContent).catch(() => 'no h2'))
console.log('canvas', await p.$$eval('canvas', els => els.length))
console.log('loading', await p.$$eval('.el-loading-mask', els => els.filter(e => getComputedStyle(e).display !== 'none').length).catch(() => -1))
console.log('text', (await p.$eval('.dashboard', el => el.innerText)).slice(0, 2000))
await p.addStyleTag({ content: '.music-toggle{display:none!important}' })
await p.screenshot({ path: `${OUT}/dashboard-new-full.png`, fullPage: true })
const sels = {
  pageHead: '.page-head',
  ops: '.ops-row',
  kpi: '.kpi-grid',
  trend: '.panel-grid--main .panel-card:nth-of-type(1)',
  status: '.panel-grid--main .panel-card:nth-of-type(2)',
  category: '.panel-grid--two .panel-card:nth-of-type(1)',
  rank: '.panel-grid--two .panel-card:nth-of-type(2)',
  funnel: '.funnel-card',
  account: '.account-card'
}
await p.evaluate(() => {
  document.querySelectorAll('.rank-table .el-scrollbar__wrap, .rank-table .el-table__body-wrapper, .rank-table').forEach(el => { el.style.maxHeight = 'none'; el.style.overflow = 'visible'; })
})
for (const [name, sel] of Object.entries(sels)) {
  const el = await p.$(sel)
  if (!el) { console.log('missing', name); continue }
  await el.screenshot({ path: `${OUT}/new-${name}.png` })
  console.log('shot', name)
}
await b.close()
