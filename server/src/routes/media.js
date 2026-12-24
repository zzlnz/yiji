import { Router } from 'express'
import path from 'node:path'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { config } from '../config.js'
import { authRequired, requireRole } from '../middleware/auth.js'

const router = Router()
const __dirname = path.dirname(fileURLToPath(import.meta.url))
// 部署产物中静态图在 dist/public，本地开发在 micro-mall/public
const FASHION_ROOT_CANDIDATES = [
  path.resolve(process.cwd(), 'public/images/fashion'),
  path.resolve(__dirname, '../../../micro-mall/public/images/fashion')
]
const FASHION_ROOT = FASHION_ROOT_CANDIDATES.find(dir => fs.existsSync(dir)) || FASHION_ROOT_CANDIDATES[1]

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp'])
const ROOTS = [
  { key: 'fashion', label: '站内图库', dir: FASHION_ROOT, prefix: '/images/fashion' },
  { key: 'uploads', label: '上传图片', dir: config.uploadRoot, prefix: '/uploads' }
]

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

const readUInt24LE = (buf, offset) => buf[offset] | (buf[offset + 1] << 8) | (buf[offset + 2] << 16)

const imageSize = buf => {
  if (!buf || buf.length < 12) return { width: 0, height: 0 }
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
  }
  // GIF
  if (buf.toString('ascii', 0, 3) === 'GIF') {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) }
  }
  // JPEG：扫描 SOF 标记
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) { offset += 1; continue }
      const marker = buf[offset + 1]
      if (marker >= 0xc0 && marker <= 0xc3 || marker >= 0xc5 && marker <= 0xc7 || marker >= 0xc9 && marker <= 0xcb || marker >= 0xcd && marker <= 0xcf) {
        return { width: buf.readUInt16BE(offset + 7), height: buf.readUInt16BE(offset + 5) }
      }
      const length = buf.readUInt16BE(offset + 2)
      if (!length || length < 2) break
      offset += 2 + length
    }
  }
  // WebP
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const type = buf.toString('ascii', 12, 16)
    if (type === 'VP8X' && buf.length >= 30) return { width: readUInt24LE(buf, 24) + 1, height: readUInt24LE(buf, 27) + 1 }
    if (type === 'VP8 ' && buf.length >= 30) {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff }
    }
  }
  return { width: 0, height: 0 }
}

const readSize = async file => {
  let handle
  try {
    handle = await fsp.open(file, 'r')
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(64 * 1024), 0, 64 * 1024, 0)
    return imageSize(buffer.subarray(0, bytesRead))
  } catch {
    return { width: 0, height: 0 }
  } finally {
    await handle?.close().catch(() => {})
  }
}

const scanRoot = async root => {
  const result = []
  if (!fs.existsSync(root.dir)) return result
  const walk = async (dir, rel = '', depth = 0) => {
    if (depth > 3) return
    let entries = []
    try { entries = await fsp.readdir(dir, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      const full = path.join(dir, entry.name)
      const relPath = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        await walk(full, relPath, depth + 1)
        continue
      }
      if (!IMAGE_EXT.has(path.extname(entry.name).toLowerCase())) continue
      let stat
      try { stat = await fsp.stat(full) } catch { continue }
      const dim = await readSize(full)
      result.push({
        id: `${root.key}:${relPath}`,
        name: entry.name,
        url: `${root.prefix}/${relPath.split('/').map(encodeURIComponent).join('/')}`,
        source: root.key,
        folder: rel || '根目录',
        width: dim.width,
        height: dim.height,
        size: stat.size,
        mtime: stat.mtime.toISOString()
      })
    }
  }
  await walk(root.dir)
  return result
}

router.use(authRequired('admin'), requireRole(['admin', 'operator']))

// 图库列表：关键词、目录筛选 + 分页
router.get('/', async (req, res, next) => {
  try {
    const { q = '', folder = '', source = '', sort = 'recent' } = req.query
    const page = Math.max(1, Number(req.query.page) || 1)
    const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize) || 60))
    const all = (await Promise.all(ROOTS.map(scanRoot))).flat()
    let list = source ? all.filter(x => x.source === source) : all.slice()
    if (folder) {
      const [maybeSource, ...rest] = String(folder).split(':')
      if (ROOTS.some(r => r.key === maybeSource) && rest.length) {
        const name = rest.join(':')
        list = list.filter(x => x.source === maybeSource && x.folder === name)
      } else {
        list = list.filter(x => x.folder === folder)
      }
    }
    if (q.trim()) {
      const kw = q.trim().toLowerCase()
      list = list.filter(x => x.name.toLowerCase().includes(kw) || x.folder.toLowerCase().includes(kw))
    }
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    else list.sort((a, b) => new Date(b.mtime) - new Date(a.mtime))

    const folderMap = new Map()
    for (const item of all) {
      const key = `${item.source}:${item.folder}`
      const hit = folderMap.get(key)
      if (hit) hit.count += 1
      else folderMap.set(key, { value: key, label: `${item.source === 'uploads' ? '上传' : '图库'} / ${item.folder}`, count: 1 })
    }
    const total = list.length
    const start = (page - 1) * pageSize
    ok(res, {
      list: list.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      folders: [...folderMap.values()].sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'))
    })
  } catch (e) { next(e) }
})

// 保存前断图检查：只认可扫描目录内的真实文件
router.post('/check', async (req, res, next) => {
  try {
    const urls = Array.isArray(req.body?.urls) ? req.body.urls.slice(0, 100) : []
    const missing = []
    for (const raw of urls) {
      const url = String(raw || '')
      const root = ROOTS.find(r => url === r.prefix || url.startsWith(`${r.prefix}/`))
      if (!root) { missing.push(url); continue }
      let rel
      try {
        rel = decodeURIComponent(url.slice(root.prefix.length).replace(/^\/+/, ''))
      } catch {
        missing.push(url); continue
      }
      if (!rel) { missing.push(url); continue }
      const full = path.resolve(root.dir, rel)
      if (!full.startsWith(`${root.dir}${path.sep}`)) { missing.push(url); continue }
      try {
        const st = await fsp.stat(full)
        if (!st.isFile()) missing.push(url)
      } catch { missing.push(url) }
    }
    ok(res, { missing })
  } catch (e) { next(e) }
})

export default router
