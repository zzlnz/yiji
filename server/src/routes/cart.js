import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'
import { skuSpecText } from '../utils/sku.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

// 关联 SKU：价格 / 库存 / 图片优先取 SKU，没有 SKU 回退到商品级
const CART_SELECT = `SELECT ci.id, ci.product_id AS productId, ci.sku_id AS skuId, ci.quantity, ci.checked,
  p.name, p.freight, p.category_id, p.is_on_sale AS onSale,
  COALESCE(NULLIF(s.image, ''), p.image) AS image,
  COALESCE(s.price, p.price) AS price,
  COALESCE(s.stock, p.stock) AS stock,
  s.specs AS skuSpecs
  FROM cart_item ci JOIN product p ON p.id = ci.product_id
  LEFT JOIN product_sku s ON s.id = ci.sku_id
  WHERE ci.user_id = ? ORDER BY ci.id DESC`

// 统一附加 skuSpecs 展示文本
const decorate = rows => rows.map(r => ({ ...r, skuSpecsText: skuSpecText(r.skuSpecs) }))

// SQLite 兼容的加购累加：现有 cart_item 没有唯一索引，不能用
// ON DUPLICATE KEY UPDATE / ON CONFLICT(...) DO UPDATE；改为显式查再写（参数化）。
// 语义与 MySQL 版一致：已有同商品同 SKU 行时数量累加且不超过库存 cap。
const addToCart = async (userId, productId, skuId, qty, cap) => {
  const [[existing]] = await pool.query(
    'SELECT id, quantity FROM cart_item WHERE user_id = ? AND product_id = ? AND sku_id = ?',
    [userId, productId, skuId]
  )
  if (existing) {
    await pool.query('UPDATE cart_item SET quantity = ? WHERE id = ?',
      [Math.min(Number(existing.quantity) + qty, cap), existing.id])
  } else {
    await pool.query('INSERT INTO cart_item (user_id, product_id, sku_id, quantity) VALUES (?, ?, ?, ?)',
      [userId, productId, skuId, qty])
  }
}

// 购物车列表（含商品 / SKU 快照信息）
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query(CART_SELECT, [req.user.id])
    ok(res, decorate(rows))
  } catch (e) { next(e) }
})

// 加入购物车（同商品同 SKU 累加数量；无 SKU 时 skuId 为 0）
router.post('/', async (req, res, next) => {
  try {
    const { productId, quantity = 1, skuId = 0 } = req.body || {}
    const qty = Number(quantity)
    const sid = Number(skuId) || 0
    if (!productId || !Number.isInteger(qty) || qty < 1) return fail(res, '参数错误')
    const [products] = await pool.query('SELECT id, stock, is_on_sale FROM product WHERE id = ?', [productId])
    if (!products.length) return fail(res, '商品不存在')
    if (!products[0].is_on_sale) return fail(res, '商品已下架')
    let cap = products[0].stock
    if (sid > 0) {
      const [skus] = await pool.query('SELECT id, product_id, stock, status FROM product_sku WHERE id = ?', [sid])
      if (!skus.length || skus[0].product_id !== Number(productId) || !skus[0].status) return fail(res, '规格不存在')
      if (skus[0].stock < qty) return fail(res, '该规格库存不足')
      cap = skus[0].stock
    } else if (products[0].stock < qty) {
      return fail(res, '库存不足')
    }
    await addToCart(req.user.id, productId, sid, qty, cap)
    ok(res, null)
  } catch (e) { next(e) }
})

// 登录后合并本地临时购物车（支持 SKU）
router.post('/merge', async (req, res, next) => {
  try {
    const { items = [] } = req.body || {}
    for (const it of items) {
      const qty = Number(it.quantity)
      const sid = Number(it.skuId) || 0
      if (!it.productId || !Number.isInteger(qty) || qty < 1) continue
      const [products] = await pool.query('SELECT stock, is_on_sale FROM product WHERE id = ?', [it.productId])
      if (!products.length || !products[0].is_on_sale) continue
      let cap = products[0].stock
      if (sid > 0) {
        const [skus] = await pool.query('SELECT product_id, stock, status FROM product_sku WHERE id = ?', [sid])
        if (!skus.length || skus[0].product_id !== Number(it.productId) || !skus[0].status) continue
        cap = skus[0].stock
      }
      await addToCart(req.user.id, it.productId, sid, Math.min(qty, cap), cap)
    }
    const [rows] = await pool.query(CART_SELECT, [req.user.id])
    ok(res, decorate(rows))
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
      const sid = items[0].sku_id || 0
      let cap
      if (sid > 0) {
        const [skus] = await pool.query('SELECT stock FROM product_sku WHERE id = ?', [sid])
        cap = skus[0]?.stock ?? 0
      } else {
        const [products] = await pool.query('SELECT stock FROM product WHERE id = ?', [items[0].product_id])
        cap = products[0]?.stock ?? 0
      }
      if (cap < qty) return fail(res, '库存不足')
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
