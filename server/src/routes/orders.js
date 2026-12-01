import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

const genOrderNo = () => `SO${Date.now()}${Math.floor(Math.random() * 900 + 100)}`

// 创建订单：fromCart=已勾选购物车；items=立即购买直购
// 事务内逐件锁行扣库存，取消/退款时回滚
router.post('/', async (req, res, next) => {
  const conn = await pool.getConnection()
  try {
    const { receiver, address, items: directItems, fromCart = true } = req.body || {}
    if (!receiver || !address) return fail(res, '请填写收货人和收货地址')

    let lines = []
    if (directItems?.length) {
      for (const it of directItems) {
        const qty = Number(it.quantity)
        if (!it.productId || !Number.isInteger(qty) || qty < 1) return fail(res, '商品参数错误')
        const [rows] = await conn.query('SELECT id, name, image, price, stock, freight FROM product WHERE id = ? FOR UPDATE', [it.productId])
        if (!rows.length) return fail(res, '商品不存在')
        if (rows[0].stock < qty) return fail(res, `「${rows[0].name}」库存不足`)
        lines.push({ ...rows[0], quantity: qty })
      }
    } else if (fromCart) {
      const [rows] = await conn.query(
        `SELECT p.id, p.name, p.image, p.price, p.stock, p.freight, ci.quantity, ci.id AS cartId
         FROM cart_item ci JOIN product p ON p.id = ci.product_id
         WHERE ci.user_id = ? AND ci.checked = 1 FOR UPDATE`,
        [req.user.id]
      )
      if (!rows.length) return fail(res, '请先勾选要结算的商品')
      for (const r of rows) {
        if (r.stock < r.quantity) return fail(res, `「${r.name}」库存不足`)
      }
      lines = rows
    } else {
      return fail(res, '没有可结算的商品')
    }

    const goods = lines.reduce((s, l) => s + Number(l.price) * l.quantity, 0)
    const freight = lines.reduce((s, l) => Math.max(s, Number(l.freight)), 0)
    const total = (goods + freight).toFixed(2)
    const orderNo = genOrderNo()

    await conn.beginTransaction()
    const [result] = await conn.query(
      'INSERT INTO orders (order_no, user_id, total_amount, status, receiver, address) VALUES (?, ?, ?, ?, ?, ?)',
      [orderNo, req.user.id, total, 'pending_payment', receiver, address]
    )
    const orderId = result.insertId
    for (const l of lines) {
      await conn.query(
        'INSERT INTO order_item (order_id, product_id, product_name, image, price, quantity) VALUES (?, ?, ?, ?, ?, ?)',
        [orderId, l.id, l.name, l.image, l.price, l.quantity]
      )
      await conn.query('UPDATE product SET stock = stock - ?, sales = sales + ? WHERE id = ?', [l.quantity, l.quantity, l.id])
    }
    if (!directItems?.length) {
      await conn.query('DELETE FROM cart_item WHERE user_id = ? AND checked = 1', [req.user.id])
    }
    await conn.commit()
    ok(res, { id: orderId, orderNo, totalAmount: total, status: 'pending_payment' })
  } catch (e) {
    await conn.rollback().catch(() => {})
    next(e)
  } finally {
    conn.release()
  }
})

// 我的订单列表（可按状态筛选）
router.get('/', async (req, res, next) => {
  try {
    const { status } = req.query
    const where = ['user_id = ?']
    const params = [req.user.id]
    if (status) { where.push('status = ?'); params.push(status) }
    const [orders] = await pool.query(`SELECT * FROM orders WHERE ${where.join(' AND ')} ORDER BY id DESC`, params)
    if (orders.length) {
      const [items] = await pool.query('SELECT * FROM order_item WHERE order_id IN (?)', [orders.map(o => o.id)])
      orders.forEach(o => { o.items = items.filter(i => i.order_id === o.id) })
    }
    ok(res, orders)
  } catch (e) { next(e) }
})

// 订单详情（含售后记录）
router.get('/:id', async (req, res, next) => {
  try {
    const [orders] = await pool.query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    if (!orders.length) return fail(res, '订单不存在', 404)
    const [items] = await pool.query('SELECT * FROM order_item WHERE order_id = ?', [req.params.id])
    const [afterSale] = await pool.query('SELECT * FROM after_sale WHERE order_id = ? ORDER BY id DESC LIMIT 1', [req.params.id])
    const [reviews] = await pool.query('SELECT * FROM review WHERE order_id = ?', [req.params.id])
    ok(res, { ...orders[0], items, afterSale: afterSale[0] || null, reviews })
  } catch (e) { next(e) }
})

// 状态流转：仅允许合法迁移，服务端校验
const transition = async (req, res, next, from, to, extraCols = {}) => {
  try {
    const [orders] = await pool.query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    if (!orders.length) return fail(res, '订单不存在', 404)
    if (!from.includes(orders[0].status)) return fail(res, '当前订单状态不允许该操作')
    const sets = ['status = ?']
    const params = [to]
    for (const [col, val] of Object.entries(extraCols)) { sets.push(`${col} = ?`); params.push(val) }
    params.push(req.params.id)
    await pool.query(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`, params)
    ok(res, { id: Number(req.params.id), status: to })
  } catch (e) { next(e) }
}

// 模拟支付
router.post('/:id/pay', (req, res, next) =>
  transition(req, res, next, ['pending_payment'], 'pending_receipt', { paid_at: new Date() }))

// 确认收货
router.post('/:id/receive', (req, res, next) =>
  transition(req, res, next, ['pending_receipt'], 'pending_review', { received_at: new Date() }))

// 取消订单（待付款）：事务回滚库存与销量
router.post('/:id/cancel', async (req, res, next) => {
  const conn = await pool.getConnection()
  try {
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? AND user_id = ? FOR UPDATE', [req.params.id, req.user.id])
    if (!orders.length) return fail(res, '订单不存在', 404)
    if (orders[0].status !== 'pending_payment') return fail(res, '仅待付款订单可取消')
    const [items] = await conn.query('SELECT * FROM order_item WHERE order_id = ?', [req.params.id])
    await conn.beginTransaction()
    for (const it of items) {
      await conn.query('UPDATE product SET stock = stock + ?, sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.quantity, it.product_id])
    }
    await conn.query('UPDATE orders SET status = ? WHERE id = ?', ['cancelled', req.params.id])
    await conn.commit()
    ok(res, { id: Number(req.params.id), status: 'cancelled' })
  } catch (e) {
    await conn.rollback().catch(() => {})
    next(e)
  } finally {
    conn.release()
  }
})

// 评价：待评价订单 → 已完成，按订单商品逐件写入评价
router.post('/:id/review', async (req, res, next) => {
  const conn = await pool.getConnection()
  try {
    const { rating = 5, content = '' } = req.body || {}
    const score = Number(rating)
    if (!Number.isInteger(score) || score < 1 || score > 5) return fail(res, '评分需为 1-5 星')
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? AND user_id = ? FOR UPDATE', [req.params.id, req.user.id])
    if (!orders.length) return fail(res, '订单不存在', 404)
    if (orders[0].status !== 'pending_review') return fail(res, '仅待评价订单可评价')
    const [items] = await conn.query('SELECT * FROM order_item WHERE order_id = ?', [req.params.id])
    await conn.beginTransaction()
    for (const it of items) {
      await conn.query(
        'INSERT INTO review (order_id, product_id, user_id, rating, content) VALUES (?, ?, ?, ?, ?)',
        [req.params.id, it.product_id, req.user.id, score, String(content).slice(0, 500)]
      )
    }
    await conn.query('UPDATE orders SET status = ? WHERE id = ?', ['completed', req.params.id])
    await conn.commit()
    ok(res, { id: Number(req.params.id), status: 'completed' })
  } catch (e) {
    await conn.rollback().catch(() => {})
    next(e)
  } finally {
    conn.release()
  }
})

// 申请售后：待收货/待评价/已完成 → 售后中，生成售后单
router.post('/:id/after-sale', async (req, res, next) => {
  const conn = await pool.getConnection()
  try {
    const { reason } = req.body || {}
    if (!reason || !reason.trim()) return fail(res, '请填写售后原因')
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? AND user_id = ? FOR UPDATE', [req.params.id, req.user.id])
    if (!orders.length) return fail(res, '订单不存在', 404)
    if (!['pending_receipt', 'pending_review', 'completed'].includes(orders[0].status)) {
      return fail(res, '当前订单状态不允许申请售后')
    }
    const [existing] = await conn.query(
      'SELECT id FROM after_sale WHERE order_id = ? AND status = ?', [req.params.id, 'processing']
    )
    if (existing.length) return fail(res, '已有处理中的售后申请')
    await conn.beginTransaction()
    await conn.query(
      'INSERT INTO after_sale (order_id, user_id, reason, status, refund_amount) VALUES (?, ?, ?, ?, ?)',
      [req.params.id, req.user.id, reason.trim().slice(0, 255), 'processing', orders[0].total_amount]
    )
    await conn.query('UPDATE orders SET status = ? WHERE id = ?', ['after_sale', req.params.id])
    await conn.commit()
    ok(res, { id: Number(req.params.id), status: 'after_sale' })
  } catch (e) {
    await conn.rollback().catch(() => {})
    next(e)
  } finally {
    conn.release()
  }
})

export default router
