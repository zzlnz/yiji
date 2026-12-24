import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'
import { getDescendantIds } from '../utils/category.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

// 惰性过期：读取时把已过期的未使用券标记为 expired
const sweep = userId =>
  pool.query(`UPDATE user_coupon SET status = 'expired' WHERE user_id = ? AND status = 'unused' AND expire_at < NOW()`, [userId])

const MINE_SELECT = `SELECT c.id, uc.id AS record_id, uc.status, uc.received_at, uc.expire_at, uc.used_at, uc.order_id,
  c.name, c.type, c.amount, c.discount, c.min_amount, c.category_id, c.description
  FROM user_coupon uc JOIN coupon c ON c.id = uc.coupon_id WHERE uc.user_id = ?`

// 判断用户是否新人（无已支付订单）
async function isNewUser(userId, db = pool) {
  const [[r]] = await db.query(
    `SELECT COUNT(*) c FROM orders WHERE user_id = ? AND status IN ('pending_receipt','pending_review','completed','after_sale')`,
    [userId]
  )
  return r.c === 0
}

// 我的优惠券：可按状态筛选
router.get('/mine', async (req, res, next) => {
  try {
    await sweep(req.user.id)
    const { status } = req.query
    const sql = status
      ? `${MINE_SELECT} AND uc.status = ? ORDER BY uc.expire_at`
      : `${MINE_SELECT} ORDER BY FIELD(uc.status, 'unused', 'used', 'expired'), uc.expire_at`
    const [rows] = await pool.query(sql, status ? [req.user.id, status] : [req.user.id])
    ok(res, rows)
  } catch (e) { next(e) }
})

// 结算可用券：未过期且满足门槛；品类券需订单含该分类商品
router.get('/available', async (req, res, next) => {
  try {
    await sweep(req.user.id)
    const amount = Number(req.query.amount) || 0
    const categoryIds = String(req.query.categoryIds || '')
      .split(',')
      .map(Number)
      .filter(Boolean)
    let categoryAmounts = null
    if (req.query.categoryAmounts) {
      try {
        const parsed = JSON.parse(String(req.query.categoryAmounts))
        if (parsed && typeof parsed === 'object') categoryAmounts = parsed
      } catch { categoryAmounts = null }
    }
    const [rows] = await pool.query(
      `${MINE_SELECT} AND uc.status = 'unused' AND uc.expire_at >= NOW() ORDER BY c.amount DESC`,
      [req.user.id]
    )
    // 预加载品类券的后代分类集合
    const needed = [...new Set(rows.filter(r => r.type === 'category' && r.category_id).map(r => r.category_id))]
    const descMap = {}
    for (const cid of needed) descMap[cid] = new Set(await getDescendantIds(cid))
    const avail = rows.filter(c => {
      if (c.type === 'category' && c.category_id) {
        const desc = descMap[c.category_id]
        if (categoryAmounts) {
          let catSum = 0
          for (const [k, v] of Object.entries(categoryAmounts)) {
            if (desc.has(Number(k))) catSum += Number(v) || 0
          }
          return catSum > 0 && catSum >= Number(c.min_amount)
        }
        const hit = categoryIds.some(id => desc.has(id))
        return hit && amount >= Number(c.min_amount)
      }
      return amount >= Number(c.min_amount)
    })
    ok(res, avail)
  } catch (e) { next(e) }
})

// 领券中心：可免费领取（points_cost=0）的启用券，含领取状态
router.get('/center', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, name, type, amount, discount, min_amount, category_id, valid_days, description,
              status, total_count, received_count, per_user_limit
       FROM coupon WHERE status = 1 AND points_cost = 0
       ORDER BY created_at DESC, id DESC`
    )
    const [myRows] = await pool.query(
      'SELECT coupon_id, COUNT(*) AS cnt FROM user_coupon WHERE user_id = ? GROUP BY coupon_id',
      [req.user.id]
    )
    const myCnt = {}
    myRows.forEach(r => { myCnt[r.coupon_id] = r.cnt })
    const newbie = await isNewUser(req.user.id)
    const list = rows.map(c => {
      const held = myCnt[c.id] || 0
      const limited = c.per_user_limit > 0 && held >= c.per_user_limit
      const soldOut = c.total_count > 0 && c.received_count >= c.total_count
      const newbieOnly = c.type === 'new_user'
      const canReceive = !limited && !soldOut && (!newbieOnly || newbie)
      return { ...c, held, limited, soldOut, canReceive, isNewUser: newbie }
    })
    ok(res, list)
  } catch (e) { next(e) }
})

// 领券：校验启用/免费/总量/每人限领/新人券，事务内领取并 received_count +1
router.post('/receive', async (req, res, next) => {
  const conn = await pool.getConnection()
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    const couponId = Number(req.body?.couponId)
    if (!couponId) return fail(res, '参数错误')
    await conn.beginTransaction()
    const [coupons] = await conn.query('SELECT * FROM coupon WHERE id = ? FOR UPDATE', [couponId])
    if (!coupons.length) return abort('优惠券不存在', 404)
    const c = coupons[0]
    if (c.status !== 1) return abort('优惠券已停用')
    if (Number(c.points_cost) > 0) return abort('该优惠券需使用积分兑换')
    if (c.total_count > 0 && c.received_count >= c.total_count) return abort('优惠券已被领完')
    const [[heldRow]] = await conn.query(
      'SELECT COUNT(*) c FROM user_coupon WHERE user_id = ? AND coupon_id = ?',
      [req.user.id, couponId]
    )
    if (c.per_user_limit > 0 && heldRow.c >= c.per_user_limit) {
      return abort(`每人限领 ${c.per_user_limit} 张`)
    }
    if (c.type === 'new_user' && !(await isNewUser(req.user.id, conn))) {
      return abort('该优惠券仅限新人领取')
    }
    const [result] = await conn.query(
      'INSERT INTO user_coupon (user_id, coupon_id, expire_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))',
      [req.user.id, couponId, c.valid_days]
    )
    await conn.query('UPDATE coupon SET received_count = received_count + 1 WHERE id = ?', [couponId])
    await conn.commit()
    ok(res, { id: result.insertId })
  } catch (e) {
    await conn.rollback().catch(() => {})
    next(e)
  } finally {
    conn.release()
  }
})

export default router
