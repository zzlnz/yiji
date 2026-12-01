import express from 'express'
import cors from 'cors'
import { pool } from './db.js'
import { config } from './config.js'
import { parseSpecGroups } from './utils/sku.js'
import authRouter from './routes/auth.js'
import cartRouter from './routes/cart.js'
import ordersRouter from './routes/orders.js'
import uploadRouter from './routes/upload.js'
import statsRouter from './routes/stats.js'
import adminRouter from './routes/admin.js'
import messagesRouter from './routes/messages.js'
import reviewsRouter from './routes/reviews.js'
import addressesRouter from './routes/addresses.js'
import couponsRouter from './routes/coupons.js'
import checkinRouter from './routes/checkin.js'
import walletRouter from './routes/wallet.js'
import seckillRouter from './routes/seckill.js'

const app = express()
app.use(cors())
app.use(express.json())

// 用户访问次数统计（后台首页图表数据源）
app.use((req, res, next) => {
  if (req.method === 'GET' && req.path.startsWith('/api/') && req.path !== '/api/health') {
    pool.query('INSERT INTO visit_log (path) VALUES (?)', [req.path]).catch(() => {})
  }
  next()
})

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })

app.get('/api/health', (req, res) => {
  ok(res, { service: 'micro-mall-server', time: new Date().toISOString() })
})

// 分类树（一级 + 二级）
app.get('/api/categories', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM category ORDER BY sort, id')
    const tree = rows
      .filter(r => r.level === 1)
      .map(r => ({ ...r, children: rows.filter(c => c.parent_id === r.id) }))
    ok(res, tree)
  } catch (e) { next(e) }
})

// 商品列表：支持分类/关键词/上新/热销筛选与排序
app.get('/api/products', async (req, res, next) => {
  try {
    const { categoryId, keyword, isNew, isHot, limit = 50, sort } = req.query
    const where = ['p.is_on_sale = 1']
    const params = []
    if (categoryId) {
      where.push('(p.category_id = ? OR p.category_id IN (SELECT id FROM category WHERE parent_id = ?))')
      params.push(categoryId, categoryId)
    }
    if (keyword) { where.push('p.name LIKE ?'); params.push(`%${keyword}%`) }
    if (isNew) where.push('p.is_new = 1')
    if (isHot) where.push('p.is_hot = 1')
    // 排序白名单，防注入；默认综合（销量优先）
    const orderMap = { sales: 'p.sales DESC', price_asc: 'p.price ASC', price_desc: 'p.price DESC', newest: 'p.id DESC' }
    const orderBy = orderMap[sort] || 'p.sales DESC'
    const sql = `SELECT p.*, c.name AS category_name FROM product p
      LEFT JOIN category c ON c.id = p.category_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY ${orderBy} LIMIT ?`
    params.push(Number(limit))
    const [rows] = await pool.query(sql, params)
    ok(res, rows)
  } catch (e) { next(e) }
})

// 按 ID 批量取商品（收藏/浏览历史页用），保持传入顺序，仅返回在售商品
app.get('/api/products/batch', async (req, res, next) => {
  try {
    const ids = String(req.query.ids || '').split(',').map(Number).filter(n => Number.isInteger(n) && n > 0).slice(0, 50)
    if (!ids.length) return ok(res, [])
    const [rows] = await pool.query('SELECT * FROM product WHERE id IN (?) AND is_on_sale = 1', [ids])
    const map = new Map(rows.map(r => [r.id, r]))
    ok(res, ids.map(id => map.get(id)).filter(Boolean))
  } catch (e) { next(e) }
})

// 商品详情 + 相册
app.get('/api/products/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT p.*, c.name AS category_name FROM product p LEFT JOIN category c ON c.id = p.category_id WHERE p.id = ? AND p.is_on_sale = 1',
      [req.params.id]
    )
    if (!rows.length) return res.status(404).json({ code: 404, message: '商品不存在或已下架' })
    const [images] = await pool.query('SELECT url FROM product_image WHERE product_id = ? ORDER BY sort', [req.params.id])
    const [skus] = await pool.query(
      'SELECT id, sku_code AS skuCode, specs, price, stock, image, status FROM product_sku WHERE product_id = ? AND status = 1 ORDER BY id',
      [req.params.id]
    )
    const specGroups = parseSpecGroups(rows[0].specs)
    ok(res, { ...rows[0], album: images.map(i => i.url), skus, specGroups })
  } catch (e) { next(e) }
})

// 商品评价（公开）：列表 + 均分/总数
app.get('/api/products/:id/reviews', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.id, r.rating, r.content, r.reply, r.created_at, u.nickname, u.avatar
       FROM review r LEFT JOIN user u ON u.id = r.user_id
       WHERE r.product_id = ? AND r.status = 1 ORDER BY r.id DESC LIMIT 20`,
      [req.params.id]
    )
    const [stats] = await pool.query(
      'SELECT COUNT(*) AS count, AVG(rating) AS avg FROM review WHERE product_id = ? AND status = 1',
      [req.params.id]
    )
    ok(res, { list: rows, count: stats[0].count, avg: Number(stats[0].avg || 0) })
  } catch (e) { next(e) }
})

// 首页轮播图（公开）：仅返回已上线，按 sort 倒序
app.get('/api/banners', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, image, title, link, sort FROM banner WHERE status = 1 ORDER BY sort DESC, id DESC'
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

// 认证：管理员登录 / 用户注册登录 / 当前用户信息
app.use('/api/auth', authRouter)
// 购物车 / 订单 / 上传 / 统计 / 后台管理
app.use('/api/cart', cartRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/upload', uploadRouter)
app.use('/api/stats', statsRouter)
app.use('/api/admin', adminRouter)
app.use('/api/messages', messagesRouter)
app.use('/api/reviews', reviewsRouter)
app.use('/api/addresses', addressesRouter)
app.use('/api/coupons', couponsRouter)
app.use('/api/checkin', checkinRouter)
app.use('/api/wallet', walletRouter)
app.use('/api/seckill', seckillRouter)

app.use('/uploads', express.static(config.uploadRoot))

app.use((req, res) => res.status(404).json({ code: 404, message: '接口不存在' }))
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ code: 500, message: '服务器内部错误' })
})

app.listen(config.port, () => {
  console.log(`[server] http://localhost:${config.port}`)
})
