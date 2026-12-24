import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'
import { changePoints, POINTS } from '../utils/wallet.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

// 转盘奖品池：index 与前端转盘扇区一一对应，weight 为抽取权重
const PRIZES = [
  { index: 0, label: '满39减5优惠券', couponId: 1, weight: 25 },
  { index: 1, label: '谢谢参与', couponId: null, weight: 18 },
  { index: 2, label: '满29减3优惠券', couponId: 4, weight: 30 },
  { index: 3, label: '满99减10优惠券', couponId: 2, weight: 15 },
  { index: 4, label: '谢谢参与', couponId: null, weight: 10 },
  { index: 5, label: '满199减20优惠券', couponId: 3, weight: 2 }
]

// 服务端直接发券（签到/抽奖奖励），不走 /coupons/receive 的重复领取校验
const grant = (userId, couponId, db = pool) =>
  db.query(
    'INSERT INTO user_coupon (user_id, coupon_id, expire_at) SELECT ?, id, DATE_ADD(NOW(), INTERVAL valid_days DAY) FROM coupon WHERE id = ?',
    [userId, couponId]
  )

const chancesLeft = async (userId, db = pool) => {
  const [[r]] = await db.query(
    'SELECT (SELECT COUNT(*) FROM check_in WHERE user_id = ?) - (SELECT COUNT(*) FROM lottery_log WHERE user_id = ?) AS n',
    [userId, userId]
  )
  return Math.max(0, r.n)
}

// 签到状态：今日是否已签 / 当前连签 / 本月签到日 / 剩余抽奖次数
router.get('/status', async (req, res, next) => {
  try {
    const uid = req.user.id
    const [[today]] = await pool.query('SELECT COUNT(*) AS n FROM check_in WHERE user_id = ? AND check_date = CURDATE()', [uid])
    // 最近一条记录在今天或昨天 → 连签仍在延续
    const [chain] = await pool.query(
      'SELECT streak FROM check_in WHERE user_id = ? AND check_date >= DATE_SUB(CURDATE(), INTERVAL 1 DAY) ORDER BY check_date DESC LIMIT 1',
      [uid]
    )
    const [month] = await pool.query(
      `SELECT DATE_FORMAT(check_date, '%Y-%m-%d') AS d FROM check_in
       WHERE user_id = ? AND check_date >= DATE_FORMAT(CURDATE(), '%Y-%m-01') ORDER BY check_date`,
      [uid]
    )
    const [[total]] = await pool.query('SELECT COUNT(*) AS n FROM check_in WHERE user_id = ?', [uid])
    ok(res, {
      checkedToday: today.n > 0,
      streak: chain.length ? chain[0].streak : 0,
      totalDays: total.n,
      monthDays: month.map(r => r.d),
      lotteryLeft: await chancesLeft(uid)
    })
  } catch (e) { next(e) }
})

// 今日签到：发签到券 + 奖励积分，连签每满 7 天额外发满99减10
router.post('/', async (req, res, next) => {
  const conn = await pool.getConnection()
  try {
    const uid = req.user.id
    const [[dup]] = await conn.query('SELECT COUNT(*) AS n FROM check_in WHERE user_id = ? AND check_date = CURDATE()', [uid])
    if (dup.n > 0) return fail(res, '今日已签到，明天再来吧')
    const [y] = await conn.query(
      'SELECT streak FROM check_in WHERE user_id = ? AND check_date = DATE_SUB(CURDATE(), INTERVAL 1 DAY)',
      [uid]
    )
    const streak = y.length ? y[0].streak + 1 : 1
    await conn.beginTransaction()
    await conn.query('INSERT INTO check_in (user_id, check_date, streak) VALUES (?, CURDATE(), ?)', [uid, streak])
    const points = await changePoints(conn, uid, POINTS.CHECKIN, 'checkin', `每日签到 +${POINTS.CHECKIN} 积分`)
    await conn.query(
      'INSERT INTO user_coupon (user_id, coupon_id, expire_at) SELECT ?, id, DATE_ADD(NOW(), INTERVAL valid_days DAY) FROM coupon WHERE id = ?',
      [uid, 4]
    )
    const bonus = streak % 7 === 0
    if (bonus) {
      await conn.query(
        'INSERT INTO user_coupon (user_id, coupon_id, expire_at) SELECT ?, id, DATE_ADD(NOW(), INTERVAL valid_days DAY) FROM coupon WHERE id = ?',
        [uid, 2]
      )
    }
    await conn.commit()
    ok(res, { streak, bonus, pointsEarned: POINTS.CHECKIN, points, lotteryLeft: await chancesLeft(uid) })
  } catch (e) {
    await conn.rollback().catch(() => {})
    if (e.code === 'ER_DUP_ENTRY') return fail(res, '今日已签到，明天再来吧')
    next(e)
  } finally {
    conn.release()
  }
})

// 抽奖：消耗 1 次机会（每次签到 +1），事务锁用户行防并发白嫖
router.post('/lottery', async (req, res, next) => {
  const conn = await pool.getConnection()
  try {
    const uid = req.user.id
    await conn.beginTransaction()
    await conn.query('SELECT id FROM user WHERE id = ? FOR UPDATE', [uid])
    const left = await chancesLeft(uid, conn)
    if (left <= 0) {
      await conn.rollback()
      return fail(res, '抽奖次数不足，每日签到可获得 1 次机会')
    }
    const totalWeight = PRIZES.reduce((s, p) => s + p.weight, 0)
    let roll = Math.random() * totalWeight
    let hit = PRIZES[PRIZES.length - 1]
    for (const p of PRIZES) {
      roll -= p.weight
      if (roll < 0) { hit = p; break }
    }
    await conn.query('INSERT INTO lottery_log (user_id, prize, coupon_id) VALUES (?, ?, ?)', [uid, hit.label, hit.couponId])
    if (hit.couponId) await grant(uid, hit.couponId, conn)
    await conn.commit()
    ok(res, { index: hit.index, label: hit.label, couponId: hit.couponId, lotteryLeft: left - 1 })
  } catch (e) {
    await conn.rollback().catch(() => {})
    next(e)
  } finally {
    conn.release()
  }
})

export default router
