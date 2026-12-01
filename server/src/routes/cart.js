import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

const CART_SELECT = `SELECT ci.id, ci.product_id AS productId, ci.quantity, ci.checked,
  p.name, p.image, p.price, p.stock, p.freight, p.is_on_sale AS onSale
  FROM cart_item ci JOIN product p ON p.id = ci.product_id
  WHERE ci.user_id = ? ORDER BY ci.id DESC`

// 购物车列表（含商品快照信息）
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query(CART_SELECT, [req.user.id])
    ok(res, rows)
  } catch (e) { next(e) }
})

// 加入购物车（同商品累加数量）
router.post('/', async (req, res, next) => {
  try {
    const { productId, quantity = 1 } = req.body || {}
    const qty = Number(quantity)
    if (!productId || !Number.isInteger(qty) || qty < 1) return fail(res, '参数错误')
    const [products] = await pool.query('SELECT id, stock, is_on_sale FROM product WHERE id = ?', [productId])
    if (!products.length) return fail(res, '商品不存在')
    if (!products[0].is_on_sale) return fail(res, '商品已下架')
    if (products[0].stock < qty) return fail(res, '库存不足')
    await pool.query(
      `INSERT INTO cart_item (user_id, product_id, quantity) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + VALUES(quantity), ?)`,
      [req.user.id, productId, qty, products[0].stock]
    )
    ok(res, null)
  } catch (e) { next(e) }
})

// 登录后合并本地临时购物车
router.post('/merge', async (req, res, next) => {
  try {
    const { items = [] } = req.body || {}
    for (const it of items) {
      const qty = Number(it.quantity)
      if (!it.productId || !Number.isInteger(qty) || qty < 1) continue
      const [products] = await pool.query('SELECT stock, is_on_sale FROM product WHERE id = ?', [it.productId])
      if (!products.length || !products[0].is_on_sale) continue
      await pool.query(
        `INSERT INTO cart_item (user_id, product_id, quantity) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + VALUES(quantity), ?)`,
        [req.user.id, it.productId, qty, products[0].stock]
      )
    }
    const [rows] = await pool.query(CART_SELECT, [req.user.id])
    ok(res, rows)
  } catch (e) { next(e) }
})

// 修改数量/勾选状态
router.put('/:id', async (req, res, next) => {
  try {
    const { quantity, checked } = req.body || {}
    const [items] = await pool.query('SELECT * FROM cart_item WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    if (!items.length) return fail(res, '购物车条目不存在', 404)
    if (quantity !== undefined) {
      const qty = Number(quantity)
      if (!Number.isInteger(qty) || qty < 1) return fail(res, '数量需为正整数')
      const [products] = await pool.query('SELECT stock FROM product WHERE id = ?', [items[0].product_id])
      if (products[0].stock < qty) return fail(res, '库存不足')
      await pool.query('UPDATE cart_item SET quantity = ? WHERE id = ?', [qty, items[0].id])
    }
    if (checked !== undefined) {
      await pool.query('UPDATE cart_item SET checked = ? WHERE id = ?', [checked ? 1 : 0, items[0].id])
    }
    ok(res, null)
  } catch (e) { next(e) }
})

// 删除条目
router.delete('/:id', async (req, res, next) => {
  try {
    await pool.query('DELETE FROM cart_item WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    ok(res, null)
  } catch (e) { next(e) }
})

export default router
