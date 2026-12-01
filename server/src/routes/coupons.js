import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

// 惰性过期：读取时把已过期的未使用券标记为 expired
const sweep = userId =>
  pool.query(`UPDATE user_coupon SET status = 'expired' WHERE user_id = ? AND status = 'unused' AND expire_at < NOW()`, [userId])

const MINE_SELECT = `SELECT uc.id, uc.status, uc.received_at, uc.expire_at, uc.used_at, uc.order_id,
  c.name, c.amount, c.min_amount
  FROM user_coupon uc JOIN coupon c ON c.id = uc.coupon_id WHERE uc.user_id = ?`

// 我的优惠券：可按状态筛选
router.get('/mine', async (req, res, next) => {
  try {
    await sweep(req.user.id)
    const { status } = req.query
    const sql = status ? `${MINE_SELECT} AND uc.status = ? ORDER BY uc.expire_at` : `${MINE_SELECT} ORDER BY FIELD(uc.status, 'unused', 'used', 'expired'), uc.expire_at`
    const [rows] = await pool.query(sql, status ? [req.user.id, status] : [req.user.id])
    ok(res, rows)
  } catch (e) { next(e) }
})

// 结算可用券：未过期且满足门槛（按商品金额）
router.get('/available', async (req, res, next) => {
  try {
    await sweep(req.user.id)
    const amount = Number(req.query.amount) || 0
    const [rows] = await pool.query(
      `${MINE_SELECT} AND uc.status = 'unused' AND uc.expire_at >= NOW() AND c.min_amount <= ? ORDER BY c.amount DESC`,
      [req.user.id, amount]
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

// 领券（签到/活动发放复用）：同一券未使用完不可重复领
router.post('/receive', async (req, res, next) => {
  try {
    const couponId = Number(req.body?.couponId)
    if (!couponId) return fail(res, '参数错误')
    const [coupons] = await pool.query('SELECT * FROM coupon WHERE id = ?', [couponId])
    if (!coupons.length) return fail(res, '优惠券不存在', 404)
    const [held] = await pool.query(
      `SELECT id FROM user_coupon WHERE user_id = ? AND coupon_id = ? AND status = 'unused' AND expire_at >= NOW()`,
      [req.user.id, couponId]
    )
    if (held.length) return fail(res, '已领取过该优惠券，先用完再来领吧')
    const [result] = await pool.query(
      'INSERT INTO user_coupon (user_id, coupon_id, expire_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))',
      [req.user.id, couponId, coupons[0].valid_days]
    )
    ok(res, { id: result.insertId })
  } catch (e) { next(e) }
})

export default router
