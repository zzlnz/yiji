import { Router } from 'express'
import { pool } from '../db.js'

const router = Router()

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })

// 附加活动状态 / 倒计时 / 进度 / 剩余库存
const decorate = (row, now) => {
  const start = new Date(row.start_time).getTime()
  const end = new Date(row.end_time).getTime()
  let status
  if (now < start) status = 'upcoming'
  else if (now > end) status = 'ended'
  else status = 'active'
  const remain = Math.max(Number(row.stock) - Number(row.sold), 0)
  const progress = Number(row.stock) > 0 ? Math.min(100, Math.round((Number(row.sold) / Number(row.stock)) * 100)) : 0
  const countdown =
    status === 'active' ? Math.max(0, Math.floor((end - now) / 1000))
    : status === 'upcoming' ? Math.max(0, Math.floor((start - now) / 1000)) : 0
  return { ...row, status, remain, progress, countdown }
}

const SELECT = `SELECT s.id, s.product_id, s.seckill_price, s.original_price, s.stock, s.sold,
  s.limit_per_user, s.start_time, s.end_time, s.sort,
  p.name AS product_name, p.image AS product_image, p.price AS product_price
  FROM seckill s JOIN product p ON p.id = s.product_id
  WHERE s.status = 1 AND p.is_on_sale = 1`

// 秒杀活动列表（公开）：进行中 / 即将开始 / 已结束，前端按状态分 tab
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query(`${SELECT} ORDER BY s.sort DESC, s.start_time ASC, s.id DESC`)
    const now = Date.now()
    const list = rows.map(r => decorate(r, now))
    ok(res, list)
  } catch (e) { next(e) }
})

// 某商品当前进行中的秒杀活动（优先进行中，其次即将开始，最后已结束）
router.get('/product/:productId', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `${SELECT} AND s.product_id = ?
       ORDER BY CASE WHEN NOW() BETWEEN s.start_time AND s.end_time THEN 0 WHEN NOW() < s.start_time THEN 1 ELSE 2 END, s.sort DESC, s.id DESC LIMIT 1`,
      [req.params.productId]
    )
    if (!rows.length) return ok(res, null)
    ok(res, decorate(rows[0], Date.now()))
  } catch (e) { next(e) }
})

export default router
