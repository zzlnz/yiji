import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

// 通知列表：支持分类筛选 + 分页，并返回未读总数
router.get('/', async (req, res, next) => {
  try {
    const { type, page = 1, pageSize = 20 } = req.query
    const ps = Math.min(Math.max(Number(pageSize) || 20, 1), 100)
    const pg = Math.max(Number(page) || 1, 1)
    const where = ['user_id = ?']
    const params = [req.user.id]
    if (type && type !== 'all') { where.push('type = ?'); params.push(type) }
    const ws = 'WHERE ' + where.join(' AND ')
    const [[{ c: total }]] = await pool.query(`SELECT COUNT(*) AS c FROM notification ${ws}`, params)
    const [[{ u: unread }]] = await pool.query(
      'SELECT COUNT(*) AS u FROM notification WHERE user_id = ? AND is_read = 0', [req.user.id]
    )
    const [list] = await pool.query(
      `SELECT id, type, title, content, is_read, created_at FROM notification ${ws} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, ps, (pg - 1) * ps]
    )
    ok(res, { list, total, unread, page: pg, pageSize: ps })
  } catch (e) { next(e) }
})

// 标记单条已读（校验归属）
router.put('/:id/read', async (req, res, next) => {
  try {
    const [r] = await pool.query(
      'UPDATE notification SET is_read = 1 WHERE id = ? AND user_id = ?',
      [Number(req.params.id), req.user.id]
    )
    if (!r.affectedRows) return fail(res, '通知不存在', 404)
    const [[{ u: unread }]] = await pool.query(
      'SELECT COUNT(*) AS u FROM notification WHERE user_id = ? AND is_read = 0', [req.user.id]
    )
    ok(res, { unread })
  } catch (e) { next(e) }
})

// 全部标记已读
router.put('/read-all', async (req, res, next) => {
  try {
    await pool.query('UPDATE notification SET is_read = 1 WHERE user_id = ? AND is_read = 0', [req.user.id])
    ok(res, { unread: 0 })
  } catch (e) { next(e) }
})

export default router
