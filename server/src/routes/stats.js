import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
router.use(authRequired('admin'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })

// 概览统计：商品数/分类数/访问次数/用户数/订单数
router.get('/overview', async (req, res, next) => {
  try {
    const [[p]] = await pool.query('SELECT COUNT(*) AS n FROM product')
    const [[c]] = await pool.query('SELECT COUNT(*) AS n FROM category')
    const [[v]] = await pool.query('SELECT COUNT(*) AS n FROM visit_log')
    const [[u]] = await pool.query('SELECT COUNT(*) AS n FROM user')
    const [[o]] = await pool.query('SELECT COUNT(*) AS n FROM orders')
    ok(res, { productCount: p.n, categoryCount: c.n, visitCount: v.n, userCount: u.n, orderCount: o.n })
  } catch (e) { next(e) }
})

// 按月聚合成交额与订单数（排除已取消），补齐 12 个月
router.get('/monthly', async (req, res, next) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear()
    const [rows] = await pool.query(
      `SELECT MONTH(created_at) AS month, SUM(total_amount) AS amount, COUNT(*) AS count
       FROM orders WHERE YEAR(created_at) = ? AND status != 'cancelled'
       GROUP BY MONTH(created_at)`,
      [year]
    )
    const data = Array.from({ length: 12 }, (_, i) => {
      const hit = rows.find(r => r.month === i + 1)
      return { month: i + 1, amount: hit ? Number(hit.amount) : 0, count: hit ? hit.count : 0 }
    })
    ok(res, { year, months: data })
  } catch (e) { next(e) }
})

// 一级分类商品分布（后台饼图，点击下钻到商品管理）
router.get('/category-distribution', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT pc.id, pc.name, COUNT(p.id) AS count
       FROM category pc
       LEFT JOIN category cc ON cc.parent_id = pc.id
       LEFT JOIN product p ON p.category_id = cc.id
       WHERE pc.level = 1
       GROUP BY pc.id, pc.name ORDER BY count DESC, pc.id`
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

export default router
