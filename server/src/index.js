import express from 'express'
import cors from 'cors'
import { pool } from './db.js'
import { config } from './config.js'
import authRouter from './routes/auth.js'
import cartRouter from './routes/cart.js'
import ordersRouter from './routes/orders.js'
import uploadRouter from './routes/upload.js'
import statsRouter from './routes/stats.js'
import adminRouter from './routes/admin.js'
import messagesRouter from './routes/messages.js'
import reviewsRouter from './routes/reviews.js'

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

// 商品列表：支持分类/关键词/上新/热销筛选
app.get('/api/products', async (req, res, next) => {
  try {
    const { categoryId, keyword, isNew, isHot, limit = 50 } = req.query
    const where = []
    const params = []
    if (categoryId) {
      where.push('(p.category_id = ? OR p.category_id IN (SELECT id FROM category WHERE parent_id = ?))')
      params.push(categoryId, categoryId)
    }
    if (keyword) { where.push('p.name LIKE ?'); params.push(`%${keyword}%`) }
    if (isNew) where.push('p.is_new = 1')
    if (isHot) where.push('p.is_hot = 1')
    const sql = `SELECT p.*, c.name AS category_name FROM product p
      LEFT JOIN category c ON c.id = p.category_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY p.sales DESC LIMIT ?`
    params.push(Number(limit))
    const [rows] = await pool.query(sql, params)
    ok(res, rows)
  } catch (e) { next(e) }
})

// 商品详情 + 相册
app.get('/api/products/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT p.*, c.name AS category_name FROM product p LEFT JOIN category c ON c.id = p.category_id WHERE p.id = ?',
      [req.params.id]
    )
    if (!rows.length) return res.status(404).json({ code: 404, message: '商品不存在' })
    const [images] = await pool.query('SELECT url FROM product_image WHERE product_id = ? ORDER BY sort', [req.params.id])
    ok(res, { ...rows[0], album: images.map(i => i.url) })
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

app.use('/uploads', express.static(config.uploadRoot))

app.use((req, res) => res.status(404).json({ code: 404, message: '接口不存在' }))
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ code: 500, message: '服务器内部错误' })
})

app.listen(config.port, () => {
  console.log(`[server] http://localhost:${config.port}`)
})
