// 服饰数据替换脚本（MySQL 事务，原子提交）。选项 B：订单连金额一起重算。
// 前置：已停服 + 已备份（artifacts/backups/server-backup/）。用法：node scripts/seed/apply-fashion.mjs
import mysql from 'mysql2/promise'
import { config } from '../../src/config.js'
import {
  CATEGORIES, PRODUCTS, buildSkus, BANNERS, TOPICS, ARTICLES, SECKILL_PRODUCTS, BRANDS, COLOR_HEX
} from './fashion-seed.mjs'

const pool = mysql.createPool({ ...config.db, waitForConnections: true, connectionLimit: 5 })
const conn = await pool.getConnection()
const q = (sql, p) => conn.query(sql, p)
const round2 = n => Math.round(n * 100) / 100

// 服饰客服会话（4 组）
const CHATS = {
  1: [ // 静页官方客服 · 穿搭顾问
    ['service', '您好，欢迎来到静页。我是您的穿搭顾问，关于尺码、面料或搭配都可以问我。'],
    ['user', '身高 165 体重 52，大衣穿什么码？'],
    ['service', '建议 M 码。廓形大衣落肩设计，M 码胸围 112cm，叠穿针织也宽松；喜欢更利落可选 S。'],
    ['user', '燕麦色和炭灰哪个百搭？'],
    ['service', '燕麦色更柔和显气色，适合浅色系内搭；炭灰更利落耐脏，通勤百搭。两款都是经典色。'],
    ['user', '什么时候发货？'],
    ['service', '现货 24 小时内顺丰发出，一般 2–3 天送达。支持 7 天无理由退换。']
  ],
  2: [ // 面料与洗护咨询
    ['service', '您好，这里是面料与洗护咨询。羊绒、羊毛、真丝等娇贵面料的养护都可以问我。'],
    ['user', '羊绒衫能水洗吗？'],
    ['service', '建议专业干洗。羊绒遇水摩擦会毡化缩水；若手洗请用冷水极轻柔，平铺阴干，切勿悬挂拧绞。'],
    ['user', '羊毛大衣起球正常吗？'],
    ['service', '细针羊毛轻微起球属正常现象，用毛球修剪器轻修即可，勿用手扯。日常折叠平放存放。'],
    ['user', '真丝方巾怎么洗？'],
    ['service', '桑蚕丝建议干洗，不可水洗漂白；低温垫布熨烫，避免暴晒。']
  ],
  3: [ // 静页订阅号
    ['service', '【静页上新】秋冬大衣系列已上架：羊毛混纺廓形大衣、双面呢中长款、羊绒系带款，关于触感与温度。'],
    ['service', '【织物特辑】美利奴与羊绒针织，柔软日常。本周针织第二件 9 折。'],
    ['service', '【通勤系列】西装、阔腿裤、衬衫的组合公式，满 1000 减 120。']
  ],
  4: [ // 订单与售后助手
    ['service', '您好，订单与售后助手为您服务。查询物流、申请退换、开发票都可以找我。'],
    ['user', '我的订单到哪了？'],
    ['service', '请提供订单号，我马上为您查询物流。一般顺丰 2–3 天送达。'],
    ['user', '尺码不合适能换吗？'],
    ['service', '支持 7 天无理由退换。在「我的订单」申请售后，选择换货并备注目标尺码即可。']
  ]
}

// 服饰问答（按商品）
const QA = [
  [1, '身高 165 体重 52，穿什么码合适？', '建议 M 码，廓形落肩设计，上身松弛又利落，喜欢更合身可选 S。', '静页穿搭顾问'],
  [1, '羊毛大衣会起球吗？', '羊毛混纺手感柔软，正常穿着不易起球；偶尔有浮毛，用毛球修剪器轻修一下就恢复平整。', '静页穿搭顾问'],
  [1, '燕麦色实物和图片色差大吗？', '实物是暖调燕麦色，和图片非常接近，光线柔和时更显温柔。', '已购买家 王女士'],
  [2, '双面呢大衣重不重？', '双面呢工艺无里衬，500g 克重挺括有型，上身不压身，通勤穿很利落。', '静页穿搭顾问'],
  [5, '羽绒服充绒量多少？保暖吗？', '90 白鸭绒充绒量 180g，轻量长版，保暖但不臃肿，南方冬季和北方初冬都够用。', '静页穿搭顾问'],
  [5, '雾蓝色显黑吗？', '雾蓝是低饱和灰蓝，显白不挑肤色，黄皮穿也很干净。', '已购买家 小林'],
  [9, '美利奴针织贴肤扎吗？', '16.5 微米细针美利奴，贴肤柔软不扎，敏感肌也能舒服穿。', '静页穿搭顾问'],
  [9, '针织衫能机洗吗？', '可以放心打理，建议冷水轻柔手洗或干洗，平铺阴干，能一直保持柔软和版型。', '静页穿搭顾问'],
  [15, '亚麻衬衫会皱吗？', '亚麻的微皱就是它的质感，越穿越有味道；中温熨烫一下就很平整。', '静页穿搭顾问'],
  [19, '卫衣是重磅棉吗？厚度如何？', '320g 重磅精梳棉，挺括有型，秋冬单穿或叠穿都很有分量。', '静页穿搭顾问'],
  [25, '缎面吊带裙透吗？', '醋酸缎面垂感很好，不透，搭无痕内衣更利落，正式场合叠西装也好看。', '静页穿搭顾问'],
  [29, '牛仔裤会掉色吗？', '靛蓝固色做得很好，首次洗有少量浮色属正常；翻面冷水单独洗，越穿越有味道。', '静页穿搭顾问'],
  [37, '真丝方巾多大尺寸？', '90×90cm 桑蚕丝方巾，16 姆米，手工卷边，颈间、包柄、发带都很好搭。', '静页穿搭顾问'],
  [39, '植鞣革包会变色吗？', '植鞣革会随光照和使用慢慢变深，形成温润包浆，越用越好看；避免暴晒雨淋就好。', '静页穿搭顾问'],
  [40, '腰带宽度多少？', '细款 2.5cm 头层牛皮，针扣设计，搭裤装和连衣裙收腰都很利落。', '静页穿搭顾问']
]

// 服饰评价（引用真实订单商品）
const REVIEW_TPL = [
  '面料手感很好，{fabric}名不虚传，版型利落，通勤穿很合适。',
  '{color}实物比图片还温柔，暖白背景拍得很准，几乎没有色差。',
  '做工细致，走线整齐，{fit}上身效果不错，朋友都问链接。',
  '顺丰很快，包装用心。衣服垂感好，不易皱，值得回购。',
  '尺码标准，按详情页尺码表选的刚好。洗护说明很贴心。',
  '质感超出预期，这个价位买到这样的面料很值，推荐。',
  '颜色百搭，叠穿衬衫或针织都好看，秋冬必备。',
  '细节到位，纽扣和里衬都讲究，穿了几次没起球。'
]

try {
  await q('SET FOREIGN_KEY_CHECKS=0')
  await conn.beginTransaction()

  // 1. 分类（重建 28 行）
  await q('TRUNCATE TABLE category')
  for (const [id, name, level, parent, code] of CATEGORIES) {
    const image = level === 1 ? `/images/fashion/categories/c${id}.jpg` : ''
    await q('INSERT INTO category (id,name,level,parent_id,code,image,sort) VALUES (?,?,?,?,?,?,?)',
      [id, name, level, parent, code, image, code])
  }

  // 2. SKU（先建，用于算 stock）
  const skus = buildSkus()
  await q('TRUNCATE TABLE product_sku')
  for (const s of skus) {
    await q('INSERT INTO product_sku (product_id,sku_code,specs,price,stock,image,status) VALUES (?,?,?,?,?,?,?)',
      [s.product_id, s.sku_code, s.specs, s.price, s.stock, s.image, s.status])
  }
  const stockByProduct = {}
  for (const s of skus) stockByProduct[s.product_id] = (stockByProduct[s.product_id] || 0) + s.stock

  // 3. 商品（复用 id 1–40）
  for (const p of PRODUCTS) {
    await q(
      `UPDATE product SET name=?,price=?,original_price=?,category_id=?,stock=?,sales=?,freight=?,brand=?,specs=?,
       description=?,image=?,is_new=?,is_hot=?,is_on_sale=1,rich_detail=? WHERE id=?`,
      [p.name, p.price, p.original_price, p.category_id, stockByProduct[p.id], p.sales, 0, p.brand, p.specs,
       p.description, p.image, p.is_new, p.is_hot, p.rich_detail, p.id])
  }

  // 4. 商品相册（主图 + 细节/平铺/背面/场景）
  await q('TRUNCATE TABLE product_image')
  for (const p of PRODUCTS) {
    const gallery = p.gallery?.length ? p.gallery : [p.image]
    for (let i = 0; i < gallery.length; i++) {
      await q('INSERT INTO product_image (product_id,url,sort) VALUES (?,?,?)', [p.id, gallery[i], i])
    }
  }

  // 5. Banner / 专题 / 文章
  await q('TRUNCATE TABLE banner')
  for (const b of BANNERS) await q('INSERT INTO banner (id,image,title,link,sort,status) VALUES (?,?,?,?,?,?)', [b.id, b.image, b.title, b.link, b.sort, b.status])
  await q('TRUNCATE TABLE topic')
  for (const t of TOPICS) await q('INSERT INTO topic (id,title,subtitle,cover,rule,product_ids,skin,sort,status) VALUES (?,?,?,?,?,?,?,?,?)', [t.id, t.title, t.subtitle, t.cover, t.rule, t.product_ids, t.skin, t.sort, t.status])
  await q('TRUNCATE TABLE article')
  for (const a of ARTICLES) await q('INSERT INTO article (id,title,cover,summary,content,category,related_product_ids,author,views,sort,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [a.id, a.title, a.cover, a.summary, a.content, a.category, a.related_product_ids, a.author, a.views, a.sort, a.status])

  // 6. 秒杀（复用 id 1–4，换服饰商品 + 滚动时间窗）
  const now = new Date()
  const start = new Date(now.getTime() - 2 * 3600 * 1000)
  const end = new Date(now.getTime() + 22 * 3600 * 1000)
  const fmt = d => d.toISOString().slice(0, 19).replace('T', ' ')
  const [secRows] = await q('SELECT id FROM seckill ORDER BY id')
  for (let i = 0; i < secRows.length && i < SECKILL_PRODUCTS.length; i++) {
    const s = SECKILL_PRODUCTS[i]
    await q('UPDATE seckill SET product_id=?,seckill_price=?,original_price=?,stock=?,sold=?,limit_per_user=1,start_time=?,end_time=?,status=1,sort=? WHERE id=?',
      [s.pid, s.price, s.original, s.stock, s.sold, fmt(start), fmt(end), 4 - i, secRows[i].id])
  }

  // 7. 优惠券（服饰化名称 + 品类券改服饰分类）
  await q("UPDATE coupon SET name='新人满39减5', description='新人专享，全场服饰满39减5' WHERE id=1")
  await q("UPDATE coupon SET name='满99减10', description='全场服饰满99减10' WHERE id=2")
  await q("UPDATE coupon SET name='满199减20', description='全场服饰满199减20' WHERE id=3")
  await q("UPDATE coupon SET name='签到满29减3', description='签到奖励，满29减3' WHERE id=4")
  await q("UPDATE coupon SET name='全场8折券', description='全场服饰8折，满99可用' WHERE id=5")
  await q("UPDATE coupon SET name='无门槛5元券', description='无门槛立减5元' WHERE id=6")
  await q("UPDATE coupon SET name='针织满199减30', category_id=2, description='针织与毛衣品类满199减30' WHERE id=7")
  await q("UPDATE coupon SET name='新人专享满50减15', description='新人专享满50减15' WHERE id=8")
  await q("UPDATE coupon SET name='外套满99减15', category_id=1, description='外套与大衣服类满99减15' WHERE id=9")

  // 8. 消息组 / 会话 / 快捷回复
  const groups = [
    [1, '静页官方客服', 'shop', '您好，我是您的穿搭顾问，尺码面料搭配都可以问我。'],
    [2, '面料与洗护咨询', 'shop', '羊绒羊毛真丝等娇贵面料的养护都可以问我。'],
    [3, '静页订阅号', 'subscription', '【静页上新】秋冬大衣系列已上架。'],
    [4, '订单与售后助手', 'account', '查询物流、申请退换、开发票都可以找我。']
  ]
  for (const [id, name, type, last] of groups) {
    await q('UPDATE message_group SET name=?,type=?,last_content=?,avatar=? WHERE id=?', [name, type, last, `/images/fashion/messages/m${id}.jpg`, id])
  }
  await q('TRUNCATE TABLE chat_record')
  let chatOrder = 0
  for (const gid of [1, 2, 3, 4]) {
    for (const [sender, content] of CHATS[gid]) {
      chatOrder++
      await q('INSERT INTO chat_record (user_id,group_id,sender,content,is_read,created_at) VALUES (?,?,?,?,?,?)',
        [1, gid, sender, content, sender === 'user' ? 1 : 0, fmt(new Date(now.getTime() - (100 - chatOrder) * 60000))])
    }
  }
  const quickReplies = [
    '您好，欢迎来到静页，很高兴为您服务。',
    '请问有什么可以帮您的吗？尺码、面料、搭配都可以问我。',
    '所有服饰支持 7 天无理由退换，顺丰包邮。',
    '现货 24 小时内发出，预售以详情页说明为准。',
    '订单问题请提供订单号，我马上为您查询。',
    '感谢您的支持，祝您穿搭愉快。'
  ]
  const [qrRows] = await q('SELECT id FROM quick_reply ORDER BY id')
  for (let i = 0; i < qrRows.length; i++) await q('UPDATE quick_reply SET content=?,sort=? WHERE id=?', [quickReplies[i % quickReplies.length], i, qrRows[i].id])

  // 9. 通知（活动类服饰化）
  await q("UPDATE notification SET title='秋冬新品上架', content='大衣与针织系列已上架，满 1000 减 120，顺丰包邮。' WHERE id=12")
  await q("UPDATE notification SET title='新券到账', content='恭喜您获得一张针织满 199 减 30 优惠券，已存入卡包。' WHERE id=11")
  await q("UPDATE notification SET content='连续签到 7 天可领大额积分券，今日还未签到哦。' WHERE id=13")

  // 10. 问答（重建服饰问答）
  await q('TRUNCATE TABLE product_qa_reply')
  await q('TRUNCATE TABLE product_qa')
  for (const [pid, question, answer, by] of QA) {
    await q('INSERT INTO product_qa (product_id,user_id,question,answer,answer_by,is_answered,created_at,answered_at) VALUES (?,?,?,?,?,?,?,?)',
      [pid, 1, question, answer, by, 1, fmt(new Date(now.getTime() - 86400000 * 3)), fmt(new Date(now.getTime() - 86400000 * 2))])
  }

  // 11. 订单快照 · 选项 B：改商品名/图/规格/价，重算总额
  const pmap = new Map(PRODUCTS.map(p => [p.id, p]))
  const [items] = await q('SELECT id,order_id,product_id,quantity FROM order_item')
  for (const it of items) {
    const p = pmap.get(it.product_id)
    if (!p) continue
    const spec = p.sizes.length ? `${p.colors[0]} ${p.sizes[Math.min(1, p.sizes.length - 1)]}` : p.colors[0]
    await q('UPDATE order_item SET product_name=?,image=?,price=?,sku_specs=? WHERE id=?',
      [p.name, p.image, p.price, spec, it.id])
  }
  // 重算订单总额 = Σ(price×qty) + freight(0) - discount
  const [ords] = await q('SELECT id,discount_amount FROM orders')
  for (const o of ords) {
    const [[agg]] = await q('SELECT COALESCE(SUM(price*quantity),0) AS goods FROM order_item WHERE order_id=?', [o.id])
    const total = Math.max(0, round2(Number(agg.goods) - Number(o.discount_amount || 0)))
    await q('UPDATE orders SET total_amount=? WHERE id=?', [total, o.id])
  }

  // 12. 售后 / 发票（金额对齐）
  const [asRows] = await q('SELECT id,order_id FROM after_sale')
  for (const a of asRows) {
    const [[oi]] = await q('SELECT price,quantity FROM order_item WHERE order_id=? LIMIT 1', [a.order_id])
    const refund = oi ? round2(Number(oi.price) * Number(oi.quantity)) : 0
    await q("UPDATE after_sale SET reason='尺码偏大，申请退款', refund_amount=? WHERE id=?", [refund, a.id])
  }
  const [invRows] = await q('SELECT id,order_id FROM invoice')
  for (const inv of invRows) {
    const [[o]] = await q('SELECT total_amount FROM orders WHERE id=?', [inv.order_id])
    if (o) await q('UPDATE invoice SET amount=? WHERE id=?', [o.total_amount, inv.id])
  }

  // 13. 评价（重写现有 + 补充服饰评价）
  const [revRows] = await q('SELECT id,product_id FROM review')
  for (const r of revRows) {
    const p = pmap.get(r.product_id) || PRODUCTS[0]
    const content = REVIEW_TPL[r.id % REVIEW_TPL.length].replace('{fabric}', p.fabric).replace('{color}', p.color).replace('{fit}', p.fit)
    await q('UPDATE review SET content=?,rating=5,status=1 WHERE id=?', [content, r.id])
  }
  // 补充评价：引用真实订单商品对
  const [pairs] = await q('SELECT DISTINCT order_id,product_id FROM order_item WHERE product_id IN (1,5,9,15,19,25,29,37,39) LIMIT 9')
  let ri = 0
  for (const pr of pairs) {
    const p = pmap.get(pr.product_id)
    if (!p) continue
    const content = REVIEW_TPL[(ri + 3) % REVIEW_TPL.length].replace('{fabric}', p.fabric).replace('{color}', p.color).replace('{fit}', p.fit)
    await q('INSERT INTO review (order_id,product_id,user_id,rating,content,images,likes,is_essence,status,reply,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      [pr.order_id, pr.product_id, 1, 5, content, '[]', 3 + ri, ri === 0 ? 1 : 0, 1, ri === 0 ? '感谢认可，静页会继续做好面料与版型。' : '', fmt(new Date(now.getTime() - 86400000 * (ri + 1)))])
    ri++
  }

  await conn.commit()
  await q('SET FOREIGN_KEY_CHECKS=1')

  // 校验
  const [[chk]] = await q(`SELECT
    (SELECT COUNT(*) FROM category) cats,
    (SELECT COUNT(*) FROM product) prods,
    (SELECT COUNT(*) FROM product_sku) skus,
    (SELECT COUNT(*) FROM product p WHERE p.stock <> (SELECT COALESCE(SUM(stock),0) FROM product_sku s WHERE s.product_id=p.id)) stock_mismatch,
    (SELECT COUNT(*) FROM product WHERE name LIKE '%香蕉%' OR name LIKE '%车厘子%' OR name LIKE '%口红%' OR name LIKE '%手机%' OR name LIKE '%面膜%' OR name LIKE '%沙发%') bad_name`)
  console.log('替换完成：', JSON.stringify(chk))
  console.log(`分类 ${chk.cats}（应28）/ 商品 ${chk.prods}（应40）/ SKU ${chk.skus} / stock不一致 ${chk.stock_mismatch}（应0）/ 穿帮名 ${chk.bad_name}（应0）`)
} catch (e) {
  await conn.rollback()
  await q('SET FOREIGN_KEY_CHECKS=1')
  console.error('替换失败已回滚：', e.message)
  process.exitCode = 1
} finally {
  conn.release()
  await pool.end()
}