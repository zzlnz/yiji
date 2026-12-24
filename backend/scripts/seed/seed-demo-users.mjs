// 演示用户与订单种子：只追加 demo01–demo08，不改商品、分类和既有账号。
// 时间线：注册从 2025-10 起，已完成订单从 2025-11 起跨 13 个月分布；待付款/待收货/待评价保持近期。
// 用法：node scripts/seed/seed-demo-users.mjs
// 重置演示数据：node scripts/seed/seed-demo-users.mjs --reset-demo
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
import { config } from '../../src/config.js'

const db = await mysql.createConnection({ ...config.db, database: config.db.database })
const resetDemo = process.argv.includes('--reset-demo')
const DAY = 24 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000
const MINUTE = 60 * 1000
const pad = n => String(n).padStart(2, '0')
const fmt = d =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
const daysAgo = n => new Date(Date.now() - n * DAY)
const hoursAgo = n => new Date(Date.now() - n * HOUR)
const addDays = (d, n) => new Date(d.getTime() + n * DAY)
const addMinutes = (d, n) => new Date(d.getTime() + n * MINUTE)
const addHours = (d, n) => new Date(d.getTime() + n * HOUR)
const money = n => Number(n).toFixed(2)
// 固定历史时间用本地时区解析，避免 new Date('YYYY-MM-DD HH:mm:ss') 的兼容性问题
const parseTime = s => {
  const [date, time = '00:00:00'] = s.split(' ')
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm, ss] = time.split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm, ss)
}
// 让相对时间产生的订单/券不要全部落在同一秒，按 seed 做 ±90 分钟内的确定性扰动
const varyTime = (d, seed) => new Date(
  d.getTime()
  + (((seed * 37) % 180) - 90) * MINUTE
  + (((seed * 53) % 60) - 30) * 1000
)

const DEMOS = [
  {
    username: 'demo01', nickname: '林知夏', city: '上海', district: '静安区',
    detail: '愚园路 88 号 3 栋 1202', phone: '13800001001', avatar: '/images/avatars/demo01.svg',
    prefs: [1, 2, 7, 14, 28, 39], joinedAt: '2025-10-18 21:34:00',
    completedDates: ['2025-11-11 20:14:00', '2026-03-15 10:32:00'],
    balance: 1260, points: 3280, coupons: [2, 3, 6]
  },
  {
    username: 'demo02', nickname: '周予安', city: '杭州', district: '西湖区',
    detail: '文三路 199 号 5 幢 702', phone: '13800001002', avatar: '/images/avatars/demo02.svg',
    prefs: [9, 10, 13, 11, 12, 22, 35], joinedAt: '2025-10-26 10:12:00',
    completedDates: ['2025-11-29 21:07:00', '2026-03-22 19:52:00'],
    balance: 860, points: 2460, coupons: [2, 3, 6]
  },
  {
    username: 'demo03', nickname: '陈嘉禾', city: '深圳', district: '南山区',
    detail: '科苑南路 2666 号 2 栋 1801', phone: '13800001003', avatar: '/images/avatars/demo03.svg',
    prefs: [29, 30, 8, 6, 19, 36], joinedAt: '2025-11-15 22:05:00',
    completedDates: ['2025-12-12 20:36:00', '2026-04-10 21:18:00'],
    balance: 680, points: 1920, coupons: [2, 3, 6]
  },
  {
    username: 'demo04', nickname: '许南枝', city: '成都', district: '锦江区',
    detail: '东大街 188 号 1 单元 902', phone: '13800001004', avatar: '/images/avatars/demo04.svg',
    prefs: [21, 23, 25, 32, 37, 38], joinedAt: '2025-12-28 19:48:00',
    completedDates: ['2026-03-06 21:05:00', '2026-06-28 20:47:00'],
    balance: 1540, points: 4120, coupons: [2, 3, 6]
  },
  {
    username: 'demo05', nickname: '苏晚晴', city: '北京', district: '朝阳区',
    detail: '望京街 10 号院 6 号楼 1503', phone: '13800001005', avatar: '/images/avatars/demo05.svg',
    prefs: [33, 26, 3, 25, 39, 40], joinedAt: '2025-11-05 14:27:00',
    completedDates: ['2025-12-20 20:22:00', '2026-10-15 21:09:00'],
    balance: 2180, points: 5360, coupons: [2, 3, 6]
  },
  {
    username: 'demo06', nickname: '沈亦舟', city: '南京', district: '鼓楼区',
    detail: '中山北路 101 号 4 幢 601', phone: '13800001006', avatar: '/images/avatars/demo06.svg',
    prefs: [15, 16, 17, 18, 27, 31, 40], joinedAt: '2025-12-15 20:16:00',
    completedDates: ['2026-03-20 20:41:00'],
    balance: 520, points: 1180, coupons: [2, 3, 6]
  },
  {
    username: 'demo07', nickname: '顾清和', city: '苏州', district: '工业园区',
    detail: '星湖街 328 号 8 幢 1102', phone: '13800001007', avatar: '/images/avatars/demo07.svg',
    prefs: [39, 37, 38, 40, 5, 20], joinedAt: '2026-01-20 11:42:00',
    completedDates: ['2026-05-09 21:16:00'],
    balance: 980, points: 2240, coupons: [2, 3, 6]
  },
  {
    username: 'demo08', nickname: '唐可颂', city: '广州', district: '天河区',
    detail: '体育西路 103 号 7 楼 704', phone: '13800001008', avatar: '/images/avatars/demo08.svg',
    prefs: [5, 19, 29, 25, 37, 39], joinedAt: '2025-11-08 23:09:00',
    completedDates: ['2026-01-10 20:33:00'],
    balance: 1120, points: 1860, coupons: [2, 3, 6]
  }
]

const usernames = DEMOS.map(d => d.username)
const [existing] = await db.query('SELECT id, username FROM user WHERE username IN (?)', [usernames])

if (existing.length && !resetDemo) {
  console.log(`[seed-demo] 已存在 ${existing.length} 个演示账号，跳过。需要重建请加 --reset-demo`)
  await db.end()
  process.exit(0)
}

async function resetDemoUsers(ids) {
  const [orderRows] = await db.query('SELECT id FROM orders WHERE user_id IN (?)', [ids])
  const orderIds = orderRows.map(r => r.id)
  if (orderIds.length) {
    await db.query('DELETE FROM review WHERE order_id IN (?)', [orderIds])
    await db.query('DELETE FROM invoice WHERE order_id IN (?)', [orderIds])
    await db.query('DELETE FROM after_sale WHERE order_id IN (?)', [orderIds])
    await db.query('DELETE FROM order_item WHERE order_id IN (?)', [orderIds])
    await db.query('DELETE FROM orders WHERE id IN (?)', [orderIds])
  }
  const [qaRows] = await db.query('SELECT id FROM product_qa WHERE user_id IN (?)', [ids])
  const qaIds = qaRows.map(r => r.id)
  if (qaIds.length) {
    await db.query('DELETE FROM product_qa_reply WHERE qa_id IN (?)', [qaIds])
    await db.query('DELETE FROM product_qa WHERE id IN (?)', [qaIds])
  }
  for (const table of [
    'review', 'product_qa_reply', 'invoice', 'after_sale', 'notification', 'chat_record',
    'cart_item', 'user_coupon', 'wallet_log', 'points_log', 'check_in', 'lottery_log', 'address', 'wallet'
  ]) {
    await db.query(`DELETE FROM ${table} WHERE user_id IN (?)`, [ids])
  }
  await db.query('DELETE FROM user WHERE id IN (?)', [ids])
}

await db.beginTransaction()
try {
  if (existing.length && resetDemo) {
    await resetDemoUsers(existing.map(u => u.id))
    console.log(`[seed-demo] 已清理 ${existing.length} 个旧演示账号`)
  }

  const hash = bcrypt.hashSync('123456', 10)
  const now = new Date()
  const [couponRows] = await db.query('SELECT * FROM coupon WHERE id IN (2, 3, 6)')
  const couponMap = new Map(couponRows.map(c => [c.id, c]))
  if (!couponRows.length) throw new Error('缺少优惠券模板 2/3/6')

  const [products] = await db.query(
    'SELECT id, name, price, freight, image, category_id, stock FROM product WHERE is_on_sale = 1 ORDER BY id'
  )
  const [skuRows] = await db.query(
    'SELECT id, product_id, specs, price, stock, image FROM product_sku WHERE status = 1 ORDER BY id'
  )
  const [galleryRows] = await db.query('SELECT product_id, url FROM product_image ORDER BY product_id, sort, id')
  const productMap = new Map(products.map(p => [p.id, p]))
  const galleryMap = new Map()
  for (const row of galleryRows) {
    if (!galleryMap.has(row.product_id)) galleryMap.set(row.product_id, [])
    galleryMap.get(row.product_id).push(row.url)
  }
  const skuMap = new Map()
  for (const sku of skuRows) {
    if (Number(sku.stock) <= 0) continue
    if (!skuMap.has(sku.product_id)) skuMap.set(sku.product_id, [])
    skuMap.get(sku.product_id).push(sku)
  }

  const specsText = raw => {
    try {
      const arr = JSON.parse(raw || '[]')
      if (Array.isArray(arr)) return arr.filter(x => x?.name).map(x => `${x.name}: ${x.value}`).join(' / ')
    } catch { /* 兼容旧文本 */ }
    return String(raw || '')
  }

  const pickProduct = (productId) => {
    const product = productMap.get(Number(productId))
    if (!product) return null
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

  const buildItems = (demo, orderIndex) => {
    const count = orderIndex === 0 ? 2 : 1
    const items = []
    for (let attempt = 0; attempt < demo.prefs.length && items.length < count; attempt++) {
      const id = demo.prefs[(orderIndex * 2 + attempt) % demo.prefs.length]
      if (items.some(i => i.productId === id)) continue
      const item = pickProduct(id)
      if (item) items.push(item)
    }
    return items.length ? items : [pickProduct(demo.prefs[0])].filter(Boolean)
  }

  const chooseCoupon = (demo, goods, useCoupon) => {
    if (!useCoupon) return null
    return demo.userCoupons.find(uc => !uc.used && goods >= uc.minAmount) || null
  }

  const demos = []
  let due = 0
  for (let di = 0; di < DEMOS.length; di++) {
    const d = DEMOS[di]
    const createdAt = parseTime(d.joinedAt)
    const [r] = await db.query(
      `INSERT INTO user (username, password_hash, nickname, avatar, phone, status, login_place, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
      [d.username, hash, d.nickname, d.avatar, d.phone, d.city, fmt(createdAt)]
    )
    const user = { ...d, id: r.insertId, createdAt, userCoupons: [] }
    await db.query(
      `INSERT INTO address (user_id, receiver, phone, detail, is_default, created_at)
       VALUES (?, ?, ?, ?, 1, ?)`,
      [user.id, d.nickname, d.phone, `${d.city}${d.district}${d.detail}`, fmt(addDays(createdAt, 1))]
    )
    await db.query(
      'INSERT INTO wallet (user_id, balance, points, total_recharged, created_at) VALUES (?, ?, ?, 0, ?)',
      [user.id, d.balance, d.points, fmt(addDays(createdAt, 1))]
    )
    for (let ci = 0; ci < d.coupons.length; ci++) {
      const couponId = d.coupons[ci]
      const c = couponMap.get(couponId)
      if (!c) continue
      // 第一张券用于首笔历史订单，领取时间要落在订单之前；其余券保持近期领取
      const isFirstCoupon = ci === 0
      const receivedAt = isFirstCoupon
        ? addDays(parseTime(d.completedDates[0]), -3)
        : varyTime(daysAgo(3 + (di % 3)), di * 7 + ci)
      const expireAt = isFirstCoupon
        ? addDays(receivedAt, Number(c.valid_days) || 7)
        : addDays(now, Number(c.valid_days) || 7)
      const [uc] = await db.query(
        `INSERT INTO user_coupon (user_id, coupon_id, status, received_at, expire_at)
         VALUES (?, ?, 'unused', ?, ?)`,
        [user.id, couponId, fmt(receivedAt), fmt(expireAt)]
      )
      user.userCoupons.push({
        recordId: uc.insertId,
        couponId,
        type: c.type,
        amount: Number(c.amount),
        discount: c.discount == null ? null : Number(c.discount),
        minAmount: Number(c.min_amount || 0),
        used: false
      })
    }
    demos.push(user)
  }

  const patterns = [
    ['completed', 'completed', 'pending_review', 'pending_receipt', 'pending_payment'],
    ['completed', 'completed', 'pending_review', 'pending_receipt', 'pending_payment'],
    ['completed', 'completed', 'pending_review', 'pending_receipt', 'pending_payment'],
    ['completed', 'completed', 'pending_review', 'pending_receipt', 'pending_payment'],
    ['completed', 'completed', 'pending_review', 'pending_receipt', 'pending_payment'],
    ['completed', 'pending_review', 'pending_receipt', 'pending_payment', 'cancelled'],
    ['completed', 'pending_review', 'pending_receipt', 'pending_payment', 'cancelled'],
    ['completed', 'pending_review', 'pending_receipt', 'pending_payment', 'cancelled']
  ]

  const orders = []
  for (let di = 0; di < demos.length; di++) {
    const demo = demos[di]
    let completedSeen = 0
    for (let oi = 0; oi < patterns[di].length; oi++) {
      const status = patterns[di][oi]
      let createdAt
      if (status === 'completed') {
        // 历史订单按预设时间线落位：2025-11 起，跨 13 个月
        const fixed = demo.completedDates[completedSeen] || demo.completedDates[demo.completedDates.length - 1]
        createdAt = parseTime(fixed)
        completedSeen++
      } else if (status === 'pending_review') {
        createdAt = varyTime(daysAgo(11 + (di % 4)), di * 10 + oi)
      } else if (status === 'pending_receipt') {
        createdAt = varyTime(daysAgo(3 + (di % 3)), di * 10 + oi)
      } else if (status === 'pending_payment') {
        createdAt = varyTime(hoursAgo(4 + di * 2), di * 10 + oi)
      } else {
        createdAt = varyTime(daysAgo(18 + (di % 5)), di * 10 + oi)
      }
      const items = buildItems(demo, oi)
      const goods = items.reduce((s, item) => s + item.price, 0)
      const freight = items.reduce((s, item) => Math.max(s, item.freight), 0)
      const paidStatus = ['completed', 'pending_review', 'pending_receipt'].includes(status)
      const useCoupon = paidStatus && oi === 0
      const uc = chooseCoupon(demo, goods, useCoupon)
      let discount = 0
      let couponRecordId = null
      if (uc) {
        discount = uc.type === 'discount' && uc.discount
          ? goods * (1 - uc.discount)
          : uc.amount
        discount = Math.min(discount, goods + freight)
        couponRecordId = uc.recordId
        uc.used = true
      }
      const total = Math.max(0, goods + freight - discount)
      const paidAt = paidStatus ? addMinutes(createdAt, 8 + (di + oi) * 3) : null
      const receivedAt = ['completed', 'pending_review'].includes(status)
        ? addDays(createdAt, 3 + (di % 2))
        : null
      const trackingNo = ['completed', 'pending_receipt'].includes(status)
        ? `SF${String(createdAt.getTime()).slice(-10)}${String(di + 1).padStart(2, '0')}`
        : ''
      const carrier = trackingNo ? ['顺丰速运', '京东物流', '中通快递'][di % 3] : ''
      const payMethod = ['weixin', 'alipay', 'weixin', 'alipay'][(di + oi) % 4]
      orders.push({
        demo, items, status, goods, freight, discount, total, createdAt, paidAt, receivedAt,
        couponRecordId, couponId: uc ? uc.couponId : null, trackingNo, carrier, payMethod,
        remark: status === 'cancelled' ? '不想要了' : (status === 'pending_receipt' && oi % 2 === 0 ? '请放前台' : '')
      })
    }
  }

  orders.sort((a, b) => a.createdAt - b.createdAt)
  let orderSeq = 0
  for (const order of orders) {
    orderSeq++
    const orderNo = `SO${order.createdAt.getTime()}${String(orderSeq).padStart(2, '0')}`
    const [r] = await db.query(
      `INSERT INTO orders
       (order_no, user_id, total_amount, status, receiver, address, remark, coupon_id, discount_amount,
        balance_used, points_used, points_earned, pay_method, tracking_no, carrier, created_at, paid_at, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, ?, ?, ?, ?)`,
      [
        orderNo, order.demo.id, money(order.total), order.status,
        order.demo.nickname, `${order.demo.city}${order.demo.district}${order.demo.detail}`, order.remark,
        order.couponRecordId, money(order.discount), order.payMethod, order.trackingNo, order.carrier,
        fmt(order.createdAt), order.paidAt ? fmt(order.paidAt) : null, order.receivedAt ? fmt(order.receivedAt) : null
      ]
    )
    order.id = r.insertId
    order.orderNo = orderNo
    for (const item of order.items) {
      await db.query(
        `INSERT INTO order_item (order_id, product_id, sku_id, sku_specs, product_name, image, price, quantity)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
        [order.id, item.productId, item.skuId, item.skuSpecs, item.name, item.image, money(item.price)]
      )
    }
    if (order.couponRecordId) {
      await db.query(
        "UPDATE user_coupon SET status = 'used', used_at = ?, order_id = ? WHERE id = ?",
        [fmt(order.paidAt || order.createdAt), order.id, order.couponRecordId]
      )
    }
  }

  const completedOrders = orders.filter(o => o.status === 'completed')
  const REVIEW_TEXTS = [
    '面料比预想的更有分量，颜色很克制，通勤穿刚好。',
    '版型宽松但不拖沓，按平时尺码买合适，肩线很舒服。',
    '收到后没有明显线头，包装也很干净，会再买别的颜色。',
    '实物比图片更柔和，搭牛仔裤和半裙都好看。',
    '降温后穿了几次，保暖但不闷，领口也不扎。',
    '针织的密度很好，贴身穿没有刺痒感，洗后也没有变形。',
    '颜色是低饱和的燕麦色，和衣柜里大部分衣服都能搭。',
    '客服推荐的尺码很准，160/48 穿 S 刚好，袖子略长但可接受。',
    '细节做得很安静，扣子和走线都干净，适合日常。',
    '本来担心显成熟，结果上身很利落，配球鞋也不违和。',
    '厚度适合南方深秋，里面加一件薄打底就够。',
    '包型比想象中轻，通勤装电脑和伞都没问题。',
    '围巾的触感很软，颜色比屏幕里更暖一点。',
    '裤子的垂感很好，坐一天也不容易皱。',
    '连衣裙的腰线位置刚好，不勒，也不需要额外改。',
    '发货很快，收到的褶皱挂一晚就顺了。'
  ]
  const REVIEW_REPLIES = [
    '谢谢喜欢，这件我们做了两版样衣才定版，期待下次上新。',
    '很高兴尺码合适，洗护上按吊牌冷水轻柔处理会更耐穿。',
    '谢谢你的细节反馈，颜色在不同光线下会有一点变化。',
    '收到，我们会继续把走线和包装做好。'
  ]
  let reviewIndex = 0
  const addReview = async (order, item) => {
    const idx = reviewIndex++
    const received = order.receivedAt || order.createdAt
    let createdAt = addHours(received, 3 + (idx % 9))
    if (createdAt > now) createdAt = new Date(now.getTime() - 2 * HOUR)
    const gallery = galleryMap.get(item.productId) || []
    const images = idx % 3 === 0 ? [] : (gallery.length ? gallery.slice(0, 2) : [item.image])
    await db.query(
      `INSERT INTO review (order_id, product_id, user_id, rating, content, images, likes, is_essence, status, reply, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        order.id, item.productId, order.demo.id, idx % 7 === 0 ? 4 : 5,
        REVIEW_TEXTS[idx % REVIEW_TEXTS.length], JSON.stringify(images),
        3 + (idx * 11) % 38, idx === 2 || idx === 10 ? 1 : 0,
        idx % 4 === 0 ? REVIEW_REPLIES[idx % REVIEW_REPLIES.length] : '', fmt(createdAt)
      ]
    )
  }
  for (let i = 0; i < completedOrders.length; i++) {
    await addReview(completedOrders[i], completedOrders[i].items[0])
  }
  // 补 3 条同单第二件商品评价，让评价区有更丰富的商品覆盖
  for (const order of completedOrders.filter(o => o.items.length > 1).slice(0, 3)) {
    await addReview(order, order.items[1])
  }

  const QA_SEEDS = [
    { productId: 1, q: '168cm / 52kg，穿 S 还是 M？里面想叠一件薄针织。', a: '我 168/50 穿 S，里面加薄打底刚好；想更松一点可以选 M。', by: '已购买家 周予安', r1: '同身高，M 的肩宽更舒服，但袖子会偏长一点。', r2: '建议按平时外套尺码，版型不算小。' },
    { productId: 9, q: '这件圆领针织会扎吗？敏感肌能不能贴身穿？', a: '我皮肤比较敏感，贴身穿不扎，领口也没有刺感。', by: '已购买家 林知夏', r1: '洗过一次之后更软，最好用羊毛专用洗剂。', r2: '米白色不透，内搭浅色就可以。' },
    { productId: 17, q: '精梳棉 T 恤洗后会不会缩水？', a: '冷水洗、不要烘干，目前洗了三次没有明显缩水。', by: '已购买家 沈亦舟', r1: '版型偏宽松，肩线落得比较自然。', r2: '建议翻面洗，印花位置会更耐。' },
    { productId: 21, q: '针织长裙会不会显小肚子？腰线在什么位置？', a: '腰线在自然腰上方一点，针织有垂感，不太贴肚子。', by: '已购买家 许南枝', r1: '我 163/55 穿 M，长度到小腿中部。', r2: '深灰比酒红更显瘦一点。' },
    { productId: 29, q: '高腰牛仔裤的裤长适合 160 吗？需要改裤脚吗？', a: '我 160/48 穿 S，配平底鞋刚好盖住脚面，不用改。', by: '已购买家 陈嘉禾', r1: '直筒版型不贴腿，冬天加秋裤也可以。', r2: '洗后没有明显掉色，第一次单独洗就好。' },
    { productId: 33, q: '西装套装可以拆开单穿吗？面料会不会太正式？', a: '可以拆开，西装搭牛仔裤、裤子搭针织都好看。', by: '已购买家 苏晚晴', r1: '面料有垂感但不硬，通勤和日常都能穿。', r2: '我 170/55 穿 M，裤长刚好。' },
    { productId: 37, q: '真丝方巾的尺寸多大？适合当包饰还是颈巾？', a: '尺寸 53×53，当颈巾和包饰都合适，边缘是手工卷边。', by: '已购买家 顾清和', r1: '沙色很耐看，配深色包特别提气。', r2: '真丝容易勾，收纳时最好平铺。' },
    { productId: 39, q: '托特包能放下 14 寸电脑吗？自重会不会重？', a: '14 寸电脑可以放，包本身不重，肩带宽度也舒服。', by: '已购买家 唐可颂', r1: '我通勤装电脑、伞和水杯，空间还有余量。', r2: '植鞣革刚开始有点硬，用几次会软。' }
  ]
  let qaIndex = 0
  for (const seed of QA_SEEDS) {
    if (!productMap.has(seed.productId)) continue
    const asker = demos[qaIndex % demos.length]
    const createdAt = varyTime(daysAgo(9 + (qaIndex % 4)), qaIndex * 11 + 3)
    const answeredAt = addHours(createdAt, 5)
    const [qa] = await db.query(
      `INSERT INTO product_qa (product_id, user_id, question, answer, answer_by, is_answered, created_at, answered_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
      [seed.productId, asker.id, seed.q, seed.a, seed.by, fmt(createdAt), fmt(answeredAt)]
    )
    const r1 = demos[(qaIndex + 2) % demos.length]
    const r2 = demos[(qaIndex + 4) % demos.length]
    await db.query(
      'INSERT INTO product_qa_reply (qa_id, user_id, content, created_at) VALUES (?, ?, ?, ?)',
      [qa.insertId, r1.id, seed.r1, fmt(addHours(createdAt, 7))]
    )
    await db.query(
      'INSERT INTO product_qa_reply (qa_id, user_id, content, created_at) VALUES (?, ?, ?, ?)',
      [qa.insertId, r2.id, seed.r2, fmt(addHours(createdAt, 9))]
    )
    qaIndex++
  }

  const notifications = []
  for (let i = 0; i < demos.length; i++) {
    const demo = demos[i]
    const mine = orders.filter(o => o.demo.id === demo.id)
    const recent = mine.slice().sort((a, b) => b.createdAt - a.createdAt).find(o => o.status === 'pending_receipt')
      || mine.find(o => o.status === 'pending_review')
      || mine[0]
    if (recent) {
      notifications.push([
        demo.id, 'order', '订单有新动态',
        recent.status === 'pending_receipt'
          ? `订单 ${recent.orderNo} 已由${recent.carrier || '快递'}发出，可在订单详情查看物流。`
          : `订单 ${recent.orderNo} 已完成，欢迎回来写下你的穿着感受。`,
        i % 3 === 0 ? 0 : 1, fmt(addHours(recent.createdAt, 2))
      ])
    }
    notifications.push([
      demo.id, 'coupon', '优惠券提醒',
      '你有一张满 199 减 20 的优惠券，记得在有效期内使用。',
      i % 2, fmt(daysAgo(2 + (i % 4)))
    ])
  }
  for (const n of notifications) {
    await db.query(
      'INSERT INTO notification (user_id, type, title, content, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      n
    )
  }

  for (let i = 0; i < 3; i++) {
    const demo = demos[[0, 2, 5][i]]
    const picks = [...new Set([demo.prefs[0], demo.prefs[3]])]
    for (const pid of picks) {
      const item = pickProduct(pid)
      if (!item) continue
      await db.query(
        'INSERT INTO cart_item (user_id, product_id, sku_id, quantity, checked, created_at) VALUES (?, ?, ?, 1, 1, ?)',
        [demo.id, item.productId, item.skuId, fmt(varyTime(hoursAgo(6 + i), i * 13 + 5))]
      )
    }
  }

  await db.commit()

  const [summary] = await db.query(
    `SELECT
      (SELECT COUNT(*) FROM user) AS users,
      (SELECT COUNT(*) FROM orders) AS orders,
      (SELECT COUNT(*) FROM review) AS reviews,
      (SELECT COUNT(*) FROM product_qa) AS qas`
  )
  console.log('[seed-demo] 完成')
  console.log('[seed-demo] 新增账号:', demos.map(d => `${d.username}/${d.nickname}`).join('、'))
  console.log(`[seed-demo] 本次订单 ${orders.length} 单、评价 ${reviewIndex} 条、问答 ${qaIndex} 条`)
  console.log('[seed-demo] 当前全库:', summary[0])
  console.log('[seed-demo] 登录密码统一为 123456')
} catch (e) {
  await db.rollback().catch(() => {})
  console.error('[seed-demo] 失败，已回滚:', e)
  process.exitCode = 1
} finally {
  await db.end()
}
