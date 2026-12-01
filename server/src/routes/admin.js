import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
router.use(authRequired('admin'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

/* ---------- 分类管理 ---------- */

router.get('/categories', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM category ORDER BY sort, id')
    ok(res, rows)
  } catch (e) { next(e) }
})

// 新增分类：parentId 为空即一级；编号规则同种子（1/101/201…）
router.post('/categories', async (req, res, next) => {
  try {
    const { name, parentId = null, image = '' } = req.body || {}
    if (!name) return fail(res, '分类名称不能为空')
    let level = 1
    let code
    if (parentId) {
      const [parents] = await pool.query('SELECT * FROM category WHERE id = ?', [parentId])
      if (!parents.length) return fail(res, '上级分类不存在')
      if (parents[0].level !== 1) return fail(res, '仅支持二级分类')
      level = 2
      const [siblings] = await pool.query('SELECT code FROM category WHERE parent_id = ?', [parentId])
      const nextSeq = siblings.reduce((m, s) => Math.max(m, s.code % 100), 0) + 1
      code = parents[0].code * 100 + nextSeq
    } else {
      const [[{ maxCode }]] = await pool.query('SELECT COALESCE(MAX(code), 0) AS maxCode FROM category WHERE level = 1')
      code = maxCode + 1
    }
    const [result] = await pool.query(
      'INSERT INTO category (name, level, parent_id, code, image) VALUES (?, ?, ?, ?, ?)',
      [name, level, parentId || null, code, image]
    )
    ok(res, { id: result.insertId, code })
  } catch (e) { next(e) }
})

router.put('/categories/:id', async (req, res, next) => {
  try {
    const { name, image, sort } = req.body || {}
    const [rows] = await pool.query('SELECT * FROM category WHERE id = ?', [req.params.id])
    if (!rows.length) return fail(res, '分类不存在', 404)
    if (!name) return fail(res, '分类名称不能为空')
    await pool.query('UPDATE category SET name = ?, image = ?, sort = ? WHERE id = ?',
      [name, image ?? rows[0].image, sort ?? rows[0].sort, req.params.id])
    ok(res, null)
  } catch (e) { next(e) }
})

router.delete('/categories/:id', async (req, res, next) => {
  try {
    const [children] = await pool.query('SELECT id FROM category WHERE parent_id = ?', [req.params.id])
    if (children.length) return fail(res, '请先删除子分类')
    const [products] = await pool.query('SELECT id FROM product WHERE category_id = ?', [req.params.id])
    if (products.length) return fail(res, '该分类下存在商品，无法删除')
    await pool.query('DELETE FROM category WHERE id = ?', [req.params.id])
    ok(res, null)
  } catch (e) { next(e) }
})

/* ---------- 商品管理 ---------- */

router.get('/products', async (req, res, next) => {
  try {
    const { keyword, categoryId } = req.query
    const where = []
    const params = []
    if (keyword) { where.push('p.name LIKE ?'); params.push(`%${keyword}%`) }
    if (categoryId) { where.push('p.category_id = ?'); params.push(categoryId) }
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name FROM product p
       LEFT JOIN category c ON c.id = p.category_id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.id DESC`,
      params
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

router.post('/products', async (req, res, next) => {
  try {
    const b = req.body || {}
    if (!b.name || !b.categoryId || b.price === undefined) return fail(res, '名称/分类/价格不能为空')
    const [cats] = await pool.query('SELECT id FROM category WHERE id = ?', [b.categoryId])
    if (!cats.length) return fail(res, '分类不存在')
    const [result] = await pool.query(
      `INSERT INTO product (name, price, original_price, category_id, stock, freight, brand, specs, description, image, is_new, is_hot)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.name, b.price, b.originalPrice || null, b.categoryId, b.stock || 0, b.freight || 0,
        b.brand || '', b.specs || '', b.description || '', b.image || '', b.isNew ? 1 : 0, b.isHot ? 1 : 0]
    )
    const album = Array.isArray(b.album) ? b.album : []
    for (let i = 0; i < album.length; i++) {
      await pool.query('INSERT INTO product_image (product_id, url, sort) VALUES (?, ?, ?)', [result.insertId, album[i], i])
    }
    ok(res, { id: result.insertId })
  } catch (e) { next(e) }
})

router.put('/products/:id', async (req, res, next) => {
  try {
    const b = req.body || {}
    const [rows] = await pool.query('SELECT * FROM product WHERE id = ?', [req.params.id])
    if (!rows.length) return fail(res, '商品不存在', 404)
    if (!b.name || !b.categoryId || b.price === undefined) return fail(res, '名称/分类/价格不能为空')
    await pool.query(
      `UPDATE product SET name=?, price=?, original_price=?, category_id=?, stock=?, freight=?, brand=?, specs=?, description=?, image=?, is_new=?, is_hot=? WHERE id=?`,
      [b.name, b.price, b.originalPrice || null, b.categoryId, b.stock ?? rows[0].stock, b.freight ?? rows[0].freight,
        b.brand ?? rows[0].brand, b.specs ?? rows[0].specs, b.description ?? rows[0].description,
        b.image ?? rows[0].image, b.isNew ? 1 : 0, b.isHot ? 1 : 0, req.params.id]
    )
    if (Array.isArray(b.album)) {
      await pool.query('DELETE FROM product_image WHERE product_id = ?', [req.params.id])
      for (let i = 0; i < b.album.length; i++) {
        await pool.query('INSERT INTO product_image (product_id, url, sort) VALUES (?, ?, ?)', [req.params.id, b.album[i], i])
      }
    }
    ok(res, null)
  } catch (e) { next(e) }
})

router.delete('/products/:id', async (req, res, next) => {
  try {
    await pool.query('DELETE FROM product_image WHERE product_id = ?', [req.params.id])
    await pool.query('DELETE FROM cart_item WHERE product_id = ?', [req.params.id])
    await pool.query('DELETE FROM product WHERE id = ?', [req.params.id])
    ok(res, null)
  } catch (e) { next(e) }
})

/* ---------- 订单管理 ---------- */

router.get('/orders', async (req, res, next) => {
  try {
    const { status, keyword } = req.query
    const where = []
    const params = []
    if (status) { where.push('o.status = ?'); params.push(status) }
    if (keyword) { where.push('(o.order_no LIKE ? OR o.receiver LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`) }
    const [orders] = await pool.query(
      `SELECT o.*, u.nickname AS userNickname FROM orders o
       LEFT JOIN user u ON u.id = o.user_id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY o.id DESC`,
      params
    )
    if (orders.length) {
      const [items] = await pool.query('SELECT * FROM order_item WHERE order_id IN (?)', [orders.map(o => o.id)])
      orders.forEach(o => { o.items = items.filter(i => i.order_id === o.id) })
    }
    ok(res, orders)
  } catch (e) { next(e) }
})

router.get('/orders/:id', async (req, res, next) => {
  try {
    const [orders] = await pool.query(
      'SELECT o.*, u.nickname AS userNickname FROM orders o LEFT JOIN user u ON u.id = o.user_id WHERE o.id = ?',
      [req.params.id]
    )
    if (!orders.length) return fail(res, '订单不存在', 404)
    const [items] = await pool.query('SELECT * FROM order_item WHERE order_id = ?', [req.params.id])
    const [afterSale] = await pool.query('SELECT * FROM after_sale WHERE order_id = ? ORDER BY id DESC LIMIT 1', [req.params.id])
    ok(res, { ...orders[0], items, afterSale: afterSale[0] || null })
  } catch (e) { next(e) }
})

// 售后退款：after_sale processing→done，订单 after_sale→completed，事务回滚库存
router.post('/orders/:id/refund', async (req, res, next) => {
  const conn = await pool.getConnection()
  try {
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [req.params.id])
    if (!orders.length) return fail(res, '订单不存在', 404)
    if (orders[0].status !== 'after_sale') return fail(res, '仅售后中订单可退款')
    const [sales] = await conn.query('SELECT * FROM after_sale WHERE order_id = ? AND status = ? FOR UPDATE', [req.params.id, 'processing'])
    if (!sales.length) return fail(res, '无待处理的售后申请')
    const [items] = await conn.query('SELECT * FROM order_item WHERE order_id = ?', [req.params.id])
    await conn.beginTransaction()
    for (const it of items) {
      await conn.query('UPDATE product SET stock = stock + ?, sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.quantity, it.product_id])
    }
    await conn.query('UPDATE after_sale SET status = ?, handled_at = NOW() WHERE id = ?', ['done', sales[0].id])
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

/* ---------- 个人中心 ---------- */

router.put('/profile', async (req, res, next) => {
  try {
    const { username, nickname, avatar } = req.body || {}
    const [rows] = await pool.query('SELECT * FROM admin_user WHERE id = ?', [req.user.id])
    const admin = rows[0]
    if (username && username !== admin.username) {
      const [dup] = await pool.query('SELECT id FROM admin_user WHERE username = ? AND id != ?', [username, req.user.id])
      if (dup.length) return fail(res, '用户名已存在')
    }
    await pool.query('UPDATE admin_user SET username = ?, nickname = ?, avatar = ? WHERE id = ?',
      [username || admin.username, nickname ?? admin.nickname, avatar ?? admin.avatar, req.user.id])
    ok(res, null)
  } catch (e) { next(e) }
})

router.put('/password', async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body || {}
    if (!oldPassword || !newPassword) return fail(res, '请填写原密码和新密码')
    if (newPassword.length < 6) return fail(res, '新密码至少 6 位')
    const [rows] = await pool.query('SELECT * FROM admin_user WHERE id = ?', [req.user.id])
    if (!bcrypt.compareSync(oldPassword, rows[0].password_hash)) return fail(res, '原密码错误')
    await pool.query('UPDATE admin_user SET password_hash = ? WHERE id = ?', [bcrypt.hashSync(newPassword, 10), req.user.id])
    ok(res, null)
  } catch (e) { next(e) }
})

export default router
