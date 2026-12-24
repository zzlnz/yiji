import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'
import { getWallet, changeBalance, changePoints } from '../utils/wallet.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

// 钱包概览：余额 / 积分 / 累计充值
router.get('/', async (req, res, next) => {
  try {
    const w = await getWallet(req.user.id)
    ok(res, { balance: Number(w.balance), points: w.points, totalRecharged: Number(w.total_recharged) })
  } catch (e) { next(e) }
})

// 余额充值（模拟）：金额 0.01 ~ 50000，即时到账
router.post('/recharge', async (req, res, next) => {
  const conn = await pool.getConnection()
  try {
    const amount = Number(req.body?.amount)
    if (!Number.isFinite(amount) || amount < 0.01 || amount > 50000) {
      return fail(res, '充值金额需在 0.01 ~ 50000 之间')
    }
    const amt = Number(amount.toFixed(2))
    await conn.beginTransaction()
    await changeBalance(conn, req.user.id, amt, 'recharge', `余额充值 ¥${amt.toFixed(2)}`)
    await conn.commit()
    const w = await getWallet(req.user.id)
    ok(res, { balance: Number(w.balance), points: w.points, totalRecharged: Number(w.total_recharged) })
  } catch (e) {
    await conn.rollback().catch(() => {})
    next(e)
  } finally {
    conn.release()
  }
})

// 流水：余额明细 + 积分明细（最近 50 条）
router.get('/logs', async (req, res, next) => {
  try {
    const [balanceLogs] = await pool.query(
      'SELECT id, change_amount AS changeAmount, balance_after AS balanceAfter, type, remark, created_at AS createdAt FROM wallet_log WHERE user_id = ? ORDER BY id DESC LIMIT 50',
      [req.user.id]
    )
    const [pointsLogs] = await pool.query(
      'SELECT id, change_amount AS changeAmount, balance_after AS balanceAfter, type, remark, created_at AS createdAt FROM points_log WHERE user_id = ? ORDER BY id DESC LIMIT 50',
      [req.user.id]
    )
    ok(res, { balanceLogs, pointsLogs })
  } catch (e) { next(e) }
})

// 积分兑换商城：可积分兑换的启用券列表
router.get('/exchange-coupons', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, amount, min_amount AS minAmount, valid_days AS validDays, points_cost AS pointsCost FROM coupon WHERE points_cost > 0 AND status = 1 AND (total_count = 0 OR received_count < total_count) ORDER BY points_cost ASC'
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

// 积分兑换优惠券：事务内锁定券行，校验库存/限领，扣减积分并发放券
router.post('/exchange', async (req, res, next) => {
  const conn = await pool.getConnection()
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    const couponId = Number(req.body?.couponId)
    if (!couponId) return fail(res, '请选择要兑换的优惠券')
    await conn.beginTransaction()
    const [coupons] = await conn.query('SELECT * FROM coupon WHERE id = ? AND points_cost > 0 AND status = 1 FOR UPDATE', [couponId])
    if (!coupons.length) return abort('该优惠券不可兑换')
    const c = coupons[0]
    if (c.total_count > 0 && c.received_count >= c.total_count) return abort('优惠券已被兑完')
    const [[heldRow]] = await conn.query(
      'SELECT COUNT(*) c FROM user_coupon WHERE user_id = ? AND coupon_id = ?',
      [req.user.id, couponId]
    )
    if (c.per_user_limit > 0 && heldRow.c >= c.per_user_limit) {
      return abort(`每人限兑 ${c.per_user_limit} 张`)
    }
    const cost = c.points_cost
    const points = await changePoints(conn, req.user.id, -cost, 'exchange', `兑换：${c.name}`, couponId)
    await conn.query(
      'INSERT INTO user_coupon (user_id, coupon_id, expire_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))',
      [req.user.id, couponId, c.valid_days]
    )
    await conn.query('UPDATE coupon SET received_count = received_count + 1 WHERE id = ?', [couponId])
    await conn.commit()
    ok(res, { points, coupon: c.name })
  } catch (e) {
    await conn.rollback().catch(() => {})
    if (e.message === '积分不足') return fail(res, '积分不足，无法兑换')
    next(e)
  } finally {
    conn.release()
  }
})

export default router
