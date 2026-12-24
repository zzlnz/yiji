import { Router } from 'express'
import multer from 'multer'
import path from 'node:path'
import fs from 'node:fs'
import { config } from '../config.js'
import { authRequired, requireRole } from '../middleware/auth.js'

const ALLOWED = ['.jpg', '.jpeg', '.png', '.gif', '.webp']

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(config.uploadRoot, { recursive: true })
    cb(null, config.uploadRoot)
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    cb(null, `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}${ext}`)
  }
})

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase()
  if (ALLOWED.includes(ext)) cb(null, true)
  else cb(new Error('仅支持 jpg/jpeg/png/gif/webp 格式'))
}

const makeUpload = limit => multer({ storage, fileFilter, limits: { fileSize: limit, files: 1 } })

const router = Router()

const handle = (upload, req, res) => {
  upload.single('file')(req, res, err => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? '文件过大，超出大小限制' : err.message
      return res.status(400).json({ code: 400, message })
    }
    if (!req.file) return res.status(400).json({ code: 400, message: '请选择要上传的文件' })
    res.json({ code: 0, message: 'ok', data: { url: `/uploads/${req.file.filename}` } })
  })
}

// 分类/商品图片：≤500KB，仅管理员
router.post('/image', authRequired('admin'), requireRole(['admin', 'operator']), (req, res) => handle(makeUpload(500 * 1024), req, res))

// 头像：≤2MB、限 1 个文件，双端可用
router.post('/avatar', authRequired(), (req, res) => handle(makeUpload(2 * 1024 * 1024), req, res))

// 售后凭证：≤2MB、限 1 个文件，双端可用
router.post('/proof', authRequired(), (req, res) => handle(makeUpload(2 * 1024 * 1024), req, res))

export default router
