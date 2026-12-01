import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })

// 我的评价列表
router.get('/mine', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, p.name AS productName, p.image AS productImage, o.order_no
       FROM review r
       LEFT JOIN product p ON p.id = r.product_id
       LEFT JOIN orders o ON o.id = r.order_id
       WHERE r.user_id = ? ORDER BY r.id DESC`,
      [req.user.id]
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

export default router
