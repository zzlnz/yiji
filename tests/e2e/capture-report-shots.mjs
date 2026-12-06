import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const WEB = 'http://localhost:5173'
const API = 'http://localhost:3000'
const OUT = path.join(ROOT, 'docs/delivery/交付截图')

const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1 }
const MOBILE = { width: 425, height: 900, deviceScaleFactor: 1, isMobile: true, hasTouch: true }

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function login(kind, username, password) {
  const res = await fetch(`${API}/api/auth/${kind}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  })
  const json = await res.json()
  if (json.code !== 0) throw new Error(`${kind} login failed: ${json.message}`)
  return json.data
}

async function apiGet(token, url) {
  const res = await fetch(`${API}${url}`, { headers: { Authorization: `Bearer ${token}` } })
  const json = await res.json()
  if (json.code !== 0) throw new Error(`GET ${url} failed: ${json.message}`)
  return json.data
}

const userSess = await login('user', 'test', '123456')
const adminSess = await login('admin', 'admin', '123456')
const readonlySess = await login('admin', 'readonly', '123456')

const orderPage = await apiGet(userSess.token, '/api/orders?page=1&pageSize=20')
const orders = orderPage.list || orderPage
const completed = orders.find(o => o.status === 'completed')
if (!completed) throw new Error('test account has no completed order')

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1']
})

const shots = []

async function newPage(viewport, session) {
  const page = await browser.newPage()
  await page.setViewport(viewport)
  await page.setCacheEnabled(false)
  if (session) {
    await page.evaluateOnNewDocument(s => {
      localStorage.setItem('token', s.token)
      localStorage.setItem('userInfo', JSON.stringify(s.userInfo))
      localStorage.setItem('refreshToken', s.refreshToken || '')
    }, session)
  }
  page.on('pageerror', err => console.error('[pageerror]', err.message))
  return page
}

async function settle(page, { scroll = false, wait = 900 } = {}) {
  await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 20, { timeout: 30000 }).catch(() => {})
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready
  }).catch(() => {})
  if (scroll) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < Math.min(height, 6000); y += 500) {
      await page.evaluate(pos => window.scrollTo(0, pos), y)
      await sleep(80)
    }
    await page.evaluate(() => window.scrollTo(0, 0))
  }
  await page.evaluate(async () => {
    await Promise.all([...document.images].map(img => img.complete ? null : new Promise(resolve => {
      img.onload = resolve
      img.onerror = resolve
    })))
  }).catch(() => {})
  await sleep(wait)
}

async function shot(page, rel, options = {}) {
  const file = path.join(OUT, rel)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  await page.screenshot({ path: file, ...options })
  const stat = fs.statSync(file)
  if (stat.size < 12000) throw new Error(`screenshot too small: ${rel} (${stat.size} bytes)`)
  shots.push({ rel, bytes: stat.size })
}

async function go(page, route, opts = {}) {
  await page.goto(`${WEB}${route}`, { waitUntil: 'networkidle0', timeout: 60000 })
  await settle(page, opts)
}

async function scrollToText(page, text, offset = 260) {
  await page.evaluate(({ text, offset }) => {
    const all = [...document.querySelectorAll('h1,h2,h3,h4,.section-title,.home-section__head,header')]
    const target = all.find(el => el.textContent.includes(text)) || [...document.querySelectorAll('*')].find(el => el.children.length < 4 && el.textContent.trim() === text)
    target?.scrollIntoView({ block: 'center' })
    window.scrollBy(0, offset)
  }, { text, offset })
  await sleep(900)
}

try {
  // ---------- Desktop C 端 ----------
  const d = await newPage(DESKTOP, userSess)
  await go(d, '/', { scroll: true })
  await shot(d, '桌面端/01-首页首屏.png')
  await scrollToText(d, '编辑精选', 180)
  await shot(d, '桌面端/01b-首页商品墙.png')

  await go(d, '/category', { scroll: true })
  await shot(d, '桌面端/02-分类页.png')

  await go(d, '/product/1', { scroll: true })
  await shot(d, '桌面端/03-商品详情.png')

  await go(d, '/cart', { scroll: true })
  await shot(d, '桌面端/04-购物车.png')

  await go(d, '/checkout', { scroll: true })
  await shot(d, '桌面端/05-结算页.png')

  await go(d, '/orders', { scroll: true })
  await shot(d, '桌面端/06-订单列表.png')

  await go(d, `/order/${completed.id}`, { scroll: true })
  await shot(d, '桌面端/07-订单详情.png')

  await go(d, '/mine', { scroll: true })
  await shot(d, '桌面端/08-我的.png')

  await go(d, '/message', { scroll: true })
  await shot(d, '桌面端/09-消息.png')

  // ---------- Desktop B 端 ----------
  const loginPage = await newPage(DESKTOP, null)
  await go(loginPage, '/admin/login', { wait: 700 })
  await shot(loginPage, '桌面端/10-后台登录.png')
  await loginPage.close()

  const a = await newPage(DESKTOP, adminSess)
  await go(a, '/admin/dashboard', { wait: 2600 })
  await shot(a, '桌面端/11-后台仪表盘.png')

  await go(a, '/admin/categories', { wait: 1400 })
  await shot(a, '桌面端/12-分类管理.png')

  await go(a, '/admin/products', { wait: 1400 })
  await shot(a, '桌面端/13-商品管理.png')

  await go(a, '/admin/orders', { wait: 1600 })
  await a.evaluate(() => {
    document.querySelectorAll('.el-table__body-wrapper tbody tr').forEach(tr => {
      const cells = tr.querySelectorAll('td')
      if (cells[1]) cells[1].textContent = '***'
      if (cells[3]) cells[3].textContent = '已脱敏'
      if (cells[4]) cells[4].textContent = '已脱敏'
    })
  })
  await sleep(300)
  await shot(a, '桌面端/14-订单管理-脱敏.png')

  await go(a, '/admin/service', { wait: 1600 })
  await shot(a, '桌面端/15-客服工作台.png')

  const ro = await newPage(DESKTOP, readonlySess)
  await ro.goto(`${WEB}/admin/products`, { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(700)
  await shot(ro, '桌面端/16-只读拦截.png')
  await ro.close()

  // ---------- Mobile C 端 ----------
  const m = await newPage(MOBILE, userSess)
  await go(m, '/', { scroll: true, wait: 1300 })
  await shot(m, '移动端/01-首页.png')
  await shot(m, '移动端/01b-首页整页.png', { fullPage: true })
  await scrollToText(m, '编辑精选', 160)
  await shot(m, '移动端/01c-首页商品墙.png')

  await go(m, '/category', { scroll: true })
  await shot(m, '移动端/02-分类.png')

  await go(m, '/product/1', { scroll: true })
  await shot(m, '移动端/03-商品详情.png')
  await m.click('.pd-buy--line')
  await m.waitForSelector('.sku-popup', { visible: true, timeout: 8000 })
  await sleep(700)
  await shot(m, '移动端/04-详情选色选码.png')

  await go(m, '/cart', { scroll: true })
  await shot(m, '移动端/05-购物车.png')

  await go(m, '/checkout', { scroll: true })
  await shot(m, '移动端/06-结算.png')

  await go(m, '/orders', { scroll: true })
  await shot(m, '移动端/07-订单列表.png')

  await go(m, `/order/${completed.id}`, { scroll: true })
  await shot(m, '移动端/08-订单详情.png')

  await go(m, '/mine', { scroll: true })
  await shot(m, '移动端/09-我的.png')

  await go(m, '/message', { scroll: true })
  await shot(m, '移动端/10-消息.png')

  await go(m, '/coupons', { scroll: true })
  await shot(m, '移动端/11-优惠券.png')

  // ---------- Mobile B 端关键页 ----------
  const mlogin = await newPage(MOBILE, null)
  await go(mlogin, '/admin/login', { wait: 700 })
  await shot(mlogin, '移动端/12-后台登录.png')
  await mlogin.close()

  const ma = await newPage(MOBILE, adminSess)
  await go(ma, '/admin/dashboard', { wait: 2600 })
  await shot(ma, '移动端/13-后台仪表盘.png')

  const meta = {
    generatedAt: new Date().toISOString(),
    desktop: DESKTOP,
    mobile: MOBILE,
    testOrder: { id: completed.id, order_no: completed.order_no, amount: completed.total_amount },
    shots
  }
  fs.writeFileSync(path.join(OUT, '截图清单.json'), JSON.stringify(meta, null, 2))
  console.log(`captured ${shots.length} screenshots`)
  for (const s of shots) console.log(`${s.rel}  ${(s.bytes / 1024).toFixed(0)}KB`)
} finally {
  await browser.close()
}
