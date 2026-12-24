import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { pool } from '../db.js'
import { config } from '../config.js'

const router = Router()

// 前台埋点事件白名单，避免把任意请求写成统计事件
const EVENTS = new Set(['page_view', 'product_view', 'add_cart', 'checkout', 'order_created', 'pay_success'])

const optionalUserId = req => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return null
  try {
    const payload = jwt.verify(token, config.jwtSecret)
    return payload?.role === 'user' && payload?.type !== 'refresh' ? (payload.id || null) : null
  } catch {
    return null
  }
}

// 前台异步上报，失败不阻塞业务。使用 204，避免每次埋点都返回 JSON。
router.post('/event', async (req, res) => {
  const { event, sessionId, path, productId, orderId, metadata } = req.body || {}
  if (!EVENTS.has(event)) return res.status(400).json({ code: 400, message: '未知事件类型' })
  const sid = String(sessionId || '').trim().slice(0, 64)
  if (!sid) return res.status(400).json({ code: 400, message: '缺少会话标识' })

  try {
    const meta = metadata == null ? null : JSON.stringify(metadata).slice(0, 2000)
    await pool.query(
      `INSERT INTO analytics_event
       (session_id, user_id, event_type, page_path, product_id, order_id, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        sid,
        optionalUserId(req),
        event,
        String(path || '').slice(0, 255) || null,
        Number(productId) || null,
        Number(orderId) || null,
        meta
      ]
    )
    res.status(204).end()
  } catch {
    // 埋点失败不能影响前台主流程；表未迁移时也静默
    res.status(204).end()
  }
})

export default router
