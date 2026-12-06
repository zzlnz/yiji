import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from '../../src/db.js'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const OUT = path.join(ROOT, 'artifacts/report/analytics.json')

const q = async (sql, params = []) => (await pool.query(sql, params))[0]

const groups = [
  { key: 'content', name: '商品与内容', tables: ['category', 'product', 'product_image', 'product_sku', 'article', 'topic', 'banner', 'product_qa', 'product_qa_reply'] },
  { key: 'trade', name: '交易与售后', tables: ['cart_item', 'orders', 'order_item', 'invoice', 'after_sale', 'review', 'address'] },
  { key: 'growth', name: '营销与会员', tables: ['coupon', 'user_coupon', 'seckill', 'check_in', 'lottery_log', 'wallet', 'wallet_log', 'points_log'] },
  { key: 'service', name: '用户与客服', tables: ['user', 'message_group', 'chat_record', 'quick_reply', 'notification'] },
  { key: 'system', name: '系统与统计', tables: ['admin_user', 'admin_log', 'visit_log'] }
]

for (const g of groups) {
  for (const t of g.tables) {
    const r = await q(`SELECT COUNT(*) AS c FROM \`${t}\``)
    g[t] = Number(r[0].c)
  }
}

const overview = (await q(`SELECT
  (SELECT COUNT(*) FROM product) AS productCount,
  (SELECT COUNT(*) FROM category) AS categoryCount,
  (SELECT COUNT(*) FROM product_sku) AS skuCount,
  (SELECT COUNT(*) FROM user) AS userCount,
  (SELECT COUNT(*) FROM orders) AS orderCount,
  (SELECT COUNT(*) FROM visit_log) AS visitCount`))[0]

const status = await q(`SELECT status, COUNT(*) AS c, SUM(total_amount) AS amount, ROUND(AVG(total_amount),2) AS avgAmount
  FROM orders GROUP BY status ORDER BY c DESC`)

const monthly = await q(`SELECT DATE_FORMAT(created_at,'%Y-%m') AS month, COUNT(*) AS count, SUM(total_amount) AS amount
  FROM orders WHERE status <> 'cancelled' GROUP BY month ORDER BY month`)

const amountBands = await q(`SELECT CASE
    WHEN total_amount < 500 THEN '<500'
    WHEN total_amount < 800 THEN '500-799'
    WHEN total_amount < 1000 THEN '800-999'
    WHEN total_amount < 1200 THEN '1000-1199'
    ELSE '1200+'
  END AS band, COUNT(*) AS count, SUM(total_amount) AS amount
  FROM orders WHERE status <> 'cancelled' GROUP BY band ORDER BY MIN(total_amount)`)

const categories = await q(`SELECT pc.name, COUNT(DISTINCT p.id) AS products,
    COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity ELSE 0 END),0) AS sold,
    COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.price*oi.quantity ELSE 0 END),0) AS sales
  FROM category pc
  LEFT JOIN category cc ON cc.parent_id = pc.id
  LEFT JOIN product p ON p.category_id = cc.id
  LEFT JOIN order_item oi ON oi.product_id = p.id
  LEFT JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled'
  WHERE pc.level = 1 GROUP BY pc.id, pc.name ORDER BY sales DESC`)

const categoryTree = await q(`SELECT id, name, parent_id FROM category ORDER BY parent_id, sort, id`)

const categoryProducts = await q(`SELECT c.id, COUNT(p.id) AS products FROM category c LEFT JOIN product p ON p.category_id = c.id GROUP BY c.id, c.name ORDER BY c.id`)

const priceBands = await q(`SELECT CASE
    WHEN price < 300 THEN '<300'
    WHEN price < 600 THEN '300-599'
    WHEN price < 900 THEN '600-899'
    WHEN price < 1200 THEN '900-1199'
    ELSE '1200+'
  END AS band, COUNT(*) AS count
  FROM product WHERE is_on_sale = 1 GROUP BY band ORDER BY MIN(price)`)

const stock = (await q(`SELECT
  SUM(stock = 0) AS zero,
  SUM(stock > 0 AND stock < 10) AS low,
  SUM(stock >= 10 AND stock < 20) AS mid,
  SUM(stock >= 20) AS high,
  COUNT(*) AS total FROM product_sku`))[0]

const zeroSizes = await q(`SELECT COALESCE(JSON_UNQUOTE(JSON_EXTRACT(specs,'$[1].value')),'无尺码') AS size, COUNT(*) AS count
  FROM product_sku WHERE stock = 0 GROUP BY size ORDER BY count DESC`)

const brands = await q(`SELECT brand, COUNT(*) AS count, MIN(price) AS minPrice, MAX(price) AS maxPrice
  FROM product WHERE is_on_sale = 1 GROUP BY brand ORDER BY count DESC, brand`)

const reviews = await q(`SELECT rating, COUNT(*) AS count FROM review GROUP BY rating ORDER BY rating`)

const coupons = (await q(`SELECT COUNT(*) AS total, SUM(status='unused') AS unused, SUM(status='used') AS used FROM user_coupon`))[0]
const couponTemplates = await q(`SELECT type, COUNT(*) AS count FROM coupon GROUP BY type ORDER BY count DESC`)
const qa = (await q(`SELECT COUNT(*) AS total, SUM(is_answered=1) AS answered FROM product_qa`))[0]
const replies = (await q(`SELECT COUNT(*) AS total FROM product_qa_reply`))[0]
const checkins = (await q(`SELECT COUNT(*) AS total, COUNT(DISTINCT user_id) AS users FROM check_in`))[0]
const testWallet = (await q(`SELECT balance, points FROM wallet WHERE user_id = 1`))[0]
const notifications = (await q(`SELECT COUNT(*) AS total, SUM(is_read=0) AS unread FROM notification WHERE user_id = 1`))[0]

const data = {
  generatedAt: new Date().toISOString(),
  overview,
  status,
  monthly,
  amountBands,
  categories,
  categoryTree,
  categoryProducts,
  priceBands,
  stock,
  zeroSizes,
  brands,
  reviews,
  coupons,
  couponTemplates,
  qa,
  replies,
  checkins,
  testWallet,
  notifications,
  tableGroups: groups
}

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(data, null, 2))
console.log(`analytics exported to ${OUT}`)
console.log(JSON.stringify({ overview, status, categories, stock, coupons, qa }, null, 2))
await pool.end()
