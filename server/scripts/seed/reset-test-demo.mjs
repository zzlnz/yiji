// 重置前台演示账号 test 的全部交易类数据，并写入一套时间自洽的演示数据。
// 覆盖：地址、钱包/积分、优惠券、购物车、订单、订单商品、评价、售后、发票、通知、签到、抽奖、客服会话。
// 保留：商品/分类/专题等公共数据，以及 test 发过的商品问答（属于商品内容，不随账号交易数据清空）。
// 用法：node scripts/seed/reset-test-demo.mjs
// 预检：node scripts/seed/reset-test-demo.mjs --dry-run
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
import { config } from '../../src/config.js'

const db = await mysql.createConnection({ ...config.db })
const dryRun = process.argv.includes('--dry-run')
const DAY = 24 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000
const MINUTE = 60 * 1000
const pad = n => String(n).padStart(2, '0')
const fmt = d =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
const dateOnly = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const daysAgo = n => new Date(Date.now() - n * DAY)
const hoursAgo = n => new Date(Date.now() - n * HOUR)
const minutesAgo = n => new Date(Date.now() - n * MINUTE)
const addDays = (d, n) => new Date(d.getTime() + n * DAY)
const addHours = (d, n) => new Date(d.getTime() + n * HOUR)
const addMinutes = (d, n) => new Date(d.getTime() + n * MINUTE)
const money = n => Number(n).toFixed(2)

const now = new Date()
const [userRows] = await db.query('SELECT id, username FROM user WHERE username = ?', ['test'])
const userId = userRows[0]?.id

const countFor = async (table, id) => {
  if (!id) return 0
  const [[row]] = await db.query(`SELECT COUNT(*) AS c FROM ${table} WHERE user_id = ?`, [id])
  return Number(row.c)
}
const counts = async id => {
  const result = {}
  for (const table of ['address', 'wallet', 'user_coupon', 'cart_item', 'orders', 'review', 'after_sale', 'invoice', 'notification', 'check_in', 'lottery_log', 'wallet_log', 'points_log', 'chat_record']) {
    result[table] = await countFor(table, id)
  }
  return result
}

if (dryRun) {
  console.log('[reset-test] 预检模式，不写数据库')
  console.log('[reset-test] 当前 test 账号:', userId ? `id=${userId}` : '不存在，将创建')
  if (userId) console.log('[reset-test] 当前数据:', await counts(userId))
  console.log('[reset-test] 计划写入：8 单（3 已完成 / 1 待评价 / 1 待收货 / 1 待付款 / 1 已取消 / 1 售后中）、4 条评价、1 条售后、1 张发票、2 个地址、4 张未使用券、3 件购物车、4 条通知')
  await db.end()
  process.exit(0)
}

const hash = bcrypt.hashSync('123456', 10)
await db.beginTransaction()
try {
  let uid = userId
  if (uid) {
    await db.query(
      `UPDATE user SET password_hash = ?, nickname = ?, avatar = ?, phone = ?, status = 1, login_place = ? WHERE id = ?`,
      [hash, '王女士', '/images/avatars/test.svg', '13800138000', '东莞', uid]
    )
    console.log(`[reset-test] 复用 test 账号 id=${uid}`)
  } else {
    const [r] = await db.query(
      `INSERT INTO user (username, password_hash, nickname, avatar, phone, status, login_place)
       VALUES ('test', ?, '王女士', '/images/avatars/test.svg', '13800138000', 1, '东莞')`,
      [hash]
    )
    uid = r.insertId
    console.log(`[reset-test] 新建 test 账号 id=${uid}`)
  }

  // 1. 清空该账号的交易类数据（不动其他账号）
  const [oldOrders] = await db.query('SELECT id FROM orders WHERE user_id = ?', [uid])
  const oldOrderIds = oldOrders.map(o => o.id)
  if (oldOrderIds.length) {
    await db.query('DELETE FROM review WHERE order_id IN (?) OR user_id = ?', [oldOrderIds, uid])
    await db.query('DELETE FROM invoice WHERE order_id IN (?) OR user_id = ?', [oldOrderIds, uid])
    await db.query('DELETE FROM after_sale WHERE order_id IN (?) OR user_id = ?', [oldOrderIds, uid])
    await db.query('DELETE FROM order_item WHERE order_id IN (?)', [oldOrderIds])
    await db.query('DELETE FROM orders WHERE id IN (?)', [oldOrderIds])
  } else {
    await db.query('DELETE FROM review WHERE user_id = ?', [uid])
    await db.query('DELETE FROM invoice WHERE user_id = ?', [uid])
    await db.query('DELETE FROM after_sale WHERE user_id = ?', [uid])
  }
  for (const table of ['cart_item', 'user_coupon', 'wallet_log', 'points_log', 'check_in', 'lottery_log', 'notification', 'chat_record', 'address', 'wallet']) {
    await db.query(`DELETE FROM ${table} WHERE user_id = ?`, [uid])
  }
  console.log(`[reset-test] 已清理旧订单 ${oldOrderIds.length} 单及账号关联数据`)

  // 2. 地址
  const addressDetail = '广东省东莞市大学路 1 号'
  const secondAddress = '广东省深圳市南山区科苑南路 2666 号 2 栋 1801'
  await db.query(
    `INSERT INTO address (user_id, receiver, phone, detail, is_default, created_at)
     VALUES (?, ?, ?, ?, 1, ?), (?, ?, ?, ?, 0, ?)`,
    [uid, '王女士', '13800138000', addressDetail, fmt(daysAgo(70)), uid, '王女士', '13800138000', secondAddress, fmt(daysAgo(35))]
  )

  // 3. 钱包（积分数在订单与签到流水生成后回填）
  await db.query(
    `INSERT INTO wallet (user_id, balance, points, total_recharged, created_at) VALUES (?, ?, 0, ?, ?)`,
    [uid, 1280, 1280, fmt(daysAgo(70))]
  )
  await db.query(
    `INSERT INTO wallet_log (user_id, change_amount, balance_after, type, remark, created_at)
     VALUES (?, ?, ?, 'recharge', '微信充值', ?)`,
    [uid, 1280, 1280, fmt(daysAgo(40))]
  )

  // 4. 优惠券：4 张未使用 + 1 张已使用（挂到订单 1）
  const [couponRows] = await db.query('SELECT id, type, amount, discount, min_amount, valid_days FROM coupon WHERE id IN (2, 3, 6, 9)')
  const couponMap = new Map(couponRows.map(c => [c.id, c]))
  if (!couponMap.size) throw new Error('缺少优惠券模板 2/3/6/9')
  const userCouponIds = {}
  const couponPlan = [
    { key: 'c2', templateId: 2, receivedDays: 5 },
    { key: 'c3', templateId: 3, receivedDays: 3 },
    { key: 'c6', templateId: 6, receivedDays: 1 },
    { key: 'c9', templateId: 9, receivedDays: 2 },
    { key: 'used_o1', templateId: 2, receivedDays: 66, used: true },
    { key: 'used_o2', templateId: 3, receivedDays: 40, used: true },
    { key: 'used_o3', templateId: 3, receivedDays: 22, used: true },
    { key: 'used_o4', templateId: 6, receivedDays: 10, used: true },
    { key: 'used_o5', templateId: 3, receivedDays: 4, used: true }
  ]
  for (const plan of couponPlan) {
    const c = couponMap.get(plan.templateId)
    if (!c) continue
    const received = daysAgo(plan.receivedDays)
    const expire = addDays(received, Number(c.valid_days) || 7)
    const [r] = await db.query(
      `INSERT INTO user_coupon (user_id, coupon_id, status, received_at, expire_at)
       VALUES (?, ?, ?, ?, ?)`,
      [uid, plan.templateId, plan.used ? 'used' : 'unused', fmt(received), fmt(expire)]
    )
    userCouponIds[plan.key] = { id: r.insertId, template: c }
  }

  // 5. 商品与 SKU（取第一个有库存的 SKU，保证价格与库存一致）
  const [products] = await db.query(
    'SELECT id, name, price, freight, image, category_id FROM product WHERE is_on_sale = 1 ORDER BY id'
  )
  const [skuRows] = await db.query(
    'SELECT id, product_id, specs, price, stock, image FROM product_sku WHERE status = 1 AND stock > 0 ORDER BY id'
  )
  const [galleryRows] = await db.query('SELECT product_id, url FROM product_image ORDER BY product_id, sort, id')
  const productMap = new Map(products.map(p => [p.id, p]))
  const skuMap = new Map()
  for (const sku of skuRows) {
    if (!skuMap.has(sku.product_id)) skuMap.set(sku.product_id, [])
    skuMap.get(sku.product_id).push(sku)
  }
  const galleryMap = new Map()
  for (const row of galleryRows) {
    if (!galleryMap.has(row.product_id)) galleryMap.set(row.product_id, [])
    galleryMap.get(row.product_id).push(row.url)
  }
  const specsText = raw => {
    try {
      const arr = JSON.parse(raw || '[]')
      if (Array.isArray(arr)) return arr.filter(x => x?.name).map(x => `${x.name}: ${x.value}`).join(' / ')
    } catch { /* 旧版纯文本 */ }
    return String(raw || '')
  }
  const pickProduct = productId => {
    const product = productMap.get(Number(productId))
    if (!product) throw new Error(`商品 ${productId} 不存在或已下架`)
    const sku = (skuMap.get(product.id) || [])[0] || null
    return {
      productId: product.id,
      name: product.name,
      image: sku?.image || product.image,
      price: Number(sku?.price || product.price),
      freight: Number(product.freight || 0),
      skuId: sku?.id || 0,
      skuSpecs: sku ? specsText(sku.specs) : '',
      categoryId: product.category_id
    }
  }
  const buildItems = plan => plan.items.map(([pid, qty = 1]) => ({ ...pickProduct(pid), quantity: qty }))

  // 6. 订单计划：时间从早到晚，id 递增，列表默认按 id 倒序展示最新单
  const plan = [
    {
      key: 'o8', status: 'completed', createdAt: daysAgo(80), items: [[21, 1]],
      review: { rating: 5, content: '针织长裙的垂感很好，腰线位置刚好不勒，配短靴和乐福鞋都好看。', images: 0, likes: 8 }
    },
    {
      key: 'o1', status: 'completed', createdAt: daysAgo(62), items: [[1, 1]], couponKey: 'used_o1',
      invoice: true,
      review: { rating: 5, content: '大衣的燕麦色很耐看，面料有分量但不压肩，通勤穿刚好。', images: 2, likes: 26, essence: 1, reply: '谢谢喜欢，这一版我们调整了肩线，穿起来会更利落。' }
    },
    {
      key: 'o2', status: 'completed', createdAt: daysAgo(38), items: [[9, 1], [14, 1]], couponKey: 'used_o2',
      review: { rating: 5, content: '针织密度很好，贴身穿不扎，洗过一次也没有变形。', images: 1, likes: 14, reply: '冷水轻柔洗护会更耐穿，感谢你的细节反馈。' }
    },
    {
      key: 'o3', status: 'after_sale', createdAt: daysAgo(20), items: [[31, 1], [13, 1]], couponKey: 'used_o3',
      afterSale: { type: 'return_refund', reason: '半裙尺码偏小，申请退货退款', createdDays: 2 }
    },
    {
      key: 'o7', status: 'cancelled', createdAt: daysAgo(14), items: [[5, 1]], remark: '不想要了'
    },
    {
      key: 'o4', status: 'pending_review', createdAt: daysAgo(9), items: [[39, 1], [37, 1]], couponKey: 'used_o4'
    },
    {
      key: 'o5', status: 'pending_receipt', createdAt: daysAgo(3), items: [[19, 1], [17, 2]], couponKey: 'used_o5', remark: '请放前台'
    },
    {
      key: 'o6', status: 'pending_payment', createdAt: minutesAgo(8), items: [[10, 1], [38, 1]]
    }
  ]

  const orderRecords = []
  for (let i = 0; i < plan.length; i++) {
    const o = plan[i]
    const items = buildItems(o)
    const goods = items.reduce((s, it) => s + it.price * it.quantity, 0)
    const freight = items.reduce((s, it) => Math.max(s, it.freight), 0)
    const uc = o.couponKey ? userCouponIds[o.couponKey] : null
    let discount = 0
    if (uc) {
      const c = uc.template
      if (c.type === 'discount' && c.discount) discount = goods * (1 - Number(c.discount))
      else discount = Number(c.amount)
      discount = Math.min(discount, goods + freight)
    }
    const total = Math.max(0, goods + freight - discount)
    const paid = ['completed', 'pending_review', 'pending_receipt', 'after_sale'].includes(o.status)
    const pointsEarned = paid ? Math.floor(goods) : 0
    const paidAt = paid ? addMinutes(o.createdAt, 6 + i) : null
    const receivedAt = ['completed', 'pending_review', 'after_sale'].includes(o.status)
      ? addDays(o.createdAt, 3 + (i % 2))
      : null
    const trackingNo = ['completed', 'pending_receipt', 'after_sale'].includes(o.status)
      ? `SF${String(o.createdAt.getTime()).slice(-10)}${pad(i + 1)}`
      : ''
    const carrier = trackingNo ? ['顺丰速运', '京东物流', '中通快递'][i % 3] : ''
    const orderNo = `SO${o.createdAt.getTime()}${pad(i + 1)}`
    const [r] = await db.query(
      `INSERT INTO orders
       (order_no, user_id, total_amount, status, receiver, address, remark, coupon_id, discount_amount,
        balance_used, points_used, points_earned, pay_method, tracking_no, carrier, created_at, paid_at, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNo, uid, money(total), o.status, '王女士', addressDetail, o.remark || '',
        uc?.id || null, money(discount), pointsEarned,
        paid ? ['weixin', 'alipay'][i % 2] : 'weixin', trackingNo, carrier,
        fmt(o.createdAt), paidAt ? fmt(paidAt) : null, receivedAt ? fmt(receivedAt) : null
      ]
    )
    const orderId = r.insertId
    for (const it of items) {
      await db.query(
        `INSERT INTO order_item (order_id, product_id, sku_id, sku_specs, product_name, image, price, quantity)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [orderId, it.productId, it.skuId, it.skuSpecs, it.name, it.image, money(it.price), it.quantity]
      )
    }
    if (uc) {
      await db.query(
        'UPDATE user_coupon SET status = ?, used_at = ?, order_id = ? WHERE id = ?',
        ['used', fmt(paidAt || o.createdAt), orderId, uc.id]
      )
    }
    orderRecords.push({ ...o, id: orderId, items, goods, freight, discount, total, pointsEarned, paidAt, receivedAt, trackingNo, carrier, orderNo })
  }

  // 7. 评价：已完成订单，按商品逐件写入
  let reviewCount = 0
  for (const o of orderRecords.filter(x => x.review)) {
    const gallery = galleryMap.get(o.items[0].productId) || []
    const images = o.review.images ? gallery.slice(0, o.review.images) : []
    let createdAt = addHours(o.receivedAt || o.createdAt, 26)
    if (createdAt > now) createdAt = new Date(now.getTime() - 2 * HOUR)
    for (const item of o.items) {
      await db.query(
        `INSERT INTO review (order_id, product_id, user_id, rating, content, images, likes, is_essence, status, reply, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [o.id, item.productId, uid, o.review.rating, o.review.content, JSON.stringify(images), o.review.likes || 0, o.review.essence || 0, o.review.reply || '', fmt(createdAt)]
      )
      reviewCount++
    }
  }

  // 7.1 积分流水：按下单/评价/签到时间排序后写入，保证 id 顺序与时间一致
  const pointEvents = []
  for (const o of orderRecords.filter(x => x.paidAt)) {
    pointEvents.push({ delta: o.pointsEarned, type: 'order', remark: `下单奖励 +${o.pointsEarned} 积分`, at: o.paidAt })
  }
  for (const o of orderRecords.filter(x => x.review)) {
    let at = addHours(o.receivedAt || o.createdAt, 26)
    if (at > now) at = new Date(now.getTime() - 2 * HOUR)
    pointEvents.push({ delta: 20, type: 'review', remark: '评价奖励 +20 积分', at })
  }
  for (let i = 2; i >= 0; i--) {
    pointEvents.push({ delta: 10, type: 'checkin', remark: `连续签到 ${3 - i} 天 +10 积分`, at: daysAgo(i) })
  }
  pointEvents.sort((a, b) => a.at - b.at)
  let pointsBalance = 0
  for (const event of pointEvents) {
    pointsBalance += event.delta
    await db.query(
      `INSERT INTO points_log (user_id, change_amount, balance_after, type, remark, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [uid, event.delta, pointsBalance, event.type, event.remark, fmt(event.at)]
    )
  }
  await db.query('UPDATE wallet SET points = ? WHERE user_id = ?', [pointsBalance, uid])

  // 8. 售后：退货退款审核中，订单保持 after_sale
  const saleOrder = orderRecords.find(o => o.afterSale)
  if (saleOrder) {
    await db.query(
      `INSERT INTO after_sale (order_id, user_id, type, reason, images, refund_amount, prev_status, status, admin_remark, reject_reason, created_at)
       VALUES (?, ?, ?, ?, '[]', ?, 'completed', 'processing', '', '', ?)`,
      [saleOrder.id, uid, saleOrder.afterSale.type, saleOrder.afterSale.reason, money(saleOrder.total), fmt(daysAgo(saleOrder.afterSale.createdDays))]
    )
  }

  // 9. 发票：已完成订单 1 张，已开票
  const invoiceOrder = orderRecords.find(o => o.invoice)
  if (invoiceOrder) {
    await db.query(
      `INSERT INTO invoice (order_id, user_id, type, title, tax_no, status, pdf_url, amount, created_at, issued_at)
       VALUES (?, ?, 'electronic', '个人', '', 'issued', '', ?, ?, ?)`,
      [invoiceOrder.id, uid, money(invoiceOrder.total), fmt(addDays(invoiceOrder.paidAt, 1)), fmt(addDays(invoiceOrder.paidAt, 2))]
    )
  }

  // 10. 购物车
  const cartPlan = [[2, 1], [29, 1], [37, 1]]
  for (let i = 0; i < cartPlan.length; i++) {
    const it = pickProduct(cartPlan[i][0])
    await db.query(
      'INSERT INTO cart_item (user_id, product_id, sku_id, quantity, checked, created_at) VALUES (?, ?, ?, ?, 1, ?)',
      [uid, it.productId, it.skuId, cartPlan[i][1], fmt(hoursAgo(5 - i))]
    )
  }

  // 11. 通知
  const pendingReceipt = orderRecords.find(o => o.status === 'pending_receipt')
  const pendingReview = orderRecords.find(o => o.status === 'pending_review')
  const notifications = [
    ['order', '订单已发出', `订单 ${pendingReceipt.orderNo} 已由${pendingReceipt.carrier}发出，可在订单详情查看物流。`, 0, addHours(pendingReceipt.paidAt, 2)],
    ['order', '等待你的评价', `订单 ${pendingReview.orderNo} 已确认收货，写下穿着感受可获得积分。`, 0, addHours(pendingReview.receivedAt, 3)],
    ['order', '售后申请审核中', `订单 ${saleOrder.orderNo} 的退货退款申请已提交，商家正在审核。`, 1, addHours(daysAgo(2), 1)],
    ['coupon', '优惠券即将过期', '你有一张满 199 减 20 的优惠券，记得在有效期内使用。', 1, daysAgo(1)]
  ]
  notifications.sort((a, b) => a[4] - b[4])
  for (const [type, title, content, isRead, createdAt] of notifications) {
    await db.query(
      'INSERT INTO notification (user_id, type, title, content, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [uid, type, title, content, isRead, fmt(createdAt)]
    )
  }

  // 12. 签到与抽奖
  for (let i = 2; i >= 0; i--) {
    await db.query(
      'INSERT INTO check_in (user_id, check_date, streak, created_at) VALUES (?, ?, ?, ?)',
      [uid, dateOnly(daysAgo(i)), 3 - i, fmt(daysAgo(i))]
    )
  }
  await db.query(
    'INSERT INTO lottery_log (user_id, prize, coupon_id, created_at) VALUES (?, ?, ?, ?)',
    [uid, '满99减10券', 2, fmt(daysAgo(3))]
  )

  // 13. 客服会话：一组完整的尺码咨询
  const chat = [
    ['service', '您好，欢迎来到静页。我是您的穿搭顾问，关于尺码、面料或搭配都可以问我。', 1, daysAgo(2)],
    ['user', '身高 165 体重 52，羊毛大衣选 S 还是 M？', 1, addMinutes(daysAgo(2), 1)],
    ['service', '建议 M 码。廓形大衣是落肩设计，M 码胸围 112cm，里面叠一件薄针织也宽松；喜欢更利落可以选 S。', 1, addMinutes(daysAgo(2), 2)],
    ['user', '燕麦色和炭灰哪个更百搭？', 1, addMinutes(daysAgo(2), 3)],
    ['service', '燕麦色更柔和显气色，适合浅色内搭；炭灰更利落耐脏，通勤更省心。两款都是经典色。', 1, addMinutes(daysAgo(2), 4)]
  ]
  for (const [sender, content, isRead, createdAt] of chat) {
    await db.query(
      'INSERT INTO chat_record (user_id, group_id, sender, content, is_read, created_at) VALUES (?, 1, ?, ?, ?, ?)',
      [uid, sender, content, isRead, fmt(createdAt)]
    )
  }

  await db.commit()

  const [[summary]] = await db.query(
    `SELECT
      (SELECT COUNT(*) FROM orders WHERE user_id = ?) AS orders,
      (SELECT COUNT(*) FROM review WHERE user_id = ?) AS reviews,
      (SELECT COUNT(*) FROM cart_item WHERE user_id = ?) AS cart,
      (SELECT COUNT(*) FROM user_coupon WHERE user_id = ?) AS coupons,
      (SELECT COUNT(*) FROM address WHERE user_id = ?) AS addresses,
      (SELECT points FROM wallet WHERE user_id = ?) AS points,
      (SELECT COUNT(*) FROM user_coupon WHERE user_id = ? AND status = 'unused') AS unused_coupons`,
    [uid, uid, uid, uid, uid, uid, uid]
  )
  console.log('[reset-test] 完成')
  console.log('[reset-test] 订单:', orderRecords.map(o => `${o.orderNo}/${o.status}/${money(o.total)}`).join('、'))
  console.log('[reset-test] 统计:', summary)
  console.log('[reset-test] 登录：test / 123456')
} catch (e) {
  await db.rollback().catch(() => {})
  console.error('[reset-test] 失败，已回滚:', e)
  process.exitCode = 1
} finally {
  await db.end()
}
