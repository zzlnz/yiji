import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const HTML = path.join(ROOT, 'report_work/html')
const OUT = path.join(ROOT, 'artifacts/report/figures')
fs.mkdirSync(OUT, { recursive: true })

const sizes = {
  '00-architecture': [1800, 1150, '00-系统架构与数据流.png'],
  '01-directory': [1700, 1250, '01-工程目录与分层.png'],
  '02-ftp': [1600, 1000, '02-提交目录示意.png'],
  '03-code-filter': [1600, 1250, '03-筛选抽屉代码.png'],
  '04-code-sku': [1600, 1000, '04-SKU匹配代码.png'],
  '05-code-auth': [1600, 1300, '05-JWT鉴权代码.png'],
  '06-code-category': [1600, 1250, '06-分类树代码.png'],
  '07-code-profile': [1600, 1150, '07-个人中心代码.png']
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars', '--force-color-profile=srgb']
})

for (const [name, [w, h, out]] of Object.entries(sizes)) {
  const page = await browser.newPage()
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1.5 })
  await page.goto('file://' + path.join(HTML, `${name}.html`), { waitUntil: 'networkidle0' })
  await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready })
  await new Promise(r => setTimeout(r, 350))
  const file = path.join(OUT, out)
  await page.screenshot({ path: file, fullPage: true })
  const stat = fs.statSync(file)
  console.log(`${out} ${w}x${h} ${(stat.size / 1024).toFixed(0)}KB`)
  await page.close()
}
await browser.close()
process.exit(0)
