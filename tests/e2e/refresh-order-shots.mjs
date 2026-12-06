import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const WEB = 'http://localhost:5173'
const API = 'http://localhost:3000'
const OUT = path.join(ROOT, 'docs/delivery/交付截图')
const sleep = ms => new Promise(r => setTimeout(r, ms))
const login = async (kind, username, password) => {
  const r = await fetch(`${API}/api/auth/${kind}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) })
  const j = await r.json(); if (j.code !== 0) throw new Error(j.message); return j.data
}
const user = await login('user', 'test', '123456')
const ordersRes = await fetch(`${API}/api/orders?page=1&pageSize=20`, { headers: { Authorization: `Bearer ${user.token}` } })
const ordersJson = await ordersRes.json()
const completed = ordersJson.data.list.find(o => o.status === 'completed')
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] })
async function shot(width, height, route, rel) {
  const p = await browser.newPage()
  await p.setViewport({ width, height, deviceScaleFactor: 1, isMobile: width < 600, hasTouch: width < 600 })
  await p.evaluateOnNewDocument(s => {
    localStorage.setItem('token', s.token); localStorage.setItem('userInfo', JSON.stringify(s.userInfo)); localStorage.setItem('refreshToken', s.refreshToken || '')
  }, user)
  await p.goto(`${WEB}${route}`, { waitUntil: 'networkidle0', timeout: 60000 })
  await p.waitForFunction(() => document.body?.innerText.trim().length > 20, { timeout: 30000 }).catch(() => {})
  await p.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready }).catch(() => {})
  await sleep(1200)
  await p.screenshot({ path: path.join(OUT, rel) })
  await p.close()
}
try {
  await shot(1440, 900, '/orders', '桌面端/06-订单列表.png')
  await shot(1440, 900, `/order/${completed.id}`, '桌面端/07-订单详情.png')
  await shot(425, 900, '/orders', '移动端/07-订单列表.png')
  await shot(425, 900, `/order/${completed.id}`, '移动端/08-订单详情.png')
  console.log('order screenshots refreshed', completed.id, completed.order_no)
} finally { await browser.close() }
process.exit(0)
