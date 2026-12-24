import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { pool } from '../db.js'
import { config } from '../config.js'
import { authRequired, requireRole } from '../middleware/auth.js'
import { parseSpecGroups } from '../utils/sku.js'
import { changePoints, changeBalance } from '../utils/wallet.js'

const router = Router()
router.use(authRequired('admin'))

// ---------- 只读接口权限矩阵：菜单、路由、接口共用一套角色 ----------
const READ_ROLES = {
  dashboard: ['admin', 'operator', 'service', 'readonly'],
  categories: ['admin', 'operator'],
  products: ['admin', 'operator'],
  orders: ['admin', 'operator', 'service', 'readonly'],
  'after-sales': ['admin', 'operator', 'service'],
  users: ['admin', 'operator'],
  coupons: ['admin', 'operator'],
  seckill: ['admin', 'operator'],
  banners: ['admin', 'operator'],
  articles: ['admin', 'operator'],
  topics: ['admin', 'operator'],
  reviews: ['admin', 'operator'],
  invoices: ['admin', 'operator'],
  admins: ['admin'],
  logs: ['admin'],
  chat: ['admin', 'service'],
  'quick-replies': ['admin', 'service']
}
router.use((req, res, next) => {
  if (req.method !== 'GET') return next()
  const key = req.path.split('/').filter(Boolean)[0]
  const roles = READ_ROLES[key]
  if (roles && !roles.includes(req.user.role)) return fail(res, '无权访问该模块', 403)
  next()
})

// ---------- 写操作审计兜底：未显式 logAction 的成功写请求自动落日志 ----------
const auditActionOf = req => {
  const p = req.path
  const m = req.method
  if (p === '/products/batch' && m === 'POST') return 'batch_products'
  if (p === '/products' && m === 'POST') return 'create_product'
  if (p.startsWith('/products/') && m === 'PUT') return 'update_product'
  if (p.startsWith('/products/') && m === 'DELETE') return 'delete_product'
  if (p === '/categories' && m === 'POST') return 'create_category'
  if (p.startsWith('/categories/') && m === 'PUT') return 'update_category'
  if (p.startsWith('/categories/') && m === 'DELETE') return 'delete_category'
  if (p.startsWith('/orders/') && p.endsWith('/refund')) return 'refund_order'
  if (p.startsWith('/orders/') && p.endsWith('/close')) return 'close_order'
  if (p.startsWith('/orders/') && p.endsWith('/tracking')) return 'update_order_tracking'
  if (p.startsWith('/after-sales/') && p.endsWith('/approve')) return 'approve_after_sale'
  if (p.startsWith('/after-sales/') && p.endsWith('/reject')) return 'reject_after_sale'
  if (p === '/coupons' && m === 'POST') return 'create_coupon'
  if (p.startsWith('/coupons/') && p.endsWith('/grant')) return 'grant_coupon'
  if (p.startsWith('/coupons/') && p.endsWith('/status')) return 'update_coupon_status'
  if (p.startsWith('/coupons/') && m === 'PUT') return 'update_coupon'
  if (p.startsWith('/coupons/') && m === 'DELETE') return 'delete_coupon'
  if (p === '/seckill' && m === 'POST') return 'create_seckill'
  if (p.startsWith('/seckill/') && p.endsWith('/status')) return 'update_seckill_status'
  if (p.startsWith('/seckill/') && m === 'PUT') return 'update_seckill'
  if (p.startsWith('/seckill/') && m === 'DELETE') return 'delete_seckill'
  if (p.startsWith('/users/') && p.endsWith('/status')) return 'update_user_status'
  if (p.startsWith('/users/') && p.endsWith('/reset-password')) return 'reset_user_password'
  if (p.startsWith('/reviews/') && p.endsWith('/status')) return 'update_review_status'
  if (p.startsWith('/reviews/') && p.endsWith('/reply')) return 'reply_review'
  if (p.startsWith('/reviews/') && p.endsWith('/essence')) return 'update_review_essence'
  if (p.startsWith('/reviews/') && m === 'DELETE') return 'delete_review'
  if (p.startsWith('/chat/') && p.endsWith('/read')) return 'read_chat'
  if (p.startsWith('/chat/') && m === 'POST') return 'reply_chat'
  if (p === '/quick-replies' && m === 'POST') return 'create_quick_reply'
  if (p.startsWith('/quick-replies/') && m === 'PUT') return 'update_quick_reply'
  if (p.startsWith('/quick-replies/') && m === 'DELETE') return 'delete_quick_reply'
  if (p === '/banners' && m === 'POST') return 'create_banner'
  if (p.startsWith('/banners/') && p.endsWith('/status')) return 'update_banner_status'
  if (p.startsWith('/banners/') && m === 'PUT') return 'update_banner'
  if (p.startsWith('/banners/') && m === 'DELETE') return 'delete_banner'
  if (p === '/articles' && m === 'POST') return 'create_article'
  if (p.startsWith('/articles/') && p.endsWith('/status')) return 'update_article_status'
  if (p.startsWith('/articles/') && m === 'PUT') return 'update_article'
  if (p.startsWith('/articles/') && m === 'DELETE') return 'delete_article'
  if (p === '/topics' && m === 'POST') return 'create_topic'
  if (p.startsWith('/topics/') && p.endsWith('/status')) return 'update_topic_status'
  if (p.startsWith('/topics/') && m === 'PUT') return 'update_topic'
  if (p.startsWith('/topics/') && m === 'DELETE') return 'delete_topic'
  if (p.startsWith('/invoices/') && m === 'PUT') return 'issue_invoice'
  if (p.startsWith('/admins/') && p.endsWith('/role')) return 'update_admin_role'
  if (p === '/profile' && m === 'PUT') return 'update_profile'
  if (p === '/password' && m === 'PUT') return 'change_password'
  return `admin_${m.toLowerCase()}`
}

const SENSITIVE_KEY = /password|pwd|token|secret|authorization/i
const redactAuditValue = (value, depth = 0) => {
  if (depth > 4) return '[max-depth]'
  if (typeof value === 'string') return value.length > 500 ? value.slice(0, 500) + '…' : value
  if (Array.isArray(value)) return value.map(v => redactAuditValue(v, depth + 1))
  if (!value || typeof value !== 'object') return value
  const clean = {}
  for (const [k, v] of Object.entries(value)) {
    clean[k] = SENSITIVE_KEY.test(k) ? '[redacted]' : redactAuditValue(v, depth + 1)
  }
  return clean
}
const auditDetail = body => {
  if (!body || typeof body !== 'object') return null
  return JSON.stringify(redactAuditValue(body)).slice(0, 2000)
}

router.use((req, res, next) => {
  if (req.method === 'GET') return next()
  res.on('finish', () => {
    if (res.statusCode >= 400 || req._audited) return
    const parts = req.path.split('/').filter(Boolean)
    const id = parts[1] && /^\d+$/.test(parts[1]) ? `#${parts[1]}` : ''
    pool.query(
      'INSERT INTO admin_log (admin_id, admin_name, action, target, detail, ip) VALUES (?, ?, ?, ?, ?, ?)',
      [
        req.user.id,
        req.user.username,
        auditActionOf(req).slice(0, 80),
        `${parts[0] || 'admin'}${id}`.slice(0, 100),
        auditDetail(req.body),
        (req.headers['x-forwarded-for'] || req.ip || '').slice(0, 40)
      ]
    ).catch(e => console.warn('[admin-log]', e.message))
  })
  next()
})

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

// 操作日志辅助：admin 关键操作后调用 logAction(req, 'action', 'target', { detail })
const logAction = async (req, action, target = '', detail = null) => {
  req._audited = true
  try {
    await pool.query(
      'INSERT INTO admin_log (admin_id, admin_name, action, target, detail, ip) VALUES (?, ?, ?, ?, ?, ?)',
      [
        req.user.id,
        req.user.username,
        action.slice(0, 80),
        String(target || '').slice(0, 100),
        detail ? JSON.stringify(redactAuditValue(detail)).slice(0, 2000) : null,
        (req.headers['x-forwarded-for'] || req.ip || '').slice(0, 40)
      ]
    )
  } catch (e) { console.warn('[admin-log]', e.message) }
}

// 同步商品 SKU：有 id 更新、无 id 新增，未在列表中的删除；有启用 SKU 时回写商品总库存 / 起步价
const syncSkus = async (productId, skus) => {
  const list = Array.isArray(skus) ? skus : []
  const keepIds = []
  for (const k of list) {
    const rawPrice = Number(k.price)
    const rawStock = Number(k.stock)
    const price = Number.isFinite(rawPrice) ? Math.max(0, rawPrice) : 0
    const stock = Number.isFinite(rawStock) ? Math.max(0, Math.floor(rawStock)) : 0
    const specs = typeof k.specs === 'string' ? k.specs : JSON.stringify(k.specs || [])
    const skuCode = String(k.skuCode || '').trim().slice(0, 64)
    const status = k.status === 0 ? 0 : 1
    if (k.id) {
      keepIds.push(Number(k.id))
      await pool.query(
        'UPDATE product_sku SET sku_code = ?, specs = ?, price = ?, stock = ?, image = ?, status = ? WHERE id = ? AND product_id = ?',
        [skuCode, specs, price, stock, k.image || '', status, k.id, productId]
      )
    } else {
      const [r] = await pool.query(
        'INSERT INTO product_sku (product_id, sku_code, specs, price, stock, image, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [productId, skuCode, specs, price, stock, k.image || '', status]
      )
      keepIds.push(r.insertId)
    }
  }
  if (keepIds.length) {
    await pool.query('DELETE FROM product_sku WHERE product_id = ? AND id NOT IN (?)', [productId, keepIds])
    await pool.query('DELETE FROM cart_item WHERE product_id = ? AND sku_id > 0 AND sku_id NOT IN (?)', [productId, keepIds])
  } else {
    await pool.query('DELETE FROM product_sku WHERE product_id = ?', [productId])
    await pool.query('DELETE FROM cart_item WHERE product_id = ? AND sku_id > 0', [productId])
  }
  if (list.length) {
    const [[agg]] = await pool.query(
      'SELECT COUNT(*) AS activeCount, COALESCE(SUM(stock), 0) AS totalStock, MIN(price) AS minPrice FROM product_sku WHERE product_id = ? AND status = 1',
      [productId]
    )
    if (Number(agg.activeCount) > 0 && agg.minPrice !== null) {
      await pool.query('UPDATE product SET stock = ?, price = ? WHERE id = ?', [agg.totalStock, agg.minPrice, productId])
    } else {
      await pool.query('UPDATE product SET stock = ? WHERE id = ?', [agg.totalStock, productId])
    }
  }
}

/* ---------- 分类管理 ---------- */

router.get('/categories', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM category ORDER BY sort, id')
    ok(res, rows)
  } catch (e) { next(e) }
})

// 新增分类：parentId 为空即一级；编号规则同种子（1/101/201…）
router.post('/categories', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const { name, parentId = null, image = '' } = req.body || {}
    if (!name) return fail(res, '分类名称不能为空')
    // 同级重名校验
    const [dup] = await pool.query('SELECT id FROM category WHERE parent_id <=> ? AND name = ?', [parentId || null, name])
    if (dup.length) return fail(res, '同级分类名称已存在')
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

router.put('/categories/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const { name, image, sort } = req.body || {}
    const [rows] = await pool.query('SELECT * FROM category WHERE id = ?', [req.params.id])
    if (!rows.length) return fail(res, '分类不存在', 404)
    if (!name) return fail(res, '分类名称不能为空')
    // 同级重名校验（排除自身）
    const [dup] = await pool.query(
      'SELECT id FROM category WHERE parent_id <=> ? AND name = ? AND id != ?',
      [rows[0].parent_id, name, req.params.id]
    )
    if (dup.length) return fail(res, '同级分类名称已存在')
    await pool.query('UPDATE category SET name = ?, image = ?, sort = ? WHERE id = ?',
      [name, image ?? rows[0].image, sort ?? rows[0].sort, req.params.id])
    ok(res, null)
  } catch (e) { next(e) }
})

router.delete('/categories/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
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

// 商品列表：分页 + 关键词/分类（含子分类）/上架状态筛选 + 排序
router.get('/products', async (req, res, next) => {
  try {
    const { keyword, categoryId, onSale, sort, page = 1, pageSize = 10 } = req.query
    const where = []
    const params = []
    if (keyword) { where.push('p.name LIKE ?'); params.push(`%${keyword}%`) }
    if (categoryId) {
      where.push('(p.category_id = ? OR p.category_id IN (SELECT id FROM category WHERE parent_id = ?))')
      params.push(categoryId, categoryId)
    }
    if (onSale === '0' || onSale === '1') { where.push('p.is_on_sale = ?'); params.push(Number(onSale)) }
    // 排序白名单，防注入
    const orderMap = {
      price_asc: 'p.price ASC', price_desc: 'p.price DESC',
      stock_asc: 'p.stock ASC', stock_desc: 'p.stock DESC',
      sales_asc: 'p.sales ASC', sales_desc: 'p.sales DESC'
    }
    const orderBy = orderMap[sort] || 'p.id DESC'
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : ''
    const p = Math.max(1, Number(page) || 1)
    const size = Math.min(100, Math.max(1, Number(pageSize) || 10))
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM product p ${whereSql}`, params)
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name FROM product p
       LEFT JOIN category c ON c.id = p.category_id
       ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      [...params, size, (p - 1) * size]
    )
    ok(res, { list: rows, total, page: p, pageSize: size })
  } catch (e) { next(e) }
})

// 商品详情（后台用，含相册；不受上架状态限制，供编辑回显）
router.get('/products/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM product WHERE id = ?', [req.params.id])
    if (!rows.length) return fail(res, '商品不存在', 404)
    const [images] = await pool.query('SELECT url FROM product_image WHERE product_id = ? ORDER BY sort', [req.params.id])
    const [skus] = await pool.query('SELECT id, sku_code AS skuCode, specs, price, stock, image, status FROM product_sku WHERE product_id = ? ORDER BY id', [req.params.id])
    const specGroups = parseSpecGroups(rows[0].specs)
    ok(res, { ...rows[0], album: images.map(i => i.url), skus, specGroups })
  } catch (e) { next(e) }
})

router.post('/products', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const b = req.body || {}
    if (!b.name || !b.categoryId || b.price === undefined) return fail(res, '名称/分类/价格不能为空')
    const [cats] = await pool.query('SELECT id FROM category WHERE id = ?', [b.categoryId])
    if (!cats.length) return fail(res, '分类不存在')
    const [result] = await pool.query(
      `INSERT INTO product (name, price, original_price, category_id, stock, freight, brand, specs, description, video_url, rich_detail, image, is_new, is_hot)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.name, b.price, b.originalPrice || null, b.categoryId, b.stock || 0, b.freight || 0,
        b.brand || '', b.specs || '', b.description || '', b.videoUrl || '', b.richDetail || '',
        b.image || '', b.isNew ? 1 : 0, b.isHot ? 1 : 0]
    )
    const album = Array.isArray(b.album) ? b.album : []
    for (let i = 0; i < album.length; i++) {
      await pool.query('INSERT INTO product_image (product_id, url, sort) VALUES (?, ?, ?)', [result.insertId, album[i], i])
    }
    if (Array.isArray(b.skus)) await syncSkus(result.insertId, b.skus)
    ok(res, { id: result.insertId })
  } catch (e) { next(e) }
})

// 批量操作：onSale 上架 / offSale 下架 / delete 删除
router.post('/products/batch', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const { ids, action } = req.body || {}
    if (!Array.isArray(ids) || !ids.length) return fail(res, '请先选择商品')
    if (!['onSale', 'offSale', 'delete'].includes(action)) return fail(res, '不支持的批量操作')
    if (action === 'delete') {
      // 校验历史订单引用（order_item 不能删）
      const [[{ refCount }]] = await pool.query(
        `SELECT COUNT(DISTINCT product_id) AS refCount FROM order_item WHERE product_id IN (?)`,
        [ids]
      )
      if (refCount > 0) {
        const [refs] = await pool.query(
          `SELECT p.id, p.name FROM order_item oi JOIN product p ON p.id = oi.product_id WHERE oi.product_id IN (?) GROUP BY p.id`,
          [ids]
        )
        const names = refs.map(r => `${r.id}-${r.name}`).join(', ')
        return fail(res, `以下商品存在历史订单，无法删除：${names}`, 400)
      }
      await pool.query('DELETE FROM product_image WHERE product_id IN (?)', [ids])
      await pool.query('DELETE FROM product_sku WHERE product_id IN (?)', [ids])
      await pool.query('DELETE FROM cart_item WHERE product_id IN (?)', [ids])
      await pool.query('DELETE FROM product_qa WHERE product_id IN (?)', [ids])
      await pool.query('DELETE FROM review WHERE product_id IN (?)', [ids])
      await pool.query('DELETE FROM seckill WHERE product_id IN (?)', [ids])
      await pool.query('DELETE FROM product WHERE id IN (?)', [ids])
      await logAction(req, 'batch_delete_products', `${ids.length} products`, { ids })
    } else {
      await pool.query('UPDATE product SET is_on_sale = ? WHERE id IN (?)', [action === 'onSale' ? 1 : 0, ids])
    }
    ok(res, { count: ids.length })
  } catch (e) { next(e) }
})

router.put('/products/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const b = req.body || {}
    const [rows] = await pool.query('SELECT * FROM product WHERE id = ?', [req.params.id])
    if (!rows.length) return fail(res, '商品不存在', 404)
    // 字段存在时才校验（允许只更新 stock/price 等局部字段）
    if (b.name !== undefined && !b.name) return fail(res, '名称不能为空')
    if (b.categoryId !== undefined && !b.categoryId) return fail(res, '分类不能为空')
    if (b.price !== undefined && b.price === null) return fail(res, '价格不能为空')
    const r = rows[0]
    const nextOrigPrice = b.originalPrice === undefined
      ? r.original_price
      : (b.originalPrice === null || b.originalPrice === '' ? null : b.originalPrice)
    await pool.query(
      `UPDATE product SET name=?, price=?, original_price=?, category_id=?, stock=?, freight=?, brand=?, specs=?, description=?, video_url=?, rich_detail=?, image=?, is_new=?, is_hot=?, is_on_sale=? WHERE id=?`,
      [b.name ?? r.name, b.price ?? r.price, nextOrigPrice, b.categoryId ?? r.category_id,
        b.stock ?? r.stock, b.freight ?? r.freight, b.brand ?? r.brand, b.specs ?? r.specs,
        b.description ?? r.description, b.videoUrl ?? r.video_url, b.richDetail ?? r.rich_detail,
        b.image ?? r.image, b.isNew === undefined ? r.is_new : (b.isNew ? 1 : 0),
        b.isHot === undefined ? r.is_hot : (b.isHot ? 1 : 0),
        b.isOnSale === undefined ? r.is_on_sale : (b.isOnSale ? 1 : 0), req.params.id]
    )
    if (Array.isArray(b.album)) {
      await pool.query('DELETE FROM product_image WHERE product_id = ?', [req.params.id])
      for (let i = 0; i < b.album.length; i++) {
        await pool.query('INSERT INTO product_image (product_id, url, sort) VALUES (?, ?, ?)', [req.params.id, b.album[i], i])
      }
    }
    if (Array.isArray(b.skus)) await syncSkus(Number(req.params.id), b.skus)
    ok(res, null)
  } catch (e) { next(e) }
})

router.delete('/products/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    // 校验历史订单引用
    const [[{ cnt }]] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM order_item WHERE product_id = ?`,
      [req.params.id]
    )
    if (cnt > 0) return fail(res, `商品存在历史订单(${cnt}条)，无法删除`, 400)
    await pool.query('DELETE FROM product_image WHERE product_id = ?', [req.params.id])
    await pool.query('DELETE FROM product_sku WHERE product_id = ?', [req.params.id])
    await pool.query('DELETE FROM cart_item WHERE product_id = ?', [req.params.id])
    await pool.query('DELETE FROM product_qa WHERE product_id = ?', [req.params.id])
    await pool.query('DELETE FROM review WHERE product_id = ?', [req.params.id])
    await pool.query('DELETE FROM seckill WHERE product_id = ?', [req.params.id])
    await pool.query('DELETE FROM product WHERE id = ?', [req.params.id])
    await logAction(req, 'delete_product', `product#${req.params.id}`)
    ok(res, null)
  } catch (e) { next(e) }
})

/* ---------- 订单管理 ---------- */

const ORDER_STATUS_LABELS = {
  pending_payment: '待付款',
  pending_receipt: '待收货',
  pending_review: '待评价',
  completed: '已完成',
  after_sale: '售后中',
  cancelled: '已取消'
}

const buildOrderWhere = query => {
  const { status, keyword, month, startDate, endDate } = query
  const where = []
  const params = []
  if (status) { where.push('o.status = ?'); params.push(status) }
  if (keyword) {
    where.push('(o.order_no LIKE ? OR o.receiver LIKE ? OR u.phone LIKE ?)')
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`)
  }
  if (month && /^\d{4}-\d{2}$/.test(month)) { where.push("DATE_FORMAT(o.created_at, '%Y-%m') = ?"); params.push(month) }
  if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) { where.push('o.created_at >= ?'); params.push(`${startDate} 00:00:00`) }
  if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) { where.push('o.created_at < DATE_ADD(?, INTERVAL 1 DAY)'); params.push(endDate) }
  return { whereSql: where.length ? 'WHERE ' + where.join(' AND ') : '', params }
}

// 订单状态统计 + 今日成交；用于页签和首页待办
router.get('/orders/stats', async (req, res, next) => {
  try {
    const { whereSql, params } = buildOrderWhere(req.query)
    const [rows] = await pool.query(
      `SELECT o.status, COUNT(*) AS total, COALESCE(SUM(o.total_amount), 0) AS amount
       FROM orders o LEFT JOIN user u ON u.id = o.user_id
       ${whereSql} GROUP BY o.status`,
      params
    )
    const counts = Object.fromEntries(Object.keys(ORDER_STATUS_LABELS).map(k => [k, 0]))
    let total = 0
    let amount = 0
    for (const r of rows) {
      counts[r.status] = Number(r.total) || 0
      total += Number(r.total) || 0
      amount += Number(r.amount) || 0
    }
    const [[today]] = await pool.query(
      `SELECT COUNT(*) AS total, COALESCE(SUM(o.total_amount), 0) AS amount
       FROM orders o LEFT JOIN user u ON u.id = o.user_id
       ${whereSql ? whereSql + ' AND ' : 'WHERE '} o.paid_at >= CURDATE() AND o.paid_at < DATE_ADD(CURDATE(), INTERVAL 1 DAY)
       AND o.status NOT IN ('cancelled', 'pending_payment')`,
      params
    )
    ok(res, {
      counts,
      total,
      amount,
      todayOrders: Number(today.total) || 0,
      todayAmount: Number(today.amount) || 0
    })
  } catch (e) { next(e) }
})

// 导出当前筛选订单；客户端带 token 下载
router.get('/orders/export', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const { whereSql, params } = buildOrderWhere(req.query)
    const [rows] = await pool.query(
      `SELECT o.order_no, o.created_at, o.paid_at, o.status, o.total_amount, o.pay_method,
              o.receiver, o.address, o.carrier, o.tracking_no, o.remark, u.nickname AS userNickname, u.phone AS userPhone
       FROM orders o LEFT JOIN user u ON u.id = o.user_id
       ${whereSql} ORDER BY o.id DESC LIMIT 5000`,
      params
    )
    const csvCell = v => {
      let s = String(v ?? '')
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
      return `"${s.replace(/"/g, '""')}"`
    }
    const fmtTime = v => v ? new Date(v).toLocaleString('sv-SE', { hour12: false }) : ''
    const payLabel = { weixin: '微信支付', alipay: '支付宝', balance: '余额支付', cod: '货到付款' }
    const head = ['订单号', '下单时间', '支付时间', '状态', '实付金额', '支付方式', '收货人', '收货地址', '承运商', '运单号', '买家备注', '用户昵称', '用户手机']
    const lines = [head.map(csvCell).join(',')]
    for (const r of rows) {
      lines.push([
        r.order_no, fmtTime(r.created_at), fmtTime(r.paid_at), ORDER_STATUS_LABELS[r.status] || r.status, r.total_amount,
        payLabel[r.pay_method] || r.pay_method, r.receiver, r.address, r.carrier, r.tracking_no, r.remark, r.userNickname, r.userPhone
      ].map(csvCell).join(','))
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="orders-${Date.now()}.csv"`)
    res.send('\ufeff' + lines.join('\n'))
  } catch (e) { next(e) }
})

router.get('/orders', async (req, res, next) => {
  try {
    const { status, keyword, month, startDate, endDate, page = 1, pageSize = 10 } = req.query
    const { whereSql, params } = buildOrderWhere({ status, keyword, month, startDate, endDate })
    const p = Math.max(1, Number(page) || 1)
    const size = Math.min(100, Math.max(1, Number(pageSize) || 10))
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM orders o LEFT JOIN user u ON u.id = o.user_id ${whereSql}`,
      params
    )
    const [orders] = await pool.query(
      `SELECT o.*, u.nickname AS userNickname, u.phone AS userPhone FROM orders o
       LEFT JOIN user u ON u.id = o.user_id
       ${whereSql} ORDER BY o.id DESC LIMIT ? OFFSET ?`,
      [...params, size, (p - 1) * size]
    )
    if (orders.length) {
      const [items] = await pool.query('SELECT * FROM order_item WHERE order_id IN (?)', [orders.map(o => o.id)])
      orders.forEach(o => { o.items = items.filter(i => i.order_id === o.id) })
    }
    ok(res, { list: orders, total, page: p, pageSize: size })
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

// 售后退款：after_sale processing→completed，订单 after_sale→completed，事务回滚库存/积分/余额
router.post('/orders/:id/refund', requireRole(['admin', 'operator']), async (req, res, next) => {
  const conn = await pool.getConnection()
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    await conn.beginTransaction()
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [req.params.id])
    if (!orders.length) return abort('订单不存在', 404)
    const ord = orders[0]
    if (ord.status !== 'after_sale') return abort('仅售后中订单可退款')
    const [sales] = await conn.query('SELECT * FROM after_sale WHERE order_id = ? AND status = ? FOR UPDATE', [req.params.id, 'processing'])
    if (!sales.length) return abort('无待处理的售后申请')
    const a = sales[0]
    const [items] = await conn.query('SELECT * FROM order_item WHERE order_id = ?', [req.params.id])
    if (a.type === 'return_refund') {
      const isSeckillOrder = !!ord.seckill_id
      for (const it of items) {
        if (isSeckillOrder) {
          await conn.query('UPDATE seckill SET sold = GREATEST(sold - ?, 0) WHERE id = ?', [it.quantity, ord.seckill_id])
          await conn.query('UPDATE product SET sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.product_id])
        } else {
          if (it.sku_id > 0) {
            await conn.query('UPDATE product_sku SET stock = stock + ? WHERE id = ?', [it.quantity, it.sku_id])
          }
          await conn.query('UPDATE product SET stock = stock + ?, sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.quantity, it.product_id])
        }
      }
    }
    const maxRefund = Number((Number(ord.total_amount) + Number(ord.balance_used)).toFixed(2))
    const amount = Math.min(Math.max(0, Number(a.refund_amount) || maxRefund), maxRefund)
    const balRefund = Math.min(amount, Number(ord.balance_used))
    if (balRefund > 0) {
      await changeBalance(conn, ord.user_id, balRefund, 'refund', `售后退款退回余额 ¥${balRefund.toFixed(2)}`, Number(req.params.id))
      await conn.query('UPDATE orders SET balance_used = GREATEST(balance_used - ?, 0) WHERE id = ?', [balRefund.toFixed(2), req.params.id])
    }
    if (Number(ord.points_used) > 0) {
      await changePoints(conn, ord.user_id, Number(ord.points_used), 'refund', '售后退款退回抵扣积分', Number(req.params.id))
      await conn.query('UPDATE orders SET points_used = 0 WHERE id = ?', [req.params.id])
    }
    if (Number(ord.points_earned) > 0) {
      await changePoints(conn, ord.user_id, -Number(ord.points_earned), 'refund', '售后退款扣回积分', Number(req.params.id), { allowFloor: true })
      await conn.query('UPDATE orders SET points_earned = 0 WHERE id = ?', [req.params.id])
    }
    await conn.query('UPDATE after_sale SET status = ?, handled_at = NOW() WHERE id = ?', ['completed', a.id])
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

// 关闭待付款订单：后台处理异常单，事务回滚库存/积分/余额/优惠券
router.post('/orders/:id/close', requireRole(['admin', 'operator']), async (req, res, next) => {
  const conn = await pool.getConnection()
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    await conn.beginTransaction()
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [req.params.id])
    if (!orders.length) return abort('订单不存在', 404)
    const order = orders[0]
    if (order.status !== 'pending_payment') return abort('仅待付款订单可关闭')
    const [items] = await conn.query('SELECT * FROM order_item WHERE order_id = ?', [req.params.id])
    const isSeckillOrder = !!order.seckill_id
    for (const it of items) {
      if (isSeckillOrder) {
        await conn.query('UPDATE seckill SET sold = GREATEST(sold - ?, 0) WHERE id = ?', [it.quantity, order.seckill_id])
        await conn.query('UPDATE product SET sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.product_id])
      } else {
        if (it.sku_id > 0) {
          await conn.query('UPDATE product_sku SET stock = stock + ? WHERE id = ?', [it.quantity, it.sku_id])
        }
        await conn.query('UPDATE product SET stock = stock + ?, sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.quantity, it.product_id])
      }
    }
    if (order.coupon_id) {
      await conn.query(
        `UPDATE user_coupon SET status = IF(expire_at >= NOW(), 'unused', 'expired'), used_at = NULL, order_id = NULL WHERE id = ? AND status = 'used'`,
        [order.coupon_id]
      )
    }
    await conn.query('DELETE FROM invoice WHERE order_id = ? AND status = ?', [req.params.id, 'pending'])
    if (Number(order.points_used) > 0) {
      await changePoints(conn, order.user_id, Number(order.points_used), 'refund', '后台关闭订单退回积分', Number(req.params.id))
    }
    if (Number(order.balance_used) > 0) {
      await changeBalance(conn, order.user_id, Number(order.balance_used), 'refund', '后台关闭订单退回余额', Number(req.params.id))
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

// 修正 / 补录物流信息
router.put('/orders/:id/tracking', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const carrier = String(req.body?.carrier || '').trim().slice(0, 40)
    const trackingNo = String(req.body?.trackingNo || '').trim().slice(0, 40)
    if (!carrier || !trackingNo) return fail(res, '承运商和运单号不能为空')
    const [orders] = await pool.query('SELECT id, status FROM orders WHERE id = ?', [req.params.id])
    if (!orders.length) return fail(res, '订单不存在', 404)
    if (!['pending_receipt', 'pending_review', 'completed', 'after_sale'].includes(orders[0].status)) {
      return fail(res, '当前订单状态不允许修改物流')
    }
    await pool.query('UPDATE orders SET carrier = ?, tracking_no = ? WHERE id = ?', [carrier, trackingNo, req.params.id])
    ok(res, { id: Number(req.params.id), carrier, trackingNo })
  } catch (e) { next(e) }
})

/* ---------- 售后管理 ---------- */

// 售后列表：状态筛选 + 分页，关联订单号与用户昵称
router.get('/after-sales', async (req, res, next) => {
  try {
    const { status, page = 1, pageSize = 10 } = req.query
    const where = []
    const params = []
    if (status) { where.push('a.status = ?'); params.push(status) }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : ''
    const p = Math.max(1, Number(page) || 1)
    const size = Math.min(100, Math.max(1, Number(pageSize) || 10))
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM after_sale a ${whereSql}`, params)
    const [list] = await pool.query(
      `SELECT a.*, o.order_no, (o.total_amount + o.balance_used) AS order_amount, o.status AS order_status, u.nickname AS userNickname
       FROM after_sale a
       LEFT JOIN orders o ON o.id = a.order_id
       LEFT JOIN user u ON u.id = a.user_id
       ${whereSql} ORDER BY a.id DESC LIMIT ? OFFSET ?`,
      [...params, size, (p - 1) * size]
    )
    ok(res, { list, total, page: p, pageSize: size })
  } catch (e) { next(e) }
})

router.get('/after-sales/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, o.order_no, (o.total_amount + o.balance_used) AS order_amount, o.status AS order_status,
              o.receiver, o.address, u.nickname AS userNickname, u.phone AS userPhone
       FROM after_sale a
       LEFT JOIN orders o ON o.id = a.order_id
       LEFT JOIN user u ON u.id = a.user_id
       WHERE a.id = ?`, [req.params.id]
    )
    if (!rows.length) return fail(res, '售后单不存在', 404)
    const [items] = await pool.query('SELECT * FROM order_item WHERE order_id = ?', [rows[0].order_id])
    ok(res, { ...rows[0], items })
  } catch (e) { next(e) }
})

// 审核通过：可编辑退款金额，模拟即时退款；退货退款回滚库存；同步退回余额/抵扣积分
router.post('/after-sales/:id/approve', requireRole(['admin', 'operator', 'service']), async (req, res, next) => {
  const conn = await pool.getConnection()
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    const { refundAmount, remark = '' } = req.body || {}
    await conn.beginTransaction()
    const [sales] = await conn.query('SELECT * FROM after_sale WHERE id = ? FOR UPDATE', [req.params.id])
    if (!sales.length) return abort('售后单不存在', 404)
    if (sales[0].status !== 'processing') return abort('该售后单已处理')
    const a = sales[0]
    const [orders] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [a.order_id])
    if (!orders.length) return abort('订单不存在', 404)
    const ord = orders[0]
    const maxRefund = Number((Number(ord.total_amount) + Number(ord.balance_used)).toFixed(2))
    let amount = Number(refundAmount)
    if (!Number.isFinite(amount) || amount <= 0) amount = Number(a.refund_amount)
    amount = Math.min(amount, maxRefund)
    const [items] = await conn.query('SELECT * FROM order_item WHERE order_id = ?', [a.order_id])
    if (a.type === 'return_refund') {
      const isSeckillOrder = !!ord.seckill_id
      for (const it of items) {
        if (isSeckillOrder) {
          await conn.query('UPDATE seckill SET sold = GREATEST(sold - ?, 0) WHERE id = ?', [it.quantity, ord.seckill_id])
          await conn.query('UPDATE product SET sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.product_id])
        } else {
          if (it.sku_id > 0) {
            await conn.query('UPDATE product_sku SET stock = stock + ? WHERE id = ?', [it.quantity, it.sku_id])
          }
          await conn.query('UPDATE product SET stock = stock + ?, sales = GREATEST(sales - ?, 0) WHERE id = ?', [it.quantity, it.quantity, it.product_id])
        }
      }
    }
    const balRefund = Math.min(amount, Number(ord.balance_used))
    if (balRefund > 0) {
      await changeBalance(conn, ord.user_id, balRefund, 'refund', `售后退款退回余额 ¥${balRefund.toFixed(2)}`, Number(a.order_id))
      await conn.query('UPDATE orders SET balance_used = GREATEST(balance_used - ?, 0) WHERE id = ?', [balRefund.toFixed(2), a.order_id])
    }
    if (Number(ord.points_used) > 0) {
      await changePoints(conn, ord.user_id, Number(ord.points_used), 'refund', '售后退款退回抵扣积分', Number(a.order_id))
      await conn.query('UPDATE orders SET points_used = 0 WHERE id = ?', [a.order_id])
    }
    if (Number(ord.points_earned) > 0) {
      await changePoints(conn, ord.user_id, -Number(ord.points_earned), 'refund', '售后退款扣回积分', Number(a.order_id), { allowFloor: true })
      await conn.query('UPDATE orders SET points_earned = 0 WHERE id = ?', [a.order_id])
    }
    await conn.query('UPDATE after_sale SET status = ?, refund_amount = ?, admin_remark = ?, handled_at = NOW() WHERE id = ?',
      ['completed', amount.toFixed(2), String(remark).slice(0, 255), a.id])
    await conn.query('UPDATE orders SET status = ? WHERE id = ?', ['completed', a.order_id])
    await conn.commit()
    ok(res, { id: a.id, status: 'completed' })
  } catch (e) {
    await conn.rollback().catch(() => {})
    next(e)
  } finally {
    conn.release()
  }
})

// 拒绝：填写拒绝原因，订单恢复申请前状态
router.post('/after-sales/:id/reject', requireRole(['admin', 'operator', 'service']), async (req, res, next) => {
  const conn = await pool.getConnection()
  const abort = async (msg, code = 400) => {
    await conn.rollback().catch(() => {})
    return fail(res, msg, code)
  }
  try {
    const { rejectReason = '' } = req.body || {}
    const reasonStr = String(rejectReason || '').trim()
    if (!reasonStr) return fail(res, '请填写拒绝原因')
    await conn.beginTransaction()
    const [sales] = await conn.query('SELECT * FROM after_sale WHERE id = ? FOR UPDATE', [req.params.id])
    if (!sales.length) return abort('售后单不存在', 404)
    if (sales[0].status !== 'processing') return abort('该售后单已处理')
    const a = sales[0]
    const restore = a.prev_status || 'completed'
    await conn.query('UPDATE after_sale SET status = ?, reject_reason = ?, handled_at = NOW() WHERE id = ?',
      ['rejected', reasonStr.slice(0, 255), a.id])
    await conn.query('UPDATE orders SET status = ? WHERE id = ?', [restore, a.order_id])
    await conn.commit()
    ok(res, { id: a.id, status: 'rejected' })
  } catch (e) {
    await conn.rollback().catch(() => {})
    next(e)
  } finally {
    conn.release()
  }
})

/* ---------- 优惠券管理 ---------- */

const COUPON_TYPES = ['full_reduction', 'discount', 'no_threshold', 'category', 'new_user']

// 校验并归一化券参数（创建/编辑共用）
function parseCoupon(body) {
  const name = String(body?.name || '').trim()
  if (!name) return new Error('券名称不能为空')
  const type = COUPON_TYPES.includes(body?.type) ? body.type : 'full_reduction'
  const amount = Math.max(0, Number(body?.amount) || 0)
  if (type !== 'discount' && amount <= 0) return new Error('请输入优惠金额')
  let discount = body?.discount === '' || body?.discount == null ? null : Number(body.discount)
  if (type === 'discount') {
    if (!discount || discount <= 0 || discount >= 1) return new Error('折扣券折扣率需在 0~1 之间（如 0.8 表示 8 折）')
  } else {
    discount = null
  }
  const min_amount = Math.max(0, Number(body?.min_amount) || 0)
  const category_id = type === 'category' && body?.category_id ? Number(body.category_id) : null
  const valid_days = Math.max(1, Math.min(3650, Number(body?.valid_days) || 7))
  const points_cost = Math.max(0, Number(body?.points_cost) || 0)
  const status = Number(body?.status) === 0 ? 0 : 1
  const total_count = Math.max(0, Number(body?.total_count) || 0)
  const per_user_limit = Math.max(0, Math.min(999, Number(body?.per_user_limit ?? 1)))
  const description = body?.description ? String(body.description).slice(0, 200) : null
  return { name, type, amount: amount.toFixed(2), discount, min_amount: min_amount.toFixed(2), category_id, valid_days, points_cost, status, total_count, per_user_limit, description }
}

// 券列表：含领取/使用统计，支持类型筛选 + 分页
router.get('/coupons', async (req, res, next) => {
  try {
    const { type, keyword = '', page = 1, pageSize = 10 } = req.query
    const where = []
    const params = []
    if (type) { where.push('c.type = ?'); params.push(type) }
    if (keyword) {
      where.push('(c.name LIKE ? OR c.description LIKE ?)')
      params.push(`%${keyword}%`, `%${keyword}%`)
    }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : ''
    const p = Math.max(1, Number(page) || 1)
    const size = Math.min(100, Math.max(1, Number(pageSize) || 10))
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM coupon c ${whereSql}`, params)
    const [list] = await pool.query(
      `SELECT c.*,
         (SELECT COUNT(*) FROM user_coupon uc WHERE uc.coupon_id = c.id) AS received_total,
         (SELECT COUNT(*) FROM user_coupon uc WHERE uc.coupon_id = c.id AND uc.status = 'used') AS used_total
       FROM coupon c ${whereSql} ORDER BY c.id DESC LIMIT ? OFFSET ?`,
      [...params, size, (p - 1) * size]
    )
    ok(res, { list, total, page: p, pageSize: size })
  } catch (e) { next(e) }
})

// 创建券
router.post('/coupons', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const data = parseCoupon(req.body)
    if (data instanceof Error) return fail(res, data.message)
    const [result] = await pool.query(
      `INSERT INTO coupon (name, type, amount, discount, min_amount, category_id, valid_days, points_cost, status, total_count, per_user_limit, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [data.name, data.type, data.amount, data.discount, data.min_amount, data.category_id, data.valid_days, data.points_cost, data.status, data.total_count, data.per_user_limit, data.description]
    )
    ok(res, { id: result.insertId })
  } catch (e) { next(e) }
})

// 编辑券
router.put('/coupons/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const [exist] = await pool.query('SELECT id FROM coupon WHERE id = ?', [req.params.id])
    if (!exist.length) return fail(res, '优惠券不存在', 404)
    const data = parseCoupon(req.body)
    if (data instanceof Error) return fail(res, data.message)
    await pool.query(
      `UPDATE coupon SET name=?, type=?, amount=?, discount=?, min_amount=?, category_id=?, valid_days=?, points_cost=?, status=?, total_count=?, per_user_limit=?, description=? WHERE id=?`,
      [data.name, data.type, data.amount, data.discount, data.min_amount, data.category_id, data.valid_days, data.points_cost, data.status, data.total_count, data.per_user_limit, data.description, req.params.id]
    )
    ok(res, { id: Number(req.params.id) })
  } catch (e) { next(e) }
})

// 启用/停用
router.post('/coupons/:id/status', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const status = Number(req.body?.status) === 0 ? 0 : 1
    await pool.query('UPDATE coupon SET status = ? WHERE id = ?', [status, req.params.id])
    ok(res, { id: Number(req.params.id), status })
  } catch (e) { next(e) }
})

// 删除券（仅当无任何领取记录时）
router.delete('/coupons/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const [[{ c }]] = await pool.query('SELECT COUNT(*) AS c FROM user_coupon WHERE coupon_id = ?', [req.params.id])
    if (c > 0) return fail(res, '该优惠券已有领取记录，无法删除，可改为停用')
    await pool.query('DELETE FROM coupon WHERE id = ?', [req.params.id])
    ok(res, { id: Number(req.params.id) })
  } catch (e) { next(e) }
})

// 发放券：指定用户（user_id 或 username）或批量发放给所有启用用户，跳过已领满者
router.post('/coupons/:id/grant', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const [exist] = await pool.query('SELECT * FROM coupon WHERE id = ?', [req.params.id])
    if (!exist.length) return fail(res, '优惠券不存在', 404)
    const c = exist[0]
    const { userId, username, toAll = false } = req.body || {}
    let userIds = []
    if (toAll) {
      const [rows] = await pool.query('SELECT id FROM user WHERE status = 1')
      userIds = rows.map(r => r.id)
    } else if (userId) {
      const uid = Number(userId)
      const [rows] = await pool.query('SELECT id FROM user WHERE id = ? LIMIT 1', [uid])
      if (!rows.length) return fail(res, '用户不存在', 404)
      userIds = [rows[0].id]
    } else if (username) {
      const [rows] = await pool.query('SELECT id FROM user WHERE username = ? OR nickname = ? LIMIT 1', [username, username])
      if (!rows.length) return fail(res, '用户不存在', 404)
      userIds = [rows[0].id]
    } else {
      return fail(res, '请指定发放对象')
    }
    let granted = 0
    for (const uid of userIds) {
      if (c.total_count > 0 && c.received_count + granted >= c.total_count) break
      const [[h]] = await pool.query('SELECT COUNT(*) c FROM user_coupon WHERE user_id = ? AND coupon_id = ?', [uid, c.id])
      if (c.per_user_limit > 0 && h.c >= c.per_user_limit) continue
      await pool.query('INSERT INTO user_coupon (user_id, coupon_id, expire_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))', [uid, c.id, c.valid_days])
      granted++
    }
    if (granted) await pool.query('UPDATE coupon SET received_count = received_count + ? WHERE id = ?', [granted, c.id])
    ok(res, { granted, total: userIds.length })
  } catch (e) { next(e) }
})

/* ---------- 秒杀活动管理 ---------- */
const normalizeDateTime = value => {
  const s = String(value || '').trim()
  if (!s) return ''
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return s
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return ''
  const bj = new Date(d.getTime() + 8 * 3600_000)
  const pad = n => String(n).padStart(2, '0')
  return `${bj.getUTCFullYear()}-${pad(bj.getUTCMonth() + 1)}-${pad(bj.getUTCDate())} ${pad(bj.getUTCHours())}:${pad(bj.getUTCMinutes())}:${pad(bj.getUTCSeconds())}`
}

const parseSeckill = body => {
  const productId = Number(body.product_id)
  if (!productId) throw new Error('请选择商品')
  const price = Number(body.seckill_price)
  if (!Number.isFinite(price) || price <= 0) throw new Error('秒杀价需大于 0')
  const stock = Number(body.stock)
  if (!Number.isInteger(stock) || stock < 0) throw new Error('库存需为非负整数')
  const limit = Number(body.limit_per_user)
  if (!Number.isInteger(limit) || limit < 0) throw new Error('每人限购需为非负整数')
  const start = normalizeDateTime(body.start_time)
  const end = normalizeDateTime(body.end_time)
  if (!start || !end) throw new Error('请选择有效的开始与结束时间')
  const startMs = new Date(`${start.replace(' ', 'T')}+08:00`).getTime()
  const endMs = new Date(`${end.replace(' ', 'T')}+08:00`).getTime()
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs >= endMs) {
    throw new Error('结束时间需晚于开始时间')
  }
  return {
    product_id: productId, seckill_price: price, stock, limit_per_user: limit,
    start_time: start, end_time: end, sort: Number(body.sort) || 0,
    status: body.status === 0 || body.status === '0' ? 0 : 1
  }
}

router.get('/seckill', async (req, res, next) => {
  try {
    const { keyword, page = 1, pageSize = 10 } = req.query
    const where = []
    const params = []
    if (keyword) {
      const kw = String(keyword).trim()
      if (/^\d+$/.test(kw)) {
        where.push('(s.id = ? OR p.name LIKE ?)')
        params.push(Number(kw), `%${kw}%`)
      } else {
        where.push('p.name LIKE ?')
        params.push(`%${kw}%`)
      }
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const p = Math.max(1, Number(page) || 1)
    const size = Math.min(50, Math.max(1, Number(pageSize) || 10))
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM seckill s JOIN product p ON p.id = s.product_id ${whereSql}`, params)
    const [list] = await pool.query(
      `SELECT s.*, p.name AS product_name, p.image AS product_image, p.price AS product_price
       FROM seckill s JOIN product p ON p.id = s.product_id ${whereSql}
       ORDER BY s.sort DESC, s.id DESC LIMIT ? OFFSET ?`,
      [...params, size, (p - 1) * size]
    )
    ok(res, { list, total, page: p, pageSize: size })
  } catch (e) { next(e) }
})

router.post('/seckill', requireRole(['admin', 'operator']), async (req, res, next) => {
  let f
  try { f = parseSeckill(req.body || {}) } catch (e) { return fail(res, e.message) }
  try {
    const [[p]] = await pool.query('SELECT price FROM product WHERE id = ?', [f.product_id])
    if (!p) return fail(res, '商品不存在', 404)
    const { insertId } = (await pool.query(
      `INSERT INTO seckill (product_id, seckill_price, original_price, stock, sold, limit_per_user, start_time, end_time, status, sort)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
      [f.product_id, f.seckill_price, p.price, f.stock, f.limit_per_user, f.start_time, f.end_time, f.status, f.sort]
    ))[0]
    ok(res, { id: insertId })
  } catch (e) { next(e) }
})

router.put('/seckill/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  let f
  try { f = parseSeckill(req.body || {}) } catch (e) { return fail(res, e.message) }
  try {
    const [exist] = await pool.query('SELECT id, sold FROM seckill WHERE id = ?', [req.params.id])
    if (!exist.length) return fail(res, '活动不存在', 404)
    if (f.stock < Number(exist[0].sold)) return fail(res, `库存不能小于已售数量（${exist[0].sold}）`)
    const [[p]] = await pool.query('SELECT price FROM product WHERE id = ?', [f.product_id])
    if (!p) return fail(res, '商品不存在', 404)
    await pool.query(
      `UPDATE seckill SET product_id=?, seckill_price=?, original_price=?, stock=?, limit_per_user=?, start_time=?, end_time=?, status=?, sort=? WHERE id=?`,
      [f.product_id, f.seckill_price, p.price, f.stock, f.limit_per_user, f.start_time, f.end_time, f.status, f.sort, req.params.id]
    )
    ok(res, {})
  } catch (e) { next(e) }
})

router.post('/seckill/:id/status', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const status = req.body?.status === 0 || req.body?.status === '0' ? 0 : 1
    await pool.query('UPDATE seckill SET status = ? WHERE id = ?', [status, req.params.id])
    ok(res, {})
  } catch (e) { next(e) }
})

router.delete('/seckill/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    await pool.query('DELETE FROM seckill WHERE id = ?', [req.params.id])
    ok(res, {})
  } catch (e) { next(e) }
})

/* ---------- 个人中心 ---------- */

router.put('/profile', requireRole(['admin', 'operator', 'service', 'readonly']), async (req, res, next) => {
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

router.put('/password', requireRole(['admin', 'operator', 'service', 'readonly']), async (req, res, next) => {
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

// ===== 用户管理 =====
// 用户列表：关键词搜索（用户名/昵称/手机号）+ 分页 + 订单数/消费额
router.get('/users', async (req, res, next) => {
  try {
    const { keyword } = req.query
    const page = Math.max(1, Number(req.query.page) || 1)
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 10))
    const where = []
    const params = []
    if (keyword) {
      where.push('(u.username LIKE ? OR u.nickname LIKE ? OR u.phone LIKE ?)')
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`)
    }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : ''
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM user u ${whereSql}`, params)
    const [list] = await pool.query(
      `SELECT u.id, u.username, u.nickname, u.avatar, u.phone, u.status, u.created_at,
         (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count,
         (SELECT COALESCE(SUM(o.total_amount + o.balance_used), 0) FROM orders o WHERE o.user_id = u.id AND o.status <> 'cancelled') AS total_spent
       FROM user u ${whereSql}
       ORDER BY u.id DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize]
    )
    ok(res, { list, total, page, pageSize })
  } catch (e) { next(e) }
})

// 用户详情：基础信息 + 汇总 + 最近订单
router.get('/users/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const [[u]] = await pool.query('SELECT id, username, nickname, avatar, phone, status, created_at FROM user WHERE id = ?', [id])
    if (!u) return fail(res, '用户不存在', 404)
    const [[agg]] = await pool.query(
      `SELECT COUNT(*) AS order_count,
              COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_amount + balance_used ELSE 0 END), 0) AS total_spent
       FROM orders WHERE user_id = ?`,
      [id]
    )
    const [orders] = await pool.query(
      'SELECT id, order_no, total_amount, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 10',
      [id]
    )
    ok(res, { ...u, orderCount: agg.order_count, totalSpent: Number(agg.total_spent), orders })
  } catch (e) { next(e) }
})

// 启用 / 禁用用户
router.post('/users/:id/status', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const status = Number(req.body?.status) === 0 ? 0 : 1
    const [r] = await pool.query('UPDATE user SET status = ? WHERE id = ?', [status, id])
    if (!r.affectedRows) return fail(res, '用户不存在', 404)
    ok(res, { id, status })
  } catch (e) { next(e) }
})

// 重置密码（默认口令通过 DEFAULT_RESET_PASSWORD 环境变量配置）
router.post('/users/:id/reset-password', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const DEFAULT = config.defaultResetPassword
    const [r] = await pool.query('UPDATE user SET password_hash = ? WHERE id = ?', [bcrypt.hashSync(DEFAULT, 10), id])
    if (!r.affectedRows) return fail(res, '用户不存在', 404)
    ok(res, { password: DEFAULT })
  } catch (e) { next(e) }
})

/* ============ 评价审核管理 ============ */
// 评价列表（关键字 / 评分 / 状态 / 商品 筛选 + 分页）
router.get('/reviews', async (req, res, next) => {
  const { keyword = '', rating = '', status = '', productId = '', page = 1, pageSize = 10 } = req.query
  const where = []
  const args = []
  if (keyword) { where.push('(r.content LIKE ? OR p.name LIKE ? OR u.nickname LIKE ?)'); args.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`) }
  if (rating !== '' && Number.isFinite(Number(rating))) { where.push('r.rating = ?'); args.push(Number(rating)) }
  if (status !== '' && Number.isFinite(Number(status))) { where.push('r.status = ?'); args.push(Number(status)) }
  if (productId !== '' && Number.isFinite(Number(productId))) { where.push('r.product_id = ?'); args.push(Number(productId)) }
  const ws = where.length ? 'WHERE ' + where.join(' AND ') : ''
  const pg = Math.max(1, Number(page) || 1)
  const ps = Math.min(100, Math.max(1, Number(pageSize) || 10))
  try {
    const [[t]] = await pool.query(`SELECT COUNT(*) c FROM review r LEFT JOIN product p ON p.id=r.product_id LEFT JOIN user u ON u.id=r.user_id ${ws}`, args)
    const [rows] = await pool.query(
      `SELECT r.*, p.name AS productName, p.image AS productImage, u.nickname, u.avatar
       FROM review r LEFT JOIN product p ON p.id=r.product_id LEFT JOIN user u ON u.id=r.user_id
       ${ws} ORDER BY r.id DESC LIMIT ? OFFSET ?`, [...args, ps, (pg - 1) * ps]
    )
    ok(res, { list: rows, total: t.c })
  } catch (e) { next(e) }
})
// 显示 / 隐藏评价
router.put('/reviews/:id/status', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const status = Number(req.body?.status) === 0 ? 0 : 1
    const [r] = await pool.query('UPDATE review SET status = ? WHERE id = ?', [status, id])
    if (!r.affectedRows) return fail(res, '评价不存在', 404)
    ok(res, { id, status })
  } catch (e) { next(e) }
})
// 商家回复
router.put('/reviews/:id/reply', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const reply = String(req.body?.reply || '').slice(0, 500)
    const [r] = await pool.query('UPDATE review SET reply = ? WHERE id = ?', [reply, id])
    if (!r.affectedRows) return fail(res, '评价不存在', 404)
    ok(res, { id, reply })
  } catch (e) { next(e) }
})
// 删除评价
router.delete('/reviews/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const [r] = await pool.query('DELETE FROM review WHERE id = ?', [Number(req.params.id)])
    if (!r.affectedRows) return fail(res, '评价不存在', 404)
    ok(res, { id: Number(req.params.id) })
  } catch (e) { next(e) }
})

/* ============ 客服工作台 ============ */
// 会话列表：每用户一条，含最后消息与未读数
router.get('/chat/sessions', requireRole(['admin', 'service']), async (req, res, next) => {
  try {
    const [rows] = await pool.query(`
      SELECT c.user_id, u.nickname, u.avatar, u.phone,
        (SELECT content FROM chat_record WHERE user_id = c.user_id ORDER BY id DESC LIMIT 1) AS last_content,
        (SELECT created_at FROM chat_record WHERE user_id = c.user_id ORDER BY id DESC LIMIT 1) AS last_time,
        (SELECT COUNT(*) FROM chat_record WHERE user_id = c.user_id AND sender = 'user' AND is_read = 0) AS unread,
        (SELECT COUNT(*) FROM chat_record WHERE user_id = c.user_id) AS total
      FROM (SELECT DISTINCT user_id FROM chat_record) c
      LEFT JOIN user u ON u.id = c.user_id
      ORDER BY last_time DESC
    `)
    ok(res, rows)
  } catch (e) { next(e) }
})
// 某用户的全部消息（读取后标记已读）
router.get('/chat/:userId', requireRole(['admin', 'service']), async (req, res, next) => {
  try {
    const uid = Number(req.params.userId)
    const [rows] = await pool.query('SELECT * FROM chat_record WHERE user_id = ? ORDER BY id ASC', [uid])
    await pool.query("UPDATE chat_record SET is_read = 1 WHERE user_id = ? AND sender = 'user'", [uid])
    ok(res, rows)
  } catch (e) { next(e) }
})
// 客服回复
router.post('/chat/:userId', requireRole(['admin', 'service']), async (req, res, next) => {
  try {
    const uid = Number(req.params.userId)
    const content = String(req.body?.content || '').trim()
    if (!content) return fail(res, '内容不能为空')
    const [g] = await pool.query('SELECT group_id FROM chat_record WHERE user_id = ? ORDER BY id DESC LIMIT 1', [uid])
    const groupId = g[0]?.group_id || 1
    const [r] = await pool.query(
      'INSERT INTO chat_record (user_id, group_id, sender, content, is_read) VALUES (?, ?, ?, ?, ?)',
      [uid, groupId, 'service', content.slice(0, 500), 0]
    )
    await pool.query("UPDATE chat_record SET is_read = 1 WHERE user_id = ? AND sender = 'user'", [uid])
    const [[row]] = await pool.query('SELECT * FROM chat_record WHERE id = ?', [r.insertId])
    ok(res, row)
  } catch (e) { next(e) }
})
// 标记会话已读
router.post('/chat/:userId/read', requireRole(['admin', 'service']), async (req, res, next) => {
  try {
    const uid = Number(req.params.userId)
    await pool.query("UPDATE chat_record SET is_read = 1 WHERE user_id = ? AND sender = 'user'", [uid])
    ok(res, { userId: uid })
  } catch (e) { next(e) }
})

/* ============ 快捷回复 ============ */
router.get('/quick-replies', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM quick_reply ORDER BY sort DESC, id ASC')
    ok(res, rows)
  } catch (e) { next(e) }
})
router.post('/quick-replies', requireRole(['admin', 'service']), async (req, res, next) => {
  try {
    const content = String(req.body?.content || '').trim().slice(0, 255)
    if (!content) return fail(res, '内容不能为空')
    const sort = Number(req.body?.sort) || 0
    const [r] = await pool.query('INSERT INTO quick_reply (content, sort) VALUES (?, ?)', [content, sort])
    ok(res, { id: r.insertId, content, sort })
  } catch (e) { next(e) }
})
router.put('/quick-replies/:id', requireRole(['admin', 'service']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const content = String(req.body?.content || '').trim().slice(0, 255)
    if (!content) return fail(res, '内容不能为空')
    const sort = Number(req.body?.sort) || 0
    const [r] = await pool.query('UPDATE quick_reply SET content = ?, sort = ? WHERE id = ?', [content, sort, id])
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id, content, sort })
  } catch (e) { next(e) }
})
router.delete('/quick-replies/:id', requireRole(['admin', 'service']), async (req, res, next) => {
  try {
    const [r] = await pool.query('DELETE FROM quick_reply WHERE id = ?', [Number(req.params.id)])
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id: Number(req.params.id) })
  } catch (e) { next(e) }
})

/* ============ 轮播图管理 ============ */
router.get('/banners', async (req, res, next) => {
  try {
    const { status } = req.query
    let sql = 'SELECT * FROM banner'
    const params = []
    if (status === '0' || status === '1') { sql += ' WHERE status = ?'; params.push(Number(status)) }
    sql += ' ORDER BY sort DESC, id DESC'
    const [rows] = await pool.query(sql, params)
    ok(res, rows)
  } catch (e) { next(e) }
})
router.post('/banners', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const image = String(req.body?.image || '').trim()
    if (!image) return fail(res, '请上传轮播图片')
    const title = String(req.body?.title || '').trim().slice(0, 100)
    const link = String(req.body?.link || '').trim().slice(0, 255)
    const sort = Number(req.body?.sort) || 0
    const status = req.body?.status === 0 || req.body?.status === '0' ? 0 : 1
    const [r] = await pool.query(
      'INSERT INTO banner (image, title, link, sort, status) VALUES (?, ?, ?, ?, ?)',
      [image, title, link, sort, status]
    )
    ok(res, { id: r.insertId })
  } catch (e) { next(e) }
})
router.put('/banners/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const image = String(req.body?.image || '').trim()
    if (!image) return fail(res, '请上传轮播图片')
    const title = String(req.body?.title || '').trim().slice(0, 100)
    const link = String(req.body?.link || '').trim().slice(0, 255)
    const sort = Number(req.body?.sort) || 0
    const status = req.body?.status === 0 || req.body?.status === '0' ? 0 : 1
    const [r] = await pool.query(
      'UPDATE banner SET image = ?, title = ?, link = ?, sort = ?, status = ? WHERE id = ?',
      [image, title, link, sort, status, id]
    )
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id })
  } catch (e) { next(e) }
})
router.put('/banners/:id/status', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const status = Number(req.body?.status) === 1 ? 1 : 0
    const [r] = await pool.query('UPDATE banner SET status = ? WHERE id = ?', [status, id])
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id, status })
  } catch (e) { next(e) }
})
router.delete('/banners/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const [r] = await pool.query('DELETE FROM banner WHERE id = ?', [Number(req.params.id)])
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id: Number(req.params.id) })
  } catch (e) { next(e) }
})

/* ============ 资讯 / 攻略管理 ============ */
const articleFields = (b) => ({
  title: String(b?.title || '').trim().slice(0, 150),
  cover: String(b?.cover || '').trim().slice(0, 255),
  summary: String(b?.summary || '').trim().slice(0, 255),
  content: String(b?.content || ''),
  category: String(b?.category || '').trim().slice(0, 30),
  related_product_ids: String(b?.relatedProductIds || '').replace(/[^\d,]/g, '').slice(0, 255),
  author: String(b?.author || '微商城编辑部').slice(0, 50),
  sort: Number(b?.sort) || 0,
  status: b?.status === 0 || b?.status === '0' ? 0 : 1
})
router.get('/articles', async (req, res, next) => {
  try {
    const { keyword, status, category } = req.query
    const where = [], params = []
    if (keyword) { where.push('title LIKE ?'); params.push(`%${keyword}%`) }
    if (status === '0' || status === '1') { where.push('status = ?'); params.push(Number(status)) }
    if (category) { where.push('category = ?'); params.push(category) }
    const ws = where.length ? 'WHERE ' + where.join(' AND ') : ''
    const [rows] = await pool.query(
      `SELECT id, title, cover, summary, category, author, views, sort, status, created_at FROM article ${ws} ORDER BY sort DESC, id DESC`, params
    )
    ok(res, rows)
  } catch (e) { next(e) }
})
router.get('/articles/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM article WHERE id = ?', [Number(req.params.id)])
    if (!rows.length) return fail(res, '文章不存在', 404)
    ok(res, rows[0])
  } catch (e) { next(e) }
})
router.post('/articles', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const f = articleFields(req.body)
    if (!f.title) return fail(res, '标题不能为空')
    const [r] = await pool.query(
      `INSERT INTO article (title, cover, summary, content, category, related_product_ids, author, sort, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [f.title, f.cover, f.summary, f.content, f.category, f.related_product_ids, f.author, f.sort, f.status]
    )
    ok(res, { id: r.insertId })
  } catch (e) { next(e) }
})
router.put('/articles/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const f = articleFields(req.body)
    if (!f.title) return fail(res, '标题不能为空')
    const [r] = await pool.query(
      `UPDATE article SET title=?, cover=?, summary=?, content=?, category=?, related_product_ids=?, author=?, sort=?, status=? WHERE id=?`,
      [f.title, f.cover, f.summary, f.content, f.category, f.related_product_ids, f.author, f.sort, f.status, id]
    )
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id })
  } catch (e) { next(e) }
})
router.put('/articles/:id/status', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const status = Number(req.body?.status) === 1 ? 1 : 0
    const [r] = await pool.query('UPDATE article SET status = ? WHERE id = ?', [status, id])
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id, status })
  } catch (e) { next(e) }
})
router.delete('/articles/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const [r] = await pool.query('DELETE FROM article WHERE id = ?', [Number(req.params.id)])
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id: Number(req.params.id) })
  } catch (e) { next(e) }
})

/* ============ 专题 / 活动页管理 ============ */
const topicFields = (b) => ({
  title: String(b?.title || '').trim().slice(0, 100),
  subtitle: String(b?.subtitle || '').trim().slice(0, 255),
  cover: String(b?.cover || '').trim().slice(0, 255),
  rule: String(b?.rule || '').trim().slice(0, 500),
  product_ids: String(b?.productIds || '').replace(/[^\d,]/g, '').slice(0, 500),
  skin: String(b?.skin || '').trim().slice(0, 30),
  sort: Number(b?.sort) || 0,
  status: b?.status === 0 || b?.status === '0' ? 0 : 1
})
router.get('/topics', async (req, res, next) => {
  try {
    const { keyword, status } = req.query
    const where = [], params = []
    if (keyword) { where.push('title LIKE ?'); params.push(`%${keyword}%`) }
    if (status === '0' || status === '1') { where.push('status = ?'); params.push(Number(status)) }
    const ws = where.length ? 'WHERE ' + where.join(' AND ') : ''
    const [rows] = await pool.query(`SELECT * FROM topic ${ws} ORDER BY sort DESC, id DESC`, params)
    ok(res, rows)
  } catch (e) { next(e) }
})
router.get('/topics/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM topic WHERE id = ?', [Number(req.params.id)])
    if (!rows.length) return fail(res, '专题不存在', 404)
    ok(res, rows[0])
  } catch (e) { next(e) }
})
router.post('/topics', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const f = topicFields(req.body)
    if (!f.title) return fail(res, '标题不能为空')
    const [r] = await pool.query(
      `INSERT INTO topic (title, subtitle, cover, rule, product_ids, skin, sort, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [f.title, f.subtitle, f.cover, f.rule, f.product_ids, f.skin, f.sort, f.status]
    )
    ok(res, { id: r.insertId })
  } catch (e) { next(e) }
})
router.put('/topics/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const f = topicFields(req.body)
    if (!f.title) return fail(res, '标题不能为空')
    const [r] = await pool.query(
      `UPDATE topic SET title=?, subtitle=?, cover=?, rule=?, product_ids=?, skin=?, sort=?, status=? WHERE id=?`,
      [f.title, f.subtitle, f.cover, f.rule, f.product_ids, f.skin, f.sort, f.status, id]
    )
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id })
  } catch (e) { next(e) }
})
router.put('/topics/:id/status', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const status = Number(req.body?.status) === 1 ? 1 : 0
    const [r] = await pool.query('UPDATE topic SET status = ? WHERE id = ?', [status, id])
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id, status })
  } catch (e) { next(e) }
})
router.delete('/topics/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const [r] = await pool.query('DELETE FROM topic WHERE id = ?', [Number(req.params.id)])
    if (!r.affectedRows) return fail(res, '不存在', 404)
    ok(res, { id: Number(req.params.id) })
  } catch (e) { next(e) }
})

// 评价精华 / 取消精华
router.put('/reviews/:id/essence', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const isEssence = Number(req.body?.isEssence) === 1 ? 1 : 0
    const [r] = await pool.query('UPDATE review SET is_essence = ? WHERE id = ?', [isEssence, id])
    if (!r.affectedRows) return fail(res, '评价不存在', 404)
    ok(res, { id, isEssence })
  } catch (e) { next(e) }
})

/* ============ 发票管理 ============ */
// 发票记录列表：状态 / 关键词（订单号 / 抬头）筛选 + 分页
router.get('/invoices', async (req, res, next) => {
  try {
    const { status, keyword, page = 1, pageSize = 10 } = req.query
    const where = []
    const params = []
    if (status) { where.push('i.status = ?'); params.push(status) }
    if (keyword) {
      where.push('(o.order_no LIKE ? OR i.title LIKE ?)')
      params.push(`%${keyword}%`, `%${keyword}%`)
    }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : ''
    const p = Math.max(1, Number(page) || 1)
    const size = Math.min(100, Math.max(1, Number(pageSize) || 10))
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM invoice i LEFT JOIN orders o ON o.id = i.order_id ${whereSql}`,
      params
    )
    const [rows] = await pool.query(
      `SELECT i.*, o.order_no, o.total_amount AS order_amount, u.nickname AS userNickname
       FROM invoice i LEFT JOIN orders o ON o.id = i.order_id LEFT JOIN user u ON u.id = i.user_id
       ${whereSql} ORDER BY i.id DESC LIMIT ? OFFSET ?`,
      [...params, size, (p - 1) * size]
    )
    ok(res, { list: rows, total, page: p, pageSize: size })
  } catch (e) { next(e) }
})

// 标记开票：pending → issued，生成模拟发票文件地址
router.put('/invoices/:id', requireRole(['admin', 'operator']), async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const status = req.body?.status === 'issued' ? 'issued' : 'pending'
    const pdfUrl = String(req.body?.pdfUrl || '').trim().slice(0, 255)
    let sql = 'UPDATE invoice SET status = ?'
    const params = [status]
    if (status === 'issued') {
      sql += ', pdf_url = ?, issued_at = NOW()'
      params.push(pdfUrl || `/uploads/invoices/INV-${id}.pdf`)
    }
    sql += ' WHERE id = ?'
    params.push(id)
    const [r] = await pool.query(sql, params)
    if (!r.affectedRows) return fail(res, '发票记录不存在', 404)
    ok(res, { id, status })
  } catch (e) { next(e) }
})

// ===== 操作日志接口 =====
router.get('/logs', async (req, res, next) => {
  try {
    const { page = 1, pageSize = 20, action = '', keyword = '' } = req.query
    const p = Math.max(1, Number(page) || 1)
    const ps = Math.min(100, Math.max(1, Number(pageSize) || 20))
    const offset = (p - 1) * ps

    let sql = `SELECT l.id, l.admin_id, l.admin_name, COALESCE(u.role, '') AS role,
      l.action, l.target, l.detail, l.ip, l.created_at
      FROM admin_log l LEFT JOIN admin_user u ON u.id = l.admin_id WHERE 1=1`
    const params = []
    if (action) { sql += ' AND l.action LIKE ?'; params.push(`%${action}%`) }
    if (keyword) { sql += ' AND (l.admin_name LIKE ? OR l.target LIKE ?)'; params.push(`%${keyword}%`, `%${keyword}%`) }
    sql += ' ORDER BY l.id DESC LIMIT ? OFFSET ?'
    params.push(ps, offset)

    let countSql = 'SELECT COUNT(*) AS total FROM admin_log l WHERE 1=1'
    const countParams = []
    if (action) { countSql += ' AND l.action LIKE ?'; countParams.push(`%${action}%`) }
    if (keyword) { countSql += ' AND (l.admin_name LIKE ? OR l.target LIKE ?)'; countParams.push(`%${keyword}%`, `%${keyword}%`) }

    const [list] = await pool.query(sql, params)
    const [[{ total }]] = await pool.query(countSql, countParams)
    ok(res, { list, total, page: p, pageSize: ps })
  } catch (e) { next(e) }
})

// 全量导出：复用列表筛选，最多 10000 条，前端统一转中文表头后 Blob 下载
router.get('/logs/export', async (req, res, next) => {
  try {
    const { action = '', keyword = '' } = req.query
    let sql = `SELECT l.id, l.admin_id, l.admin_name, COALESCE(u.role, '') AS role,
      l.action, l.target, l.detail, l.ip, l.created_at
      FROM admin_log l LEFT JOIN admin_user u ON u.id = l.admin_id WHERE 1=1`
    const params = []
    if (action) { sql += ' AND l.action LIKE ?'; params.push(`%${action}%`) }
    if (keyword) { sql += ' AND (l.admin_name LIKE ? OR l.target LIKE ?)'; params.push(`%${keyword}%`, `%${keyword}%`) }
    sql += ' ORDER BY l.id DESC LIMIT 10000'
    const [list] = await pool.query(sql, params)
    ok(res, { list, total: list.length, limit: 10000 })
  } catch (e) { next(e) }
})

// ===== 后台账号（多角色管理）=====
router.get('/admins', requireRole(['admin']), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, username, nickname, role, login_time, login_place, created_at FROM admin_user ORDER BY id'
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

router.patch('/admins/:id/role', requireRole(['admin']), async (req, res, next) => {
  try {
    const allowed = new Set(['admin', 'operator', 'service', 'readonly'])
    const role = String(req.body?.role || '')
    if (!allowed.has(role)) return fail(res, '无效的角色值')
    // 不能改自己的角色
    if (Number(req.params.id) === req.user.id) return fail(res, '不能修改自己的角色', 403)
    await pool.query('UPDATE admin_user SET role = ? WHERE id = ?', [role, req.params.id])
    await logAction(req, 'update_admin_role', `admin_id=${req.params.id}`, { role })
    ok(res, { id: req.params.id, role })
  } catch (e) { next(e) }
})

export default router
