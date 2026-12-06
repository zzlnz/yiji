import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const WEB = 'http://localhost:5173'
const API = 'http://localhost:3000'
const OUT = path.join(ROOT, 'docs/delivery/交付截图')

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function login(kind, username, password) {
  const res = await fetch(`${API}/api/auth/${kind}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  })
  const body = await res.json()
  if (body.code !== 0) throw new Error(`${kind} login failed: ${body.message}`)
  return body.data
}

async function clearCart(token) {
  const res = await fetch(`${API}/api/cart`, { headers: { Authorization: `Bearer ${token}` } })
  const body = await res.json()
  for (const item of body.data || []) {
    await fetch(`${API}/api/cart/${item.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
  }
}

const userSess = await login('user', 'test', '123456')
const adminSess = await login('admin', 'admin', '123456')
await clearCart(userSess.token)

const cartRes = await fetch(`${API}/api/cart`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userSess.token}` },
  body: JSON.stringify({ productId: 1, quantity: 1, skuId: 1 })
})
const cartBody = await cartRes.json()
if (cartBody.code !== 0) throw new Error(`add cart failed: ${cartBody.message}`)

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars']
})

async function newPage(viewport, session) {
  const page = await browser.newPage()
  await page.setViewport(viewport)
  if (session) {
    await page.evaluateOnNewDocument(s => {
      localStorage.setItem('token', s.token)
      localStorage.setItem('userInfo', JSON.stringify(s.userInfo))
      localStorage.setItem('refreshToken', s.refreshToken)
    }, session)
  }
  return page
}

const shots = []

function shot(page, rel, options) {
  const file = path.join(OUT, rel)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  shots.push({ rel, file })
  return page.screenshot({ path: file, ...options })
}

try {
  const desktop = await newPage({ width: 1440, height: 900, deviceScaleFactor: 1 }, userSess)

  await desktop.goto(`${WEB}/`, { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(1200)
  await shot(desktop, '桌面端/01-首页.png')

  await desktop.evaluate(() => {
    const el = [...document.querySelectorAll('h1,h2,h3,.section-title,header')]
      .find(node => node.textContent.includes('编辑精选'))
    el?.scrollIntoView({ block: 'center' })
    window.scrollBy(0, 300)
  })
  await sleep(900)
  await shot(desktop, '桌面端/01b-首页商品墙.png')

  await desktop.evaluate(() => localStorage.clear())
  await desktop.evaluateOnNewDocument(s => {
    localStorage.setItem('token', s.token)
    localStorage.setItem('userInfo', JSON.stringify(s.userInfo))
    localStorage.setItem('refreshToken', s.refreshToken)
  }, adminSess)
  await desktop.goto(`${WEB}/admin/dashboard`, { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(1500)
  await shot(desktop, '桌面端/02-后台仪表盘.png')

  await desktop.goto(`${WEB}/admin/products`, { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(1500)
  await shot(desktop, '桌面端/03-后台商品管理.png')

  const mobile = await newPage({
    width: 780,
    height: 1688,
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true
  }, userSess)

  await mobile.goto(`${WEB}/`, { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(1200)
  const scrollHeight = await mobile.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y <= scrollHeight; y += 600) {
    await mobile.evaluate(pos => window.scrollTo(0, pos), y)
    await sleep(180)
  }
  await mobile.evaluate(() => window.scrollTo(0, 0))
  await mobile.evaluate(async () => {
    await Promise.all([...document.images].map(img => img.complete ? null : new Promise(resolve => {
      img.onload = resolve
      img.onerror = resolve
    })))
  })
  await sleep(1000)
  await shot(mobile, '移动端/01-首页-整页.png', { fullPage: true })

  await mobile.goto(`${WEB}/category`, { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(1200)
  await shot(mobile, '移动端/02-分类.png')

  await mobile.goto(`${WEB}/product/1`, { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(1200)
  await mobile.click('.pd-buy--line')
  await sleep(700)
  await shot(mobile, '移动端/03-详情选色选码.png')

  await mobile.goto(`${WEB}/cart`, { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(1200)
  await shot(mobile, '移动端/04-购物车.png')

  await mobile.goto(`${WEB}/checkout`, { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(1200)
  await shot(mobile, '移动端/05-结算.png')

  await mobile.goto(`${WEB}/mine`, { waitUntil: 'networkidle0', timeout: 60000 })
  await sleep(1200)
  await shot(mobile, '移动端/06-我的.png')

  for (const { rel, file } of shots) {
    if (!fs.existsSync(file) || fs.statSync(file).size < 10000) {
      throw new Error(`missing or empty screenshot: ${rel}`)
    }
  }
} finally {
  await clearCart(userSess.token).catch(() => {})
  await browser.close()
}

console.log(`delivery screenshots refreshed: ${shots.length} files in ${OUT}`)
