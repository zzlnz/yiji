import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'
import { changePoints, changeBalance, POINTS } from '../utils/wallet.js'
import { getDescendantIds } from '../utils/category.js'
import { containsSensitive } from '../utils/sensitive.js'
import { parseDbTime } from '../utils/time.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

const genOrderNo = () => `SO${Date.now()}${Math.floor(Math.random() * 900 + 100)}`

// 创建订单：fromCart=已勾选购物车；items=立即购买直购
// 事务内逐件锁行扣库存，取消/退款时回滚
router.post('/', async (req, res, next) => {
  const conn = await pool.getConnection()
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    const { receiver, address, items: directItems, fromCart = true, couponId, useBalance = false, pointsToUse = 0, seckillId } = req.body || {}
    if (!receiver || !address) return fail(res, '请填写收货人和收货地址')
    const remark = String(req.body?.remark || '').trim().slice(0, 100)

    await conn.beginTransaction()

    let lines = []
    if (directItems?.length) {
      // 合并相同 (productId, skuId) 的数量，防止重复项绕过库存与限购校验
      const mergedMap = new Map()
      for (const it of directItems) {
        const pid = Number(it.productId)
        const qty = Number(it.quantity)
        const sid = Number(it.skuId) || 0
        if (!pid || !Number.isInteger(pid) || pid < 1 || !Number.isInteger(qty) || qty < 1 || sid < 0 || !Number.isInteger(sid)) {
          return abort('商品参数错误')
        }
        const key = `${pid}:${sid}`
        const prev = mergedMap.get(key)
        if (prev) prev.quantity += qty
        else mergedMap.set(key, { productId: pid, skuId: sid, quantity: qty })
      }
      const mergedItems = [...mergedMap.values()]
      if (seckillId && (mergedItems.length !== 1 || mergedItems[0].skuId !== 0)) {
        return abort('秒杀商品仅支持单品直购')
      }

      for (const it of mergedItems) {
        const qty = it.quantity
        const sid = it.skuId
        const [rows] = await conn.query('SELECT id, name, image, price, stock, freight, category_id, is_on_sale FROM product WHERE id = ? FOR UPDATE', [it.productId])
        if (!rows.length) return abort('商品不存在')
        if (!rows[0].is_on_sale) return abort(`「${rows[0].name}」已下架`)
        const line = { ...rows[0], quantity: qty, skuId: 0, skuSpecs: '', isSeckill: false, seckillId: null }
        // 秒杀活动：仅商品级（sid=0）直购支持，校验时间/库存/限购，按活动价
        if (seckillId && sid === 0) {
          const [sks] = await conn.query('SELECT * FROM seckill WHERE id = ? AND status = 1 FOR UPDATE', [seckillId])
          const sk = sks[0]
          if (!sk) return abort('秒杀活动不存在或已结束')
          if (Number(sk.product_id) !== Number(it.productId)) return abort('秒杀活动与商品不匹配')
          const now = Date.now()
          if (now < new Date(sk.start_time).getTime()) return abort('秒杀活动尚未开始')
          if (now > new Date(sk.end_time).getTime()) return abort('秒杀活动已结束')
          if (Number(sk.stock) - Number(sk.sold) < qty) return abort('秒杀库存不足')
          if (Number(sk.limit_per_user) > 0) {
            const [[bought]] = await conn.query(
              `SELECT COALESCE(SUM(oi.quantity),0) q FROM orders o JOIN order_item oi ON oi.order_id = o.id
               WHERE o.user_id = ? AND o.seckill_id = ? AND o.status <> 'cancelled'`,
              [req.user.id, seckillId]
            )
            if (Number(bought.q) + qty > Number(sk.limit_per_user)) return abort(`每人限购 ${sk.limit_per_user} 件`)
          }
          line.price = sk.seckill_price
          line.isSeckill = true
          line.seckillId = sk.id
        } else if (sid > 0) {
          const [skus] = await conn.query('SELECT id, product_id, specs, price, stock, image, status FROM product_sku WHERE id = ? FOR UPDATE', [sid])
          if (!skus.length || skus[0].product_id !== Number(it.productId) || !skus[0].status) return abort('规格不存在')
          if (skus[0].stock < qty) return abort(`「${rows[0].name}」该规格库存不足`)
          Object.assign(line, {
            price: skus[0].price, stock: skus[0].stock,
            image: skus[0].image || rows[0].image,
            skuId: skus[0].id, skuSpecs: skus[0].specs
          })
        } else if (rows[0].stock < qty) {
          return abort(`「${rows[0].name}」库存不足`)
        }
        lines.push(line)
      }
    } else if (fromCart) {
      const [rows] = await conn.query(
        `SELECT p.id, p.name, p.freight, p.category_id, ci.quantity, ci.id AS cartId, ci.sku_id AS skuId,
           s.id AS skuExistId, s.status AS skuStatus,
           COALESCE(NULLIF(s.image, ''), p.image) AS image,
           COALESCE(s.price, p.price) AS price,
           COALESCE(s.stock, p.stock) AS stock,
           s.specs AS skuSpecs
         FROM cart_item ci JOIN product p ON p.id = ci.product_id
         LEFT JOIN product_sku s ON s.id = ci.sku_id
         WHERE ci.user_id = ? AND ci.checked = 1 AND p.is_on_sale = 1 FOR UPDATE`,
        [req.user.id]
      )
      if (!rows.length) return abort('请先勾选要结算的商品')
      for (const r of rows) {
        if (Number(r.skuId) > 0 && (!r.skuExistId || Number(r.skuStatus) !== 1)) {
          return abort(`「${r.name}」所选规格已失效，请重新选择`)
        }
        if (Number(r.quantity) < 1) return abort(`「${r.name}」数量无效`)
        if (Number(r.stock) < Number(r.quantity)) return abort(`「${r.name}」库存不足`)
        r.skuId = Number(r.skuId) || 0
        r.skuSpecs = r.skuSpecs || ''
      }
      lines = rows
    } else {
      return abort('没有可结算的商品')
    }

    const goods = lines.reduce((s, l) => s + Number(l.price) * l.quantity, 0)
    const freight = lines.reduce((s, l) => Math.max(s, Number(l.freight)), 0)

    // 优惠券校验：归属/状态/有效期/门槛，按券类型计算优惠（品类券按品类商品小计）
    let discount = 0
    let userCouponId = null
    if (couponId) {
      const [ucs] = await conn.query(
        `SELECT uc.id, uc.status, uc.expire_at, c.amount, c.min_amount, c.type, c.discount, c.category_id
         FROM user_coupon uc JOIN coupon c ON c.id = uc.coupon_id
         WHERE uc.id = ? AND uc.user_id = ? FOR UPDATE`,
        [couponId, req.user.id]
      )
      const uc = ucs[0]
      if (!uc || uc.status !== 'unused') return abort('优惠券不可用')
      if (parseDbTime(uc.expire_at).getTime() < Date.now()) return abort('优惠券已过期')
      // 计算基数：品类券按品类商品小计，其余按整单商品金额
      let base = goods
      if (uc.type === 'category' && uc.category_id) {
        const descendants = new Set(await getDescendantIds(uc.category_id))
        const catGoods = lines
          .filter(l => descendants.has(Number(l.category_id)))
          .reduce((s, l) => s + Number(l.price) * l.quantity, 0)
        if (catGoods < Number(uc.min_amount)) return abort('品类商品金额未达到优惠券使用门槛')
        base = catGoods
      } else if (goods < Number(uc.min_amount)) {
        return abort('商品金额未达到优惠券使用门槛')
      }
      if (uc.type === 'discount' && uc.discount) {
        discount = base * (1 - Number(uc.discount))
      } else {
        discount = Number(uc.amount)
      }
      discount = Math.min(discount, base, goods + freight) // 不超过基数与应付总额
      userCouponId = uc.id
    }
    const orderNo = genOrderNo()
    const payableBase = goods + freight - discount // 优惠券抵扣后应付

    // 钱包抵扣：积分（100 积分抵 1 元）+ 余额，均不超过应付金额
    await conn.query('INSERT IGNORE INTO wallet (user_id) VALUES (?)', [req.user.id])
    const [[wallet]] = await conn.query('SELECT balance, points FROM wallet WHERE user_id = ? FOR UPDATE', [req.user.id])
    let pointsDeduction = 0
    let actualPointsUsed = 0
    const wantPoints = Math.max(0, Math.floor(Number(pointsToUse) || 0))
    if (wantPoints > 0) {
      const maxByPoints = Math.floor(Number(wallet.points) / POINTS.PER_YUAN)
      const maxByAmount = Math.max(0, Math.floor(payableBase))
      pointsDeduction = Math.min(maxByPoints, maxByAmount, Math.floor(wantPoints / POINTS.PER_YUAN))
      actualPointsUsed = pointsDeduction * POINTS.PER_YUAN
    }
    const afterPoints = payableBase - pointsDeduction
    let balanceDeduction = 0
    if (useBalance && afterPoints > 0) {
      balanceDeduction = Math.min(Number(wallet.balance), afterPoints)
    }
    const total = Math.max(afterPoints - balanceDeduction, 0).toFixed(2)

    const orderSeckillId = lines.find(l => l.isSeckill)?.seckillId || null
    const [result] = await conn.query(
      'INSERT INTO orders (order_no, user_id, total_amount, status, receiver, address, remark, coupon_id, seckill_id, discount_amount, balance_used, points_used) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [orderNo, req.user.id, total, 'pending_payment', receiver, address, remark, userCouponId, orderSeckillId, discount, balanceDeduction.toFixed(2), actualPointsUsed]
    )
    const orderId = result.insertId
    if (userCouponId) {
      await conn.query('UPDATE user_coupon SET status = ?, used_at = NOW(), order_id = ? WHERE id = ?', ['used', orderId, userCouponId])
    }
    if (actualPointsUsed > 0) {
      await changePoints(conn, req.user.id, -actualPointsUsed, 'deduct', `下单抵扣 ${pointsDeduction} 元`, orderId)
    }
    if (balanceDeduction > 0) {
      await changeBalance(conn, req.user.id, -balanceDeduction, 'consume', `下单支付 ¥${balanceDeduction.toFixed(2)}`, orderId)
    }
    // 发票：结算页勾选开票则写入待开票记录（与订单同事务）
    const inv = req.body && req.body.invoice
    if (inv && inv.needInvoice) {
      const invTitle = String(inv.title || '').trim().slice(0, 100)
      if (!invTitle) { await conn.rollback(); return fail(res, '请填写发票抬头', 400) }
      const invType = String(inv.type || 'electronic').slice(0, 20)
      const invTaxNo = String(inv.taxNo || '').trim().slice(0, 30)
      await conn.query(
        'INSERT INTO invoice (order_id, user_id, type, title, tax_no, status, amount) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [orderId, req.user.id, invType, invTitle, invTaxNo, 'pending', (Number(total) + balanceDeduction).toFixed(2)]
      )
    }
    for (const l of lines) {
      await conn.query(
        'INSERT INTO order_item (order_id, product_id, sku_id, sku_specs, product_name, image, price, quantity) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [orderId, l.id, l.skuId || 0, l.skuSpecs || '', l.name, l.image, l.price, l.quantity]
      )
      if (l.isSeckill) {
        // 秒杀库存独立扣减，条件更新防超卖；只增销量不扣商品总库存
        const [upd] = await conn.query('UPDATE seckill SET sold = sold + ? WHERE id = ? AND (stock - sold) >= ?', [l.quantity, l.seckillId, l.quantity])
        if (upd.affectedRows === 0) { await conn.rollback(); return fail(res, '秒杀库存不足，请重试', 409) }
        await conn.query('UPDATE product SET sales = sales + ? WHERE id = ?', [l.quantity, l.id])
      } else {
        if (l.skuId > 0) await conn.query('UPDATE product_sku SET stock = stock - ? WHERE id = ?', [l.quantity, l.skuId])
        await conn.query('UPDATE product SET stock = stock - ?, sales = sales + ? WHERE id = ?', [l.quantity, l.quantity, l.id])
      }
    }
    if (!directItems?.length) {
      const cartIds = lines.map(l => l.cartId).filter(Boolean)
      if (cartIds.length) {
        await conn.query('DELETE FROM cart_item WHERE user_id = ? AND id IN (?)', [req.user.id, cartIds])
      }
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

// 我的订单列表：状态筛选 + 关键词（订单号/商品名）+ 分页
router.get('/', async (req, res, next) => {
  try {
    const { status, keyword, page = 1, pageSize = 10 } = req.query
    const where = ['user_id = ?']
    const params = [req.user.id]
    if (status) { where.push('status = ?'); params.push(status) }
    if (keyword) {
      where.push('(order_no LIKE ? OR EXISTS (SELECT 1 FROM order_item oi WHERE oi.order_id = orders.id AND oi.product_name LIKE ?))')
      params.push(`%${keyword}%`, `%${keyword}%`)
    }
    const p = Math.max(1, Number(page) || 1)
    const size = Math.min(50, Math.max(1, Number(pageSize) || 10))
    const cond = where.join(' AND ')
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM orders WHERE ${cond}`, params)
    const [orders] = await pool.query(
      `SELECT * FROM orders WHERE ${cond} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, size, (p - 1) * size]
    )
    if (orders.length) {
      const [items] = await pool.query('SELECT * FROM order_item WHERE order_id IN (?)', [orders.map(o => o.id)])
      orders.forEach(o => { o.items = items.filter(i => i.order_id === o.id) })
    }
    ok(res, { list: orders, total, page: p, pageSize: size })
  } catch (e) { next(e) }
})

// 我的售后列表（分页），关联订单商品信息（须注册在 /:id 之前，避免被当成 id）
router.get('/after-sales', async (req, res, next) => {
  try {
    const { status, page = 1, pageSize = 10 } = req.query
    const where = ['user_id = ?']
    const params = [req.user.id]
    if (status) { where.push('status = ?'); params.push(status) }
    const cond = where.join(' AND ')
    const p = Math.max(1, Number(page) || 1)
    const size = Math.min(50, Math.max(1, Number(pageSize) || 10))
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM after_sale WHERE ${cond}`, params)
    const [list] = await pool.query(
      `SELECT * FROM after_sale WHERE ${cond} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, size, (p - 1) * size]
    )
    if (list.length) {
      const oids = [...new Set(list.map(a => a.order_id))]
      const [ords] = await pool.query('SELECT id, order_no, total_amount, status AS order_status FROM orders WHERE id IN (?)', [oids])
      const omap = new Map(ords.map(o => [o.id, o]))
      const [items] = await pool.query('SELECT order_id, product_name, image, price, quantity FROM order_item WHERE order_id IN (?)', [oids])
      list.forEach(a => {
        a.order = omap.get(a.order_id) || null
        a.items = items.filter(i => i.order_id === a.order_id)
      })
    }
    ok(res, { list, total, page: p, pageSize: size })
  } catch (e) { next(e) }
})

// 售后详情（含订单与商品）
router.get('/after-sales/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM after_sale WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    if (!rows.length) return fail(res, '售后单不存在', 404)
    const a = rows[0]
    const [ords] = await pool.query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [a.order_id, req.user.id])
    const [items] = await pool.query('SELECT * FROM order_item WHERE order_id = ?', [a.order_id])
    ok(res, { ...a, order: ords[0] || null, items })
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
    const [invoice] = await pool.query('SELECT * FROM invoice WHERE order_id = ? ORDER BY id DESC LIMIT 1', [req.params.id])
    ok(res, { ...orders[0], items, afterSale: afterSale[0] || null, reviews, invoice: invoice[0] || null })
  } catch (e) { next(e) }
})

// 申请开票：订单未开票时可在订单详情补开发票
router.post('/:id/invoice', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const [orders] = await pool.query('SELECT id, user_id, total_amount, balance_used, status FROM orders WHERE id = ? AND user_id = ?', [id, req.user.id])
    if (!orders.length) return fail(res, '订单不存在', 404)
    if (['pending_payment', 'cancelled'].includes(orders[0].status)) return fail(res, '当前订单状态不可申请开票', 400)
    const [exist] = await pool.query('SELECT id FROM invoice WHERE order_id = ? LIMIT 1', [id])
    if (exist.length) return fail(res, '该订单已申请开票', 400)
    const title = String(req.body?.title || '').trim().slice(0, 100)
    if (!title) return fail(res, '请填写发票抬头', 400)
    const taxNo = String(req.body?.taxNo || '').trim().slice(0, 30)
    const type = String(req.body?.type || 'electronic').slice(0, 20)
    const invoiceAmount = (Number(orders[0].total_amount) + Number(orders[0].balance_used)).toFixed(2)
    const [r] = await pool.query(
      'INSERT INTO invoice (order_id, user_id, type, title, tax_no, status, amount) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, req.user.id, type, title, taxNo, 'pending', invoiceAmount]
    )
    ok(res, { id: r.insertId, status: 'pending' })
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

// 模拟支付：超过 30 分钟未支付自动关单并回滚库存
const PAY_TIMEOUT_MS = 30 * 60 * 1000
const CARRIERS = ['顺丰速运', '中通快递', '圆通速递', '韵达快递', '京东物流', '德邦快递']
const genTracking = orderId => {
  const carrier = CARRIERS[orderId % CARRIERS.length]
  const trackingNo = `${carrier.slice(0, 2)}${String(1000000 + orderId).slice(-7)}`
  return { carrier, trackingNo }
}
const PAY_METHODS = ['weixin', 'alipay', 'balance', 'cod']
router.post('/:id/pay', async (req, res, next) => {
  const conn = await pool.getConnection()
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    await conn.beginTransaction()
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? AND user_id = ? FOR UPDATE', [req.params.id, req.user.id])
    if (!orders.length) return abort('订单不存在', 404)
    const o = orders[0]
    if (o.status !== 'pending_payment') return abort('当前订单状态不允许该操作')
    if (Date.now() - parseDbTime(o.created_at).getTime() > PAY_TIMEOUT_MS) {
      const [items] = await conn.query('SELECT * FROM order_item WHERE order_id = ?', [req.params.id])
      const isSeckillOrder = !!o.seckill_id
      for (const it of items) {
        if (isSeckillOrder) {
          await conn.query('UPDATE seckill SET sold = GREATEST(sold - ?, 0) WHERE id = ?', [it.quantity, o.seckill_id])
          await conn.query('UPDATE product SET sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.product_id])
        } else {
          if (it.sku_id > 0) {
            await conn.query('UPDATE product_sku SET stock = stock + ? WHERE id = ?', [it.quantity, it.sku_id])
          }
          await conn.query('UPDATE product SET stock = stock + ?, sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.quantity, it.product_id])
        }
      }
      if (o.coupon_id) {
        await conn.query(
          `UPDATE user_coupon SET status = IF(expire_at >= NOW(), 'unused', 'expired'), used_at = NULL, order_id = NULL WHERE id = ? AND status = 'used'`,
          [o.coupon_id]
        )
      }
      await conn.query('DELETE FROM invoice WHERE order_id = ? AND status = ?', [req.params.id, 'pending'])
      if (Number(o.points_used) > 0) {
        await changePoints(conn, req.user.id, Number(o.points_used), 'refund', '订单超时关闭退回积分', Number(req.params.id))
      }
      if (Number(o.balance_used) > 0) {
        await changeBalance(conn, req.user.id, Number(o.balance_used), 'refund', '订单超时关闭退回余额', Number(req.params.id))
      }
      await conn.query('UPDATE orders SET status = ? WHERE id = ?', ['cancelled', req.params.id])
      await conn.commit()
      return fail(res, '订单已超时关闭，库存已退回，请重新下单')
    }
    const [[g]] = await conn.query('SELECT COALESCE(SUM(price * quantity), 0) AS goods FROM order_item WHERE order_id = ?', [req.params.id])
    const earned = Math.max(1, Math.floor(Number(g.goods)))
    const method = PAY_METHODS.includes(req.body?.method) ? req.body.method : 'weixin'
    let paidFromBalance = 0
    if (method === 'balance' && Number(o.total_amount) > 0) {
      paidFromBalance = Number(o.total_amount)
      try {
        await changeBalance(conn, req.user.id, -paidFromBalance, 'consume', `余额支付订单 ${o.order_no}`, Number(req.params.id))
      } catch (err) {
        if (err.message === '余额不足') return abort('余额不足，请充值或选择其他支付方式')
        throw err
      }
    }
    const { carrier, trackingNo } = genTracking(Number(req.params.id))
    const nextBalanceUsed = Number(o.balance_used) + paidFromBalance
    const nextTotalAmount = paidFromBalance > 0 ? 0 : o.total_amount
    if (Number(o.points_earned) === 0) {
      await changePoints(conn, req.user.id, earned, 'order', `下单奖励 +${earned} 积分`, Number(req.params.id))
      await conn.query(
        'UPDATE orders SET status = ?, paid_at = NOW(), points_earned = ?, pay_method = ?, tracking_no = ?, carrier = ?, balance_used = ?, total_amount = ? WHERE id = ?',
        ['pending_receipt', earned, method, trackingNo, carrier, nextBalanceUsed.toFixed(2), nextTotalAmount, req.params.id]
      )
    } else {
      await conn.query(
        'UPDATE orders SET status = ?, paid_at = NOW(), pay_method = ?, tracking_no = ?, carrier = ?, balance_used = ?, total_amount = ? WHERE id = ?',
        ['pending_receipt', method, trackingNo, carrier, nextBalanceUsed.toFixed(2), nextTotalAmount, req.params.id]
      )
    }
    await conn.commit()
    ok(res, { id: Number(req.params.id), status: 'pending_receipt', pointsEarned: earned, payMethod: method })
  } catch (e) {
    await conn.rollback().catch(() => {})
    next(e)
  } finally {
    conn.release()
  }
})

// 确认收货
router.post('/:id/receive', (req, res, next) =>
  transition(req, res, next, ['pending_receipt'], 'pending_review', { received_at: new Date() }))

// 取消订单（待付款）：事务回滚库存与销量
router.post('/:id/cancel', async (req, res, next) => {
  const conn = await pool.getConnection()
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    await conn.beginTransaction()
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? AND user_id = ? FOR UPDATE', [req.params.id, req.user.id])
    if (!orders.length) return abort('订单不存在', 404)
    if (orders[0].status !== 'pending_payment') return abort('仅待付款订单可取消')
    const [items] = await conn.query('SELECT * FROM order_item WHERE order_id = ?', [req.params.id])
    const isSeckillOrder = !!orders[0].seckill_id
    for (const it of items) {
      if (isSeckillOrder) {
        await conn.query('UPDATE seckill SET sold = GREATEST(sold - ?, 0) WHERE id = ?', [it.quantity, orders[0].seckill_id])
        await conn.query('UPDATE product SET sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.product_id])
      } else {
        if (it.sku_id > 0) {
          await conn.query('UPDATE product_sku SET stock = stock + ? WHERE id = ?', [it.quantity, it.sku_id])
        }
        await conn.query('UPDATE product SET stock = stock + ?, sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.quantity, it.product_id])
      }
    }
    if (orders[0].coupon_id) {
      await conn.query(
        `UPDATE user_coupon SET status = IF(expire_at >= NOW(), 'unused', 'expired'), used_at = NULL, order_id = NULL WHERE id = ? AND status = 'used'`,
        [orders[0].coupon_id]
      )
    }
    await conn.query('DELETE FROM invoice WHERE order_id = ? AND status = ?', [req.params.id, 'pending'])
    if (Number(orders[0].points_used) > 0) {
      await changePoints(conn, req.user.id, Number(orders[0].points_used), 'refund', '订单取消退回积分', Number(req.params.id))
    }
    if (Number(orders[0].balance_used) > 0) {
      await changeBalance(conn, req.user.id, Number(orders[0].balance_used), 'refund', '订单取消退回余额', Number(req.params.id))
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
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    const { rating = 5, content = '', images = '' } = req.body || {}
    const score = Number(rating)
    if (!Number.isInteger(score) || score < 1 || score > 5) return fail(res, '评分需为 1-5 星')
    await conn.beginTransaction()
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? AND user_id = ? FOR UPDATE', [req.params.id, req.user.id])
    if (!orders.length) return abort('订单不存在', 404)
    if (orders[0].status !== 'pending_review') return abort('仅待评价订单可评价')
    const [items] = await conn.query('SELECT * FROM order_item WHERE order_id = ?', [req.params.id])
    const reviewStatus = containsSensitive(content) ? 0 : 1
    const cleanContent = String(content).slice(0, 500)
    const cleanImages = Array.isArray(images)
      ? JSON.stringify(images.filter(Boolean).slice(0, 9)).slice(0, 1000)
      : String(images || '').slice(0, 1000)
    for (const it of items) {
      await conn.query(
        'INSERT INTO review (order_id, product_id, user_id, rating, content, images, status, reply) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [req.params.id, it.product_id, req.user.id, score, cleanContent, cleanImages, reviewStatus, '']
      )
    }
    await changePoints(conn, req.user.id, POINTS.REVIEW, 'review', `评价奖励 +${POINTS.REVIEW} 积分`, Number(req.params.id))
    await conn.query('UPDATE orders SET status = ? WHERE id = ?', ['completed', req.params.id])
    await conn.commit()
    ok(res, { id: Number(req.params.id), status: 'completed', pointsEarned: POINTS.REVIEW, reviewStatus })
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
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    const { reason, type = 'refund', images = '', refundAmount } = req.body || {}
    const reasonStr = String(reason || '').trim()
    if (!reasonStr) return fail(res, '请填写售后原因')
    if (!['refund', 'return_refund'].includes(type)) return fail(res, '售后类型错误')
    await conn.beginTransaction()
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? AND user_id = ? FOR UPDATE', [req.params.id, req.user.id])
    if (!orders.length) return abort('订单不存在', 404)
    if (!['pending_receipt', 'pending_review', 'completed'].includes(orders[0].status)) {
      return abort('当前订单状态不允许申请售后')
    }
    const [existing] = await conn.query(
      'SELECT id FROM after_sale WHERE order_id = ? AND status IN (?, ?, ?)', [req.params.id, 'processing', 'approved', 'completed']
    )
    if (existing.length) return abort('已有处理中或已完成的售后申请')
    const maxRefund = Number((Number(orders[0].total_amount) + Number(orders[0].balance_used)).toFixed(2))
    let amount = Number(refundAmount)
    if (!Number.isFinite(amount) || amount <= 0) amount = maxRefund
    amount = Math.min(amount, maxRefund)
    let imgStr = ''
    if (Array.isArray(images)) {
      const arr = images.filter(x => typeof x === 'string' && x).slice(0, 6)
      while (arr.length && JSON.stringify(arr).length > 500) arr.pop()
      imgStr = JSON.stringify(arr)
    } else {
      imgStr = String(images || '').slice(0, 500)
    }
    await conn.query(
      'INSERT INTO after_sale (order_id, user_id, type, reason, images, refund_amount, prev_status, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [req.params.id, req.user.id, type, reasonStr.slice(0, 255), imgStr, amount.toFixed(2), orders[0].status, 'processing']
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
