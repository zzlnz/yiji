import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const WEB = 'http://localhost:5173'
const API = 'http://localhost:3000'
const OUT = path.join(ROOT, 'docs/delivery/交付截图')
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function login(kind, username, password) {
  const res = await fetch(`${API}/api/auth/${kind}/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  })
  const json = await res.json()
  if (json.code !== 0) throw new Error(json.message)
  return json.data
}
const user = await login('user', 'test', '123456')
const admin = await login('admin', 'admin', '123456')

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new', args: ['--no-sandbox', '--hide-scrollbars']
})

async function page(width, height, session) {
  const p = await browser.newPage()
  await p.setViewport({ width, height, deviceScaleFactor: 1, isMobile: width < 600, hasTouch: width < 600 })
  await p.setCacheEnabled(false)
  await p.evaluateOnNewDocument(s => {
    localStorage.setItem('token', s.token)
    localStorage.setItem('userInfo', JSON.stringify(s.userInfo))
    localStorage.setItem('refreshToken', s.refreshToken || '')
  }, session)
  return p
}

async function settle(p, ms = 1000) {
  await p.waitForFunction(() => document.body?.innerText.trim().length > 20, { timeout: 30000 }).catch(() => {})
  await p.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready }).catch(() => {})
  await p.evaluate(async () => {
    await Promise.all([...document.images].map(img => img.complete ? null : new Promise(r => { img.onload = r; img.onerror = r })))
  }).catch(() => {})
  await sleep(ms)
}

try {
  // 桌面结算：遮挡手机号与详细地址
  const d = await page(1440, 900, user)
  await d.goto(`${WEB}/checkout`, { waitUntil: 'networkidle0', timeout: 60000 })
  await settle(d, 1200)
  await d.evaluate(() => {
    const phone = document.querySelector('.addr-phone')
    const detail = document.querySelector('.addr-detail')
    if (phone) phone.textContent = '138****8000'
    if (detail) detail.textContent = '广东省东莞市大学路 *** 号'
  })
  await sleep(300)
  await d.screenshot({ path: path.join(OUT, '桌面端/05-结算页.png') })

  // 移动结算：同样遮挡
  const m = await page(425, 900, user)
  await m.goto(`${WEB}/checkout`, { waitUntil: 'networkidle0', timeout: 60000 })
  await settle(m, 1200)
  await m.evaluate(() => {
    const phone = document.querySelector('.addr-phone')
    const detail = document.querySelector('.addr-detail')
    if (phone) phone.textContent = '138****8000'
    if (detail) detail.textContent = '广东省东莞市大学路 *** 号'
  })
  await sleep(300)
  await m.screenshot({ path: path.join(OUT, '移动端/06-结算.png') })

  // 后台仪表盘全页
  const a = await page(1440, 900, admin)
  await a.goto(`${WEB}/admin/dashboard`, { waitUntil: 'networkidle0', timeout: 60000 })
  await settle(a, 2800)
  await a.screenshot({ path: path.join(OUT, '桌面端/11-后台仪表盘.png'), fullPage: true })

  // 订单管理：用户 ***、收货人 王**、地址 已脱敏，金额保留
  await a.goto(`${WEB}/admin/orders`, { waitUntil: 'networkidle0', timeout: 60000 })
  await settle(a, 1600)
  await a.evaluate(() => {
    document.querySelectorAll('.el-table__body-wrapper tbody tr').forEach(tr => {
      const cells = tr.querySelectorAll('td')
      if (cells[1]) cells[1].textContent = '***'
      if (cells[2]) cells[2].textContent = '王**'
      if (cells[3]) cells[3].textContent = '已脱敏'
    })
  })
  await sleep(300)
  await a.screenshot({ path: path.join(OUT, '桌面端/14-订单管理-脱敏.png') })

  console.log('polished screenshots updated')
} finally {
  await browser.close()
}
process.exit(0)
