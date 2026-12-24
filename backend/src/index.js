import express from 'express'
import cors from 'cors'
import jwt from 'jsonwebtoken'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { pool } from './db.js'
import { config } from './config.js'
import { parseSpecGroups } from './utils/sku.js'
import authRouter from './routes/auth.js'
import cartRouter from './routes/cart.js'
import ordersRouter from './routes/orders.js'
import uploadRouter from './routes/upload.js'
import statsRouter from './routes/stats.js'
import analyticsRouter from './routes/analytics.js'
import adminRouter from './routes/admin.js'
import messagesRouter from './routes/messages.js'
import reviewsRouter from './routes/reviews.js'
import addressesRouter from './routes/addresses.js'
import couponsRouter from './routes/coupons.js'
import checkinRouter from './routes/checkin.js'
import walletRouter from './routes/wallet.js'
import seckillRouter from './routes/seckill.js'
import notificationsRouter from './routes/notifications.js'
import mediaRouter from './routes/media.js'

const app = express()
app.use(cors(config.corsOrigin ? { origin: config.corsOrigin } : undefined))
app.use(express.json())

// 用户访问次数统计（后台首页图表数据源）
app.use((req, res, next) => {
  if (req.method === 'GET' && req.path.startsWith('/api/') && req.path !== '/api/health') {
    pool.query('INSERT INTO visit_log (path) VALUES (?)', [req.path]).catch(() => {})
  }
  next()
})

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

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
    const { categoryId, categoryIds, keyword, isNew, isHot, sort,
      priceMin, priceMax, brand, brands, inStock, limit = 50, page, pageSize = 20 } = req.query
    const where = ['p.is_on_sale = 1']
    const params = []
    if (categoryId) {
      where.push('(p.category_id = ? OR p.category_id IN (SELECT id FROM category WHERE parent_id = ?))')
      params.push(categoryId, categoryId)
    }
    if (categoryIds) {
      const ids = String(categoryIds).split(',').map(Number).filter(n => n > 0)
      if (ids.length) { where.push('p.category_id IN (?)'); params.push(ids) }
    }
    if (brands) {
      const bs = String(brands).split(',').map(s => s.trim()).filter(Boolean)
      if (bs.length) { where.push('p.brand IN (?)'); params.push(bs) }
    }
    if (keyword) { where.push('p.name LIKE ?'); params.push(`%${keyword}%`) }
    if (isNew) where.push('p.is_new = 1')
    if (isHot) where.push('p.is_hot = 1')
    if (priceMin !== undefined && priceMin !== '' && Number.isFinite(Number(priceMin))) {
      where.push('p.price >= ?'); params.push(Number(priceMin))
    }
    if (priceMax !== undefined && priceMax !== '' && Number.isFinite(Number(priceMax))) {
      where.push('p.price <= ?'); params.push(Number(priceMax))
    }
    if (brand) { where.push('p.brand = ?'); params.push(brand) }
    if (inStock === '1') where.push('p.stock > 0')
    // 排序白名单，防注入；默认综合（销量优先）
    const orderMap = { sales: 'p.sales DESC', price_asc: 'p.price ASC', price_desc: 'p.price DESC', newest: 'p.id DESC' }
    const orderBy = orderMap[sort] || 'p.sales DESC'
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : ''

    // 分页模式：返回 { list, total, page, pageSize, hasMore }
    if (page) {
      const ps = Math.min(Math.max(Number(pageSize) || 20, 1), 100)
      const pg = Math.max(Number(page) || 1, 1)
      const [[{ c: total }]] = await pool.query(
        `SELECT COUNT(*) AS c FROM product p LEFT JOIN category c ON c.id = p.category_id ${whereSql}`, params
      )
      const offset = (pg - 1) * ps
      const [rows] = await pool.query(
        `SELECT p.*, c.name AS category_name FROM product p LEFT JOIN category c ON c.id = p.category_id ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
        [...params, ps, offset]
      )
      return ok(res, { list: rows, total, page: pg, pageSize: ps, hasMore: offset + rows.length < total })
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100)
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name FROM product p LEFT JOIN category c ON c.id = p.category_id ${whereSql} ORDER BY ${orderBy} LIMIT ?`,
      [...params, safeLimit]
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

// 筛选面板所需选项：分类树 + 品牌列表
app.get('/api/products/filters', async (req, res, next) => {
  try {
    const [cats] = await pool.query('SELECT id, name, parent_id FROM category ORDER BY parent_id, id')
    const [brands] = await pool.query("SELECT DISTINCT brand FROM product WHERE brand <> '' AND is_on_sale = 1 ORDER BY brand")
    ok(res, { categories: cats, brands: brands.map(b => b.brand) })
  } catch (e) { next(e) }
})

// 品牌馆：聚合查询每个品牌的商品数 + 排序
app.get('/api/brands', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT brand, COUNT(*) AS productCount, SUM(sales) AS salesTotal
       FROM product WHERE brand <> '' AND is_on_sale = 1
       GROUP BY brand ORDER BY productCount DESC, salesTotal DESC`
    )
    const ICONS = {
      '潮流女装': '👗', '美妆护肤': '💄', '生鲜果蔬': '🥬', '品质手表': '⌚',
      '珠宝配饰': '💎', '手机数码': '📱', '日用百货': '🧴', '户外运动': '🎒',
      '休闲零食': '🍿', '饮料汽水': '🥤'
    }
    const STORIES = {
      '潮流女装': '专注都市白领女性穿搭，每季上新 50+ 款，品质面料、精致剪裁。',
      '美妆护肤': '精选全球口碑美妆，正品保证，假一赔十。',
      '生鲜果蔬': '产地直采，24 小时冷链配送，新鲜到家。',
      '品质手表': '瑞士机芯、日本品牌，支持全国联保。',
      '珠宝配饰': '925 银饰、天然水晶，每一件都是独特的小确幸。',
      '手机数码': '正品行货、全网最低，碎屏无忧服务。',
      '日用百货': '家居好物一站购，性价比之选。',
      '户外运动': '专业装备，硬核品质，陪你征服每一座山。',
      '休闲零食': '网红零食、童年味道，嘴馋必备。',
      '饮料汽水': '冰镇一下，快乐一夏！'
    }
    const list = rows.map(r => ({
      name: r.brand,
      icon: ICONS[r.brand] || '🏷️',
      productCount: r.productCount,
      salesTotal: Number(r.salesTotal || 0),
      story: STORIES[r.brand] || `${r.brand}：品质之选`
    }))
    ok(res, { list, total: list.length })
  } catch (e) { next(e) }
})

// 商品问答（问大家）
app.get('/api/products/:id/qa', async (req, res, next) => {
  try {
    const { limit = 20 } = req.query
    const [list] = await pool.query(
      `SELECT q.id, q.question, q.answer, q.answer_by, q.is_answered, q.created_at, q.answered_at,
        u.nickname AS asker_name
       FROM product_qa q LEFT JOIN user u ON u.id = q.user_id
       WHERE q.product_id = ? ORDER BY q.is_answered DESC, q.id DESC LIMIT ?`,
      [req.params.id, Math.min(Number(limit) || 20, 50)]
    )
    if (list.length) {
      const ids = list.map(q => q.id)
      const [replies] = await pool.query(
        `SELECT r.id, r.qa_id, r.parent_id, r.reply_to_name, r.content, r.created_at,
          COALESCE(NULLIF(u.nickname, ''), '匿名买家') AS author_name
         FROM product_qa_reply r LEFT JOIN user u ON u.id = r.user_id
         WHERE r.qa_id IN (?) ORDER BY r.id ASC`,
        [ids]
      )
      const byQa = new Map()
      for (const r of replies) {
        if (!byQa.has(r.qa_id)) byQa.set(r.qa_id, [])
        byQa.get(r.qa_id).push(r)
      }
      for (const q of list) {
        q.replies = byQa.get(q.id) || []
        q.reply_count = q.replies.length
      }
    }
    ok(res, { list })
  } catch (e) { next(e) }
})

app.post('/api/products/:id/qa', async (req, res, next) => {
  try {
    const productId = Number(req.params.id)
    if (!Number.isInteger(productId) || productId < 1) {
      return res.status(400).json({ code: 400, message: '商品参数错误' })
    }
    const [prods] = await pool.query('SELECT id FROM product WHERE id = ? AND is_on_sale = 1', [productId])
    if (!prods.length) {
      return res.status(404).json({ code: 404, message: '商品不存在或已下架' })
    }
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    let userId = null
    if (token) {
      try {
        const decoded = jwt.verify(token, config.jwtSecret)
        userId = decoded.role === 'user' && decoded.type !== 'refresh' ? decoded.id : null
      } catch {}
    }
    const { question } = req.body || {}
    if (!question || String(question).trim().length < 3) {
      return res.status(400).json({ code: 400, message: '问题至少 3 个字' })
    }
    const [r] = await pool.query(
      'INSERT INTO product_qa (product_id, user_id, question) VALUES (?, ?, ?)',
      [productId, userId, String(question).trim().slice(0, 500)]
    )
    // 50% 概率自动给一个"模拟已购买家"的回答，丰富问答体验
    if (Math.random() > 0.5) {
      const ANSWERS = [
        '很好穿，面料柔软透气，版型也很利落，日常搭配很省心。',
        '买过同款，做工细致，颜色和图片基本一致，很推荐。',
        '版型宽松不挑人，上身显精神，这个价格很值。',
        '面料舒服，洗后也不容易变形，通勤休闲都合适。',
        '包装和物流都很用心，收到就能穿，整体体验很好。',
        '细节做得不错，走线整齐，质感比预期还好。'
      ]
      const NICKS = ['已购买家 小美', '已购买家 阿杰', '已购买家 小王', '已购买家 静静']
      const answer = ANSWERS[Math.floor(Math.random() * ANSWERS.length)]
      const nick = NICKS[Math.floor(Math.random() * NICKS.length)]
      await pool.query(
        'UPDATE product_qa SET answer = ?, answer_by = ?, is_answered = 1, answered_at = NOW() WHERE id = ?',
        [answer, nick, r.insertId]
      )
    }
    ok(res, { id: r.insertId })
  } catch (e) { next(e) }
})

// 回复问大家里的某条回答，或回复某一条回复
app.post('/api/products/:id/qa/:qaId/replies', async (req, res, next) => {
  try {
    const { content, parentId, target } = req.body || {}
    const text = String(content || '').trim()
    if (text.length < 2) return fail(res, '回复至少 2 个字')
    if (text.length > 200) return fail(res, '回复最多 200 个字')

    const [[qa]] = await pool.query(
      `SELECT q.id, q.is_answered, q.answer_by, COALESCE(NULLIF(u.nickname, ''), '匿名买家') AS asker_name
       FROM product_qa q LEFT JOIN user u ON u.id = q.user_id
       WHERE q.id = ? AND q.product_id = ?`,
      [req.params.qaId, req.params.id]
    )
    if (!qa) return fail(res, '问题不存在', 404)

    // 回复对象：一条回复（parentId）／提问人（target=question）／回答本身（回答人昵称）
    let parent = null
    let replyToName = ''
    if (parentId) {
      const [[row]] = await pool.query(
        `SELECT r.id, r.qa_id, COALESCE(NULLIF(u.nickname, ''), '匿名买家') AS author_name
         FROM product_qa_reply r LEFT JOIN user u ON u.id = r.user_id
         WHERE r.id = ?`,
        [Number(parentId)]
      )
      if (!row || Number(row.qa_id) !== Number(qa.id)) return fail(res, '被回复的内容不存在', 404)
      parent = row
      replyToName = row.author_name
    } else if (target === 'question') {
      replyToName = String(qa.asker_name || '这位买家').slice(0, 50)
    } else if (Number(qa.is_answered)) {
      replyToName = String(qa.answer_by || '这位买家').slice(0, 50)
    }

    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    let userId = null
    if (token) {
      try {
        const decoded = jwt.verify(token, config.jwtSecret)
        userId = decoded.role === 'user' ? decoded.id : null
      } catch {}
    }

    let author = '热心买家'
    if (userId) {
      const [[u]] = await pool.query('SELECT nickname FROM user WHERE id = ?', [userId])
      author = String(u?.nickname || '').trim().slice(0, 20) || author
    }

    // 还没人回答的问题：这条回复直接作为首个回答
    if (!Number(qa.is_answered)) {
      await pool.query(
        'UPDATE product_qa SET answer = ?, answer_by = ?, is_answered = 1, answered_at = NOW() WHERE id = ?',
        [text, author, qa.id]
      )
      return ok(res, { answered: true, id: qa.id })
    }

    const [r] = await pool.query(
      'INSERT INTO product_qa_reply (qa_id, user_id, parent_id, reply_to_name, content) VALUES (?, ?, ?, ?, ?)',
      [qa.id, userId, parent ? parent.id : null, replyToName.slice(0, 50), text]
    )
    const [[reply]] = await pool.query(
      `SELECT r.id, r.qa_id, r.parent_id, r.reply_to_name, r.content, r.created_at,
        COALESCE(NULLIF(u.nickname, ''), '匿名买家') AS author_name
       FROM product_qa_reply r LEFT JOIN user u ON u.id = r.user_id
       WHERE r.id = ?`,
      [r.insertId]
    )
    ok(res, reply)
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
      `SELECT r.id, r.rating, r.content, r.images, r.likes, r.is_essence, r.reply, r.created_at, u.nickname, u.avatar
       FROM review r LEFT JOIN user u ON u.id = r.user_id
       WHERE r.product_id = ? AND r.status = 1 ORDER BY r.is_essence DESC, r.id DESC LIMIT 20`,
      [req.params.id]
    )
    const [stats] = await pool.query(
      'SELECT COUNT(*) AS count, AVG(rating) AS avg FROM review WHERE product_id = ? AND status = 1',
      [req.params.id]
    )
    ok(res, { list: rows, count: stats[0].count, avg: Number(stats[0].avg || 0) })
  } catch (e) { next(e) }
})

// 评价点赞（公开）：likes +1，前端按设备去重
app.post('/api/reviews/:id/like', async (req, res, next) => {
  try {
    const [r] = await pool.query('UPDATE review SET likes = likes + 1 WHERE id = ? AND status = 1', [Number(req.params.id)])
    if (!r.affectedRows) return fail(res, '评价不存在', 404)
    const [[row]] = await pool.query('SELECT likes FROM review WHERE id = ?', [Number(req.params.id)])
    ok(res, { id: Number(req.params.id), likes: row.likes })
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

// 资讯 / 攻略文章列表（公开）：仅已发布，支持分类筛选与分页
app.get('/api/articles', async (req, res, next) => {
  try {
    const { category, keyword, page, pageSize = 10 } = req.query
    const where = ['status = 1'], params = []
    if (category) { where.push('category = ?'); params.push(category) }
    if (keyword) { where.push('(title LIKE ? OR summary LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`) }
    const ws = 'WHERE ' + where.join(' AND ')
    if (page) {
      const ps = Math.min(Math.max(Number(pageSize) || 10, 1), 50)
      const pg = Math.max(Number(page) || 1, 1)
      const [[{ c: total }]] = await pool.query(`SELECT COUNT(*) c FROM article ${ws}`, params)
      const [list] = await pool.query(
        `SELECT id, title, cover, summary, category, author, views, created_at FROM article ${ws} ORDER BY sort DESC, id DESC LIMIT ? OFFSET ?`,
        [...params, ps, (pg - 1) * ps]
      )
      return ok(res, { list, total, page: pg, pageSize: ps, hasMore: (pg - 1) * ps + list.length < total })
    }
    const [rows] = await pool.query(
      `SELECT id, title, cover, summary, category, author, views, created_at FROM article ${ws} ORDER BY sort DESC, id DESC LIMIT 50`, params
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

// 文章详情（公开）：浏览量 +1，返回关联商品
app.get('/api/articles/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM article WHERE id = ? AND status = 1', [req.params.id])
    if (!rows.length) return res.status(404).json({ code: 404, message: '文章不存在或已下线' })
    const art = rows[0]
    await pool.query('UPDATE article SET views = views + 1 WHERE id = ?', [art.id])
    art.views = (art.views || 0) + 1
    const ids = String(art.related_product_ids || '').split(',').map(Number).filter(n => n > 0)
    let relatedProducts = []
    if (ids.length) {
      const [ps] = await pool.query('SELECT * FROM product WHERE id IN (?) AND is_on_sale = 1', [ids])
      const map = new Map(ps.map(p => [p.id, p]))
      relatedProducts = ids.map(id => map.get(id)).filter(Boolean)
    }
    ok(res, { ...art, relatedProducts })
  } catch (e) { next(e) }
})

// 专题 / 活动列表（公开）
app.get('/api/topics', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, title, subtitle, cover, rule, skin, sort FROM topic WHERE status = 1 ORDER BY sort DESC, id DESC'
    )
    ok(res, rows)
  } catch (e) { next(e) }
})

// 专题详情（公开）：返回聚合商品
app.get('/api/topics/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM topic WHERE id = ? AND status = 1', [req.params.id])
    if (!rows.length) return res.status(404).json({ code: 404, message: '专题不存在或已下线' })
    const t = rows[0]
    const ids = String(t.product_ids || '').split(',').map(Number).filter(n => n > 0)
    let products = []
    if (ids.length) {
      const [ps] = await pool.query('SELECT * FROM product WHERE id IN (?) AND is_on_sale = 1', [ids])
      const map = new Map(ps.map(p => [p.id, p]))
      products = ids.map(id => map.get(id)).filter(Boolean)
    }
    ok(res, { ...t, products })
  } catch (e) { next(e) }
})

app.get('/api/recommend', async (req, res, next) => {
  try {
    const viewedIds = String(req.query.viewedIds || '').split(',').map(Number).filter(n => n > 0)
    const excludeIds = String(req.query.excludeIds || '').split(',').map(Number).filter(n => n > 0)
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 30)

    // 可选鉴权：登录用户合并其购买过的商品类目
    let userId = null
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (token) {
      try {
        const decoded = jwt.verify(token, config.jwtSecret)
        if (decoded.role === 'user' && decoded.type !== 'refresh') userId = decoded.id
      } catch { /* 忽略无效 token */ }
    }

    const signalCats = new Set()
    if (viewedIds.length) {
      const [vrows] = await pool.query('SELECT DISTINCT category_id FROM product WHERE id IN (?)', [viewedIds])
      vrows.forEach(r => r.category_id && signalCats.add(r.category_id))
    }
    if (userId) {
      const [prows] = await pool.query(
        `SELECT DISTINCT p.category_id AS cid FROM order_item oi
         JOIN product p ON p.id = oi.product_id JOIN orders o ON o.id = oi.order_id WHERE o.user_id = ?`,
        [userId]
      )
      prows.forEach(r => r.cid && signalCats.add(r.cid))
    }

    const exclude = new Set([...viewedIds, ...excludeIds])
    if (userId) {
      const [bought] = await pool.query(
        `SELECT DISTINCT oi.product_id FROM order_item oi JOIN orders o ON o.id = oi.order_id WHERE o.user_id = ?`, [userId]
      )
      bought.forEach(r => exclude.add(r.product_id))
    }
    const excludeArr = [...exclude]

    let list = []
    if (signalCats.size) {
      let sql = `SELECT p.*, c.name AS category_name FROM product p
        LEFT JOIN category c ON c.id = p.category_id WHERE p.is_on_sale = 1 AND p.category_id IN (?)`
      const p = [[...signalCats]]
      if (excludeArr.length) { sql += ' AND p.id NOT IN (?)'; p.push(excludeArr) }
      sql += ' ORDER BY p.sales DESC, p.id DESC LIMIT ?'
      p.push(limit)
      const [rows] = await pool.query(sql, p)
      list = rows
    }

    // 不足则用热销补齐，保证始终有内容
    if (list.length < limit) {
      const have = new Set(list.map(p => p.id))
      const [rows] = await pool.query(
        `SELECT p.*, c.name AS category_name FROM product p
         LEFT JOIN category c ON c.id = p.category_id WHERE p.is_on_sale = 1 ORDER BY p.sales DESC, p.id DESC LIMIT ?`,
        [limit * 2]
      )
      for (const r of rows) {
        if (list.length >= limit) break
        if (!have.has(r.id)) { list.push(r); have.add(r.id) }
      }
    }
    ok(res, list)
  } catch (e) { next(e) }
})

// 认证：管理员登录 / 用户注册登录 / 当前用户信息
app.use('/api/auth', authRouter)
// 购物车 / 订单 / 上传 / 统计 / 后台管理
app.use('/api/cart', cartRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/upload', uploadRouter)
app.use('/api/stats', statsRouter)
app.use('/api/analytics', analyticsRouter)
app.use('/api/admin/media', mediaRouter)
app.use('/api/admin', adminRouter)
app.use('/api/messages', messagesRouter)
app.use('/api/reviews', reviewsRouter)
app.use('/api/addresses', addressesRouter)
app.use('/api/coupons', couponsRouter)
app.use('/api/checkin', checkinRouter)
app.use('/api/wallet', walletRouter)
app.use('/api/seckill', seckillRouter)
app.use('/api/notifications', notificationsRouter)

app.use('/uploads', express.static(config.uploadRoot))

// ===== 前后端合并：serve 前端 dist =====
const __dirname = path.dirname(fileURLToPath(import.meta.url))
// 找前端静态目录：开发模式下是项目根的 frontend/dist，部署模式下前端直接在 cwd
const candidateDirs = [
  path.resolve(process.cwd(), 'public'),                // 部署：dist/public 存放前端构建产物
  path.resolve(__dirname, '../../frontend/dist'),       // 开发：backend/src → frontend/dist
  path.resolve(__dirname, '../../micro-mall/dist'),     // 兼容旧目录名
  path.resolve(process.cwd(), 'frontend-dist'),         // 部署：cwd/frontend-dist
].filter(d => fs.existsSync(d) && fs.existsSync(path.join(d, 'index.html')))
const distDir = candidateDirs.find(d => fs.existsSync(d))
if (distDir) {
  app.use(express.static(distDir))
  // SPA fallback
  app.get(/^\/(?!api|uploads|$|assets|images|audio|videos|manifest|sw\.js|icon\.svg|favicon).*/, (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'))
  })
  console.log(`[server] 前端静态托管: ${distDir}`)
} else {
  console.warn('[server] 未找到前端 dist，跳过静态托管')
}
// ===== 结束前后端合并 =====

app.use((req, res) => res.status(404).json({ code: 404, message: '接口不存在' }))
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ code: 500, message: '服务器内部错误' })
})

app.listen(config.port, '0.0.0.0', () => {
  console.log(`[server] http://0.0.0.0:${config.port}`)
})
