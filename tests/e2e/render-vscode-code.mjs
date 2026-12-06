import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const OUT = path.join(ROOT, 'artifacts/report/figures-vscode')
fs.mkdirSync(OUT, { recursive: true })

const jobs = [
  { key: 'filter', file: 'micro-mall/src/components/ProductFilter.vue', start: 185, end: 218, tab: 'ProductFilter.vue', lang: 'Vue', hl: 189 },
  { key: 'sku', file: 'micro-mall/src/views/shop/ProductDetail.vue', start: 48, end: 70, tab: 'ProductDetail.vue', lang: 'Vue', hl: 62 },
  { key: 'auth', file: 'server/src/middleware/auth.js', start: 9, end: 44, tab: 'auth.js', lang: 'JavaScript', hl: 14 },
  { key: 'category', file: 'micro-mall/src/views/admin/CategoryManage.vue', start: 13, end: 48, tab: 'CategoryManage.vue', lang: 'Vue', hl: 13 },
  { key: 'profile', file: 'micro-mall/src/views/admin/Profile.vue', start: 47, end: 73, tab: 'Profile.vue', lang: 'Vue', hl: 47 }
]

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const KEYWORDS = new Set(['const', 'let', 'var', 'return', 'if', 'else', 'try', 'catch', 'async', 'await', 'export', 'import', 'from', 'new', 'function', 'for', 'of', 'in', 'true', 'false', 'null', 'undefined', 'typeof', 'default'])
const TAGS = /^<\/?[A-Za-z][\w-]*/

function highlight(line) {
  let out = ''
  let i = 0
  while (i < line.length) {
    const rest = line.slice(i)
    if (rest.startsWith('//')) { out += `<span class="c">${esc(rest)}</span>`; break }
    if (rest.startsWith('/*')) {
      const end = line.indexOf('*/', i + 2)
      const seg = end === -1 ? rest : line.slice(i, end + 2)
      out += `<span class="c">${esc(seg)}</span>`
      i += seg.length
      continue
    }
    const ch = line[i]
    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1
      while (j < line.length) {
        if (line[j] === '\\') { j += 2; continue }
        if (line[j] === ch) { j++; break }
        j++
      }
      out += `<span class="s">${esc(line.slice(i, j))}</span>`
      i = j
      continue
    }
    const tag = rest.match(TAGS)
    if (tag) {
      const seg = tag[0]
      out += `<span class="t">${esc(seg)}</span>`
      i += seg.length
      continue
    }
    const word = rest.match(/^[A-Za-z_$][\w$-]*/)
    if (word) {
      const seg = word[0]
      const after = line.slice(i + seg.length)
      let cls = ''
      if (KEYWORDS.has(seg)) cls = 'k'
      else if (/^\s*=/.test(after)) cls = 'a'
      else if (/^\s*\(/.test(after)) cls = 'f'
      else if (/^\d+$/.test(seg)) cls = 'n'
      out += cls ? `<span class="${cls}">${esc(seg)}</span>` : esc(seg)
      i += seg.length
      continue
    }
    const num = rest.match(/^\d+(?:\.\d+)?/)
    if (num) {
      out += `<span class="n">${esc(num[0])}</span>`
      i += num[0].length
      continue
    }
    out += esc(ch)
    i++
  }
  return out
}

function wrapLine(line, max = 80) {
  if (line.length <= max) return [line]
  const indent = (line.match(/^[ \t]*/) || [''])[0]
  const chunks = []
  let rest = line
  let first = true
  while (rest.length > max) {
    let cut = rest.lastIndexOf(' ', max)
    if (cut < max * 0.5) cut = max
    const piece = rest.slice(0, cut)
    chunks.push(first ? piece : indent + '    ' + piece.trimStart())
    rest = rest.slice(cut).trimStart()
    first = false
  }
  if (rest) chunks.push(first ? rest : indent + '    ' + rest)
  return chunks
}

function render(job) {
  const lines = fs.readFileSync(path.join(ROOT, job.file), 'utf8').split(/\r?\n/)
  const selected = []
  for (let n = job.start; n <= job.end; n++) {
    const raw = lines[n - 1] ?? ''
    const chunks = wrapLine(raw)
    chunks.forEach((chunk, idx) => {
      selected.push({
        no: idx === 0 ? n : '',
        html: highlight(chunk),
        active: idx === 0 && n === job.hl
      })
    })
  }
  const lineHeight = 31
  const chrome = 34 + 38 + 26 + 26
  const height = chrome + selected.length * lineHeight + 26
  const body = selected.map(l => `<div class="ln ${l.active ? 'active' : ''}"><span class="no">${l.no}</span><span class="code">${l.html || '&nbsp;'}</span></div>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:#1E1E1E;width:1200px;height:${height}px;overflow:hidden;
    font-family:"SF Mono","Menlo","Monaco","Consolas",monospace}
  .titlebar{height:34px;background:#3C3C3C;display:flex;align-items:center;padding:0 14px;gap:8px;position:relative}
  .dots{display:flex;gap:8px}.dot{width:12px;height:12px;border-radius:50%}
  .red{background:#FF5F57}.yellow{background:#FEBC2E}.green{background:#28C840}
  .title{position:absolute;left:0;right:0;text-align:center;font:13px -apple-system,"PingFang SC",sans-serif;color:#BDBDBD}
  .tabs{height:38px;background:#252526;display:flex;align-items:stretch;border-bottom:1px solid #1E1E1E}
  .tab{display:flex;align-items:center;gap:8px;padding:0 16px;font:13px -apple-system,"PingFang SC",sans-serif;color:#9D9D9D;background:#2D2D2D;border-right:1px solid #252526}
  .tab.active{background:#1E1E1E;color:#FFFFFF;border-top:1px solid #007ACC}
  .v{color:#41B883;font-weight:700;font-size:12px}.j{color:#F7DF1E;font-weight:700;font-size:11px}
  .body{display:flex;padding:10px 0 0;background:#1E1E1E}
  .editor{flex:1;min-width:0;padding-left:2px}
  .ln{display:flex;height:${lineHeight}px;line-height:${lineHeight}px;white-space:pre;font-size:21px}
  .ln.active{background:#264F78}
  .no{width:42px;flex:none;text-align:right;padding-right:14px;color:#858585;font-size:18px}
  .code{color:#D4D4D4;white-space:pre}
  .c{color:#6A9955}.s{color:#CE9178}.k{color:#C586C0}.t{color:#569CD6}
  .a{color:#9CDCFE}.f{color:#DCDCAA}.n{color:#B5CEA8}
  .status{height:26px;background:#007ACC;color:#FFFFFF;display:flex;align-items:center;justify-content:space-between;
    padding:0 12px;font:12px -apple-system,"PingFang SC",sans-serif;position:absolute;bottom:0;left:0;right:0}
  .left,.right{display:flex;align-items:center;gap:14px}
  </style></head><body>
  <div class="titlebar"><div class="dots"><i class="dot red"></i><i class="dot yellow"></i><i class="dot green"></i></div>
    <div class="title">${job.tab} — micro-mall — Visual Studio Code</div></div>
  <div class="tabs"><div class="tab active"><span class="${job.lang === 'JavaScript' ? 'j' : 'v'}">${job.lang === 'JavaScript' ? 'JS' : 'V'}</span>${job.tab}<span style="color:#858585">×</span></div>
    ${[['ProductFilter.vue','V'],['ProductDetail.vue','V'],['auth.js','JS']].filter(t=>t[0]!==job.tab).slice(0,2).map(t=>`<div class="tab"><span class="${t[1]==='JS'?'j':'v'}">${t[1]}</span>${t[0]}</div>`).join('')}</div>
  <div class="body"><div class="editor">${body}</div></div>
  <div class="status"><div class="left"><span>⎇ main*</span><span>⊗ 0</span><span>△ 0</span></div>
    <div class="right"><span>Ln ${job.hl}, Col 1</span><span>UTF-8</span><span>LF</span><span>${job.lang}</span><span>Go Live</span></div></div>
  </body></html>`
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars', '--force-color-profile=srgb']
})
for (const job of jobs) {
  const html = render(job)
  const page = await browser.newPage()
  const height = Number(html.match(/height:(\d+)px;overflow:hidden/)[1])
  await page.setViewport({ width: 1200, height, deviceScaleFactor: 2 })
  await page.setContent(html, { waitUntil: 'domcontentloaded' })
  await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready })
  await new Promise(r => setTimeout(r, 300))
  const file = path.join(OUT, `${job.key}-vscode.png`)
  await page.screenshot({ path: file, fullPage: true })
  console.log(path.basename(file), `1200x${height}`)
  await page.close()
}
await browser.close()
