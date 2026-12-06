// 历史初始化脚本（旧商城种子，不用于当前服饰库）。
// 初始化数据库：执行 schema.sql + 写入种子数据（幂等：已有数据则跳过种子）
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
import { config } from '../../src/config.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const schema = fs.readFileSync(path.resolve(__dirname, '../../sql/schema.sql'), 'utf8')

const base = { host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password }

const conn = await mysql.createConnection({ ...base, multipleStatements: true })
await conn.query(schema)
await conn.end()
console.log('[init-db] schema 执行完成')

const db = await mysql.createConnection({ ...base, database: config.db.database })
const [[{ n }]] = await db.query('SELECT COUNT(*) AS n FROM admin_user')
if (n > 0) {
  console.log('[init-db] 已存在数据，跳过种子')
  await db.end()
  process.exit(0)
}

const ins = async (table, cols, rows) => {
  if (!rows.length) return
  const ph = rows.map(() => `(${cols.map(() => '?').join(',')})`).join(',')
  await db.query(`INSERT INTO ${table} (${cols.join(',')}) VALUES ${ph}`, rows.flat())
}

const hash = bcrypt.hashSync('123456', 10)
await ins('admin_user', ['username', 'password_hash', 'nickname', 'role', 'login_place'], [
  ['admin', hash, '超级管理员', 'admin', '广东']
])
await ins('user', ['username', 'password_hash', 'nickname'], [
  ['test', hash, '王女士']
])

// 分类：一级 6 个 + 二级若干（编号规则同书本：1/101/201…）
await ins('category', ['id', 'name', 'level', 'parent_id', 'code', 'image', 'sort'], [
  [1, '潮流女装', 1, null, 1, '/images/categories/c1.jpg', 1],
  [101, '羽绒服', 2, 1, 101, '/images/categories/c101.jpg', 1],
  [102, '毛呢大衣', 2, 1, 102, '/images/categories/c102.jpg', 2],
  [103, '连衣裙', 2, 1, 103, '/images/categories/c103.jpg', 3],
  [2, '食品', 1, null, 2, '/images/categories/c2.jpg', 2],
  [201, '休闲零食', 2, 2, 201, '/images/categories/c201.jpg', 1],
  [202, '生鲜果蔬', 2, 2, 202, '/images/categories/c202.jpg', 2],
  [203, '饮料汽水', 2, 2, 203, '/images/categories/c203.jpg', 3],
  [3, '珠宝配饰', 1, null, 3, '/images/categories/c3.jpg', 3],
  [301, '时尚饰品', 2, 3, 301, '/images/categories/c301.jpg', 1],
  [302, '品质手表', 2, 3, 302, '/images/categories/c302.jpg', 2],
  [4, '日用百货', 1, null, 4, '/images/categories/c4.jpg', 4],
  [401, '家居收纳', 2, 4, 401, '/images/categories/c401.jpg', 1],
  [5, '手机数码', 1, null, 5, '/images/categories/c5.jpg', 5],
  [501, '手机配件', 2, 5, 501, '/images/categories/c501.jpg', 1],
  [6, '户外运动', 1, null, 6, '/images/categories/c6.jpg', 6],
  [601, '健身器材', 2, 6, 601, '/images/categories/c601.jpg', 1],
  // 新增分类：美妆护肤（一级）及子分类、数码子分类、女装子分类（前端不展示分类图，image 留空）
  [7, '美妆护肤', 1, null, 7, '', 7],
  [701, '面膜', 2, 7, 701, '', 1],
  [702, '口红唇彩', 2, 7, 702, '', 2],
  [703, '护肤套装', 2, 7, 703, '', 3],
  [502, '智能手机', 2, 5, 502, '', 2],
  [503, '耳机音响', 2, 5, 503, '', 3],
  [104, '休闲服饰', 2, 1, 104, '', 4]
])

// 商品：覆盖上新/热销/排行，供首页与后台演示
const products = [
  [1, '羽绒服女冬季新款', 299, 399, 101, 50, 320, 0, '潮流女装', 'M/L/XL', '含绒量90%，防风保暖，冬季必备。', '/images/products/p1.jpg', 0, 1],
  [2, '毛呢大衣女中长款', 199, 259, 102, 40, 210, 0, '潮流女装', 'S/M/L', '双面呢料，垂坠有型，通勤百搭。', '/images/products/p2.jpg', 0, 1],
  [3, '连衣裙法式复古', 128, 168, 103, 60, 180, 0, '潮流女装', 'S/M/L', '收腰显瘦，春秋百搭款。', '/images/products/p3.jpg', 1, 1],
  [4, '懒人小沙发', 128, null, 401, 30, 90, 10, '日用百货', '单人位', '榻榻米懒人沙发，轻松看书社交办公。', '/images/products/p4.jpg', 1, 0],
  [5, '减压弹力球', 89, null, 601, 100, 60, 0, '户外运动', '标准7号', '耐磨防滑，手感出色。', '/images/products/p5.jpg', 1, 0],
  [6, '简约一字夹发夹', 12.8, null, 301, 200, 45, 5, '珠宝配饰', '10只装', '简约百搭，不伤发。', '/images/products/p6.jpg', 1, 0],
  [7, '毛绒小兔子耳朵发夹', 9.9, null, 301, 150, 30, 5, '珠宝配饰', '一对装', '软萌可爱，秋冬必备。', '/images/products/p7.jpg', 1, 0],
  [8, '进口香蕉', 5.9, 7.9, 202, 500, 800, 0, '生鲜果蔬', '约500g/份', '香甜软糯，现摘现发。', '/images/products/p8.jpg', 0, 1],
  [9, '烟台苹果', 6.9, 9.9, 202, 300, 650, 0, '生鲜果蔬', '约500g/3个', '脆甜多汁，产地直发。', '/images/products/p9.jpg', 0, 1],
  [10, '智利车厘子', 26.8, 39.9, 202, 120, 400, 0, '生鲜果蔬', '约250g/盒', '果大核小，新鲜直达。', '/images/products/p10.jpg', 0, 1],
  [11, '葡萄柚', 10, null, 202, 20, 10, 0, '生鲜果蔬', '2个装', '富含维C，清新爽口。', '/images/products/p11.jpg', 0, 0],
  [12, '葡萄', 10, null, 202, 20, 12, 0, '生鲜果蔬', '500g', '无籽甜葡萄，颗粒饱满。', '/images/products/p12.jpg', 0, 0],
  [13, '西红柿', 3, null, 202, 20, 15, 0, '生鲜果蔬', '500g', '沙瓤多汁，生熟皆宜。', '/images/products/p13.jpg', 0, 0],
  [14, '生菜', 6, null, 202, 20, 18, 0, '生鲜果蔬', '300g', '新鲜脆嫩，沙拉必备。', '/images/products/p14.jpg', 0, 0],
  [15, '菠菜', 4, null, 202, 50, 22, 0, '生鲜果蔬', '300g', '绿叶鲜嫩，营养丰富。', '/images/products/p15.jpg', 0, 0],
  [16, '脐橙', 8, null, 202, 50, 26, 0, '生鲜果蔬', '500g', '赣南脐橙，甜度高。', '/images/products/p16.jpg', 0, 0],
  [17, '香菇', 8, null, 202, 500, 30, 0, '生鲜果蔬', '250g', '肉厚味鲜，煲汤佳品。', '/images/products/p17.jpg', 0, 0],
  [18, '休闲零食大礼包', 39.9, 59.9, 201, 80, 150, 0, '休闲零食', '混合装', '追剧必备，多种口味一次满足。', '/images/products/p18.jpg', 0, 0],
  [19, '饮料汽水整箱', 29.9, null, 203, 90, 120, 0, '饮料汽水', '330ml*12', '冰爽畅快，整箱更划算。', '/images/products/p19.jpg', 0, 0],
  [20, '智能手表', 199, 299, 302, 25, 70, 0, '品质手表', '46mm', '心率监测，多种运动模式。', '/images/products/p20.jpg', 0, 0],
  // 美妆护肤（分类 701/702/703）
  [21, '丝绒哑光正红口红', 99, 159, 702, 200, 560, 0, '美妆护肤', '正红色', '丝绒哑光质地，持久不脱色，显白不拔干。', '/images/products/p21.jpg', 1, 1],
  [22, '玻尿酸补水保湿面膜', 69, 99, 701, 300, 820, 0, '美妆护肤', '10片装', '深层补水，温和修护，敏感肌可用。', '/images/products/p22.jpg', 0, 1],
  [23, '雾面哑光粉裸口红', 89, 139, 702, 180, 340, 0, '美妆护肤', '粉裸色', '雾面妆效，日常通勤百搭，滋润显色。', '/images/products/p23.jpg', 1, 0],
  [24, '镜面水光唇釉', 79, 119, 702, 220, 610, 0, '美妆护肤', '豆沙色', '镜面水光，成膜不沾杯，丰唇显气色。', '/images/products/p24.jpg', 1, 1],
  [25, '焕颜护肤三件套', 299, 459, 703, 80, 230, 0, '美妆护肤', '洁面+水+乳', '洁面水乳一套搞定，补水保湿提亮肤色。', '/images/products/p25.jpg', 0, 1],
  [26, '氨基酸温和洁面乳', 59, 89, 703, 260, 450, 0, '美妆护肤', '120g', '氨基酸配方，温和洁净不紧绷，敏感肌适用。', '/images/products/p26.jpg', 0, 0],
  // 手机数码（分类 502/503/501）
  [27, '5G全网通智能手机', 1999, 2499, 502, 50, 320, 0, '手机数码', '8+256G', '6.7英寸大屏，5000mAh大电池，高清三摄。', '/images/products/p27.jpg', 1, 1],
  [28, '拍照旗舰智能手机', 2599, 3199, 502, 40, 210, 0, '手机数码', '12+256G', '旗舰影像，1亿像素主摄，快充长续航。', '/images/products/p28.jpg', 0, 1],
  [29, '真无线蓝牙耳机', 199, 299, 503, 120, 540, 0, '手机数码', '白色', '主动降噪，入耳检测，单次续航6小时。', '/images/products/p29.jpg', 1, 1],
  [30, '便携蓝牙音箱', 159, 229, 503, 100, 280, 0, '手机数码', '黑色', '360°环绕音效，IPX5防水，户外便携。', '/images/products/p30.jpg', 0, 0],
  [31, '大容量移动电源', 129, 179, 501, 150, 390, 0, '手机数码', '20000mAh', '22.5W快充，双向快充，数显电量。', '/images/products/p31.jpg', 1, 0],
  [32, '磁吸无线充电器', 89, 129, 501, 200, 460, 0, '手机数码', '15W', '磁吸对准，15W无线快充，兼容多机型。', '/images/products/p32.jpg', 0, 1],
  // 日用百货 / 家居收纳（分类 401）
  [33, '简约陶瓷餐具套装', 158, 218, 401, 90, 170, 0, '日用百货', '6件套', '简约ins风，釉下彩工艺，微波炉适用。', '/images/products/p33.jpg', 0, 0],
  [34, '记忆棉护颈枕', 128, 188, 401, 110, 260, 0, '日用百货', '标准款', '慢回弹记忆棉，人体工学护颈，改善睡眠。', '/images/products/p34.jpg', 1, 1],
  [35, '桌面分格收纳盒', 49, 79, 401, 180, 310, 0, '日用百货', '木质款', '多格分区，收纳文具杂物，桌面整洁。', '/images/products/p35.jpg', 1, 0],
  [36, '香薰蜡烛礼盒装', 118, 168, 401, 70, 150, 10, '日用百货', '3杯装', '天然大豆蜡，持久留香，送礼自用皆宜。', '/images/products/p36.jpg', 0, 1],
  // 潮流女装 / 休闲服饰（分类 104）
  [37, '宽松连帽卫衣', 138, 198, 104, 130, 290, 0, '潮流女装', 'M/L/XL', '加绒加厚，宽松版型，秋冬百搭。', '/images/products/p37.jpg', 1, 1],
  [38, '高腰直筒牛仔裤', 159, 229, 104, 100, 240, 0, '潮流女装', '26/27/28/29', '高腰显瘦，直筒版型，遮肉显腿直。', '/images/products/p38.jpg', 0, 0],
  [39, '纯棉圆领短袖T恤', 59, 89, 104, 250, 520, 0, '潮流女装', 'S/M/L/XL', '100%纯棉，亲肤透气，基础百搭款。', '/images/products/p39.jpg', 1, 0],
  [40, '软糯针织开衫', 129, 179, 104, 110, 200, 0, '潮流女装', '均码', '软糯亲肤，单排扣设计，春秋外搭。', '/images/products/p40.jpg', 0, 1]
]
await ins('product', ['id', 'name', 'price', 'original_price', 'category_id', 'stock', 'sales', 'freight', 'brand', 'specs', 'description', 'image', 'is_new', 'is_hot'], products)

const album = []
for (const p of products.filter(p => [1, 2, 3, 8, 9, 10].includes(p[0]))) {
  album.push([p[0], p[11], 0], [p[0], p[11].replace('.jpg', '_2.jpg'), 1])
}
await ins('product_image', ['product_id', 'url', 'sort'], album)

await ins('message_group', ['id', 'name', 'type', 'avatar', 'last_content', 'last_time'], [
  [1, '食品旗舰店', 'shop', '/images/messages/m1.jpg', '您有一店铺消息', '2026-11-30 10:00:00'],
  [2, '水果旗舰店', 'shop', '/images/messages/m2.jpg', '亲爱的顾客：', '2026-11-29 09:00:00'],
  [3, '订阅号消息', 'subscription', '/images/messages/m3.jpg', '水果旗舰店：【新到水果】', '2026-11-28 08:00:00'],
  [4, '消息号内容', 'account', '/images/messages/m4.jpg', '食品旗舰店：大量新品到货', '2026-11-27 08:00:00']
])
await ins('chat_record', ['user_id', 'group_id', 'sender', 'content'], [
  [1, 1, 'service', '您好，欢迎光临食品旗舰店！请问有什么可以帮您？'],
  [1, 1, 'user', '请问本周有什么优惠？'],
  [1, 1, 'service', '本周生鲜满39减5，欢迎选购～']
])

// 历史订单：2026 年每月 2 单（已完成），供后台成交额/订单数图表聚合
const orders = []
const orderItems = []
let oid = 0
for (let m = 1; m <= 12; m++) {
  for (let k = 1; k <= 2; k++) {
    oid++
    const mm = String(m).padStart(2, '0')
    const total = 59.9 + ((m * 53 + k * 29) % 400)
    const created = `2026-${mm}-${10 + k} 10:00:00`
    orders.push([oid, `SO2026${mm}${k}01`, 1, total, 'completed', '王女士', '广东省东莞市大学路1号', created, created, `2026-${mm}-${12 + k} 10:00:00`])
    const p = products[(m + k) % products.length]
    orderItems.push([oid, p[0], p[1], p[11], total, 1])
  }
}
// 当前演示订单：覆盖各状态（待付款/待收货/待评价/售后中）
orders.push(
  [25, 'SO2026120101', 1, 12.8, 'pending_payment', '王女士', '广东省东莞市大学路1号', '2026-12-01 09:00:00', null, null],
  [26, 'SO2026113001', 1, 32.7, 'pending_receipt', '王女士', '广东省东莞市大学路1号', '2026-11-30 09:00:00', '2026-11-30 09:05:00', null],
  [27, 'SO2026112801', 1, 6.9, 'pending_review', '王女士', '广东省东莞市大学路1号', '2026-11-28 09:00:00', '2026-11-28 09:05:00', '2026-11-30 10:00:00'],
  [28, 'SO2026112601', 1, 26.8, 'after_sale', '王女士', '广东省东莞市大学路1号', '2026-11-26 09:00:00', '2026-11-26 09:05:00', '2026-11-29 10:00:00']
)
orderItems.push(
  [25, 6, '简约一字夹发夹', '/images/products/p6.jpg', 12.8, 1],
  [26, 8, '进口香蕉', '/images/products/p8.jpg', 5.9, 1],
  [26, 10, '智利车厘子', '/images/products/p10.jpg', 26.8, 1],
  [27, 9, '烟台苹果', '/images/products/p9.jpg', 6.9, 1],
  [28, 10, '智利车厘子', '/images/products/p10.jpg', 26.8, 1]
)
await ins('orders', ['id', 'order_no', 'user_id', 'total_amount', 'status', 'receiver', 'address', 'created_at', 'paid_at', 'received_at'], orders)
await ins('order_item', ['order_id', 'product_id', 'product_name', 'image', 'price', 'quantity'], orderItems)

await ins('review', ['order_id', 'product_id', 'user_id', 'rating', 'content'], [
  [1, products[1 % products.length][0], 1, 5, '质量不错，物流很快，好评！']
])
await ins('after_sale', ['order_id', 'user_id', 'reason', 'status', 'refund_amount'], [
  [28, 1, '收到时已有压伤，申请退款', 'processing', 26.8]
])
await ins('cart_item', ['user_id', 'product_id', 'quantity', 'checked'], [
  [1, 8, 1, 1],
  [1, 9, 2, 1],
  [1, 10, 1, 1]
])
await ins('visit_log', ['path'], Array.from({ length: 121 }, () => ['/']))

// 地址簿 / 优惠券：供结算选地址、选券演示
await ins('address', ['user_id', 'receiver', 'phone', 'detail', 'is_default'], [
  [1, '王女士', '13800138000', '广东省东莞市大学路1号', 1]
])
await ins('coupon', ['id','name','type','amount','discount','min_amount','category_id','valid_days','points_cost','status','total_count','received_count','per_user_limit','description'], [
  [1, '新人满39减5', 'new_user', 5, null, 39, null, 7, 0, 1, 0, 0, 1, '新人专享，满39元可用'],
  [2, '满99减10', 'full_reduction', 10, null, 99, null, 15, 800, 1, 0, 0, 1, '积分兑换，满99元可用'],
  [3, '满199减20', 'full_reduction', 20, null, 199, null, 30, 1500, 1, 0, 0, 1, '积分兑换，满199元可用'],
  [4, '签到满29减3', 'full_reduction', 3, null, 29, null, 7, 300, 1, 0, 0, 1, '积分兑换，满29元可用'],
  [5, '全场8折券', 'discount', 0, 0.80, 99, null, 7, 0, 1, 0, 0, 1, '全场商品8折，满99元可用'],
  [6, '无门槛5元券', 'no_threshold', 5, null, 0, null, 7, 0, 1, 0, 0, 1, '无门槛立减5元'],
  [7, '美妆满199减30', 'category', 30, null, 199, 7, 15, 0, 1, 0, 0, 1, '限美妆护肤分类商品'],
  [8, '新人专享满50减15', 'new_user', 15, null, 50, null, 7, 0, 1, 0, 0, 1, '新人专享，满50元可用'],
  [9, '数码满99减15', 'category', 15, null, 99, 5, 15, 0, 1, 0, 0, 1, '限手机数码分类商品']
])
await ins('user_coupon', ['user_id', 'coupon_id', 'status', 'expire_at'], [
  [1, 1, 'unused', '2026-12-20 23:59:59'],
  [1, 2, 'unused', '2026-12-25 23:59:59'],
  [1, 3, 'unused', '2027-01-01 23:59:59']
])
// 秒杀活动：3 个进行中（不同进度）+ 1 个即将开始，时间相对 NOW 保证长期有效
await db.query(`INSERT INTO seckill (id,product_id,seckill_price,original_price,stock,sold,limit_per_user,start_time,end_time,status,sort) VALUES
  (1,10,16.80,26.80,50,20,2,DATE_SUB(NOW(),INTERVAL 1 DAY),DATE_ADD(NOW(),INTERVAL 1 DAY),1,10),
  (2,3,88.00,128.00,30,9,1,DATE_SUB(NOW(),INTERVAL 1 DAY),DATE_ADD(NOW(),INTERVAL 1 DAY),1,9),
  (3,6,6.80,12.80,100,60,3,DATE_SUB(NOW(),INTERVAL 1 DAY),DATE_ADD(NOW(),INTERVAL 1 DAY),1,8),
  (4,2,139.00,199.00,20,0,1,DATE_ADD(NOW(),INTERVAL 2 HOUR),DATE_ADD(NOW(),INTERVAL 26 HOUR),1,7)`)

// 客服快捷回复
await ins('quick_reply', ['id', 'content', 'sort'], [
  [1, '亲，您好，欢迎光临微商城，很高兴为您服务~', 10],
  [2, '请问有什么可以帮您的吗？', 9],
  [3, '商品都是正品保障，支持 7 天无理由退换货哦~', 8],
  [4, '现货商品一般 24 小时内发货，预售商品以详情页说明为准。', 7],
  [5, '订单问题请您提供一下订单号，我马上为您查询~', 6],
  [6, '感谢您的支持，祝您购物愉快！', 5]
])

// 首页轮播图
await ins('banner', ['id', 'image', 'title', 'link', 'sort', 'status'], [
  [1, '/images/banners/b1.jpg', '限时秒杀 特惠抢购', '/seckill', 30, 1],
  [2, '/images/banners/b2.jpg', '品质好物 焕新上市', '/product/1', 20, 1],
  [3, '/images/banners/b3.jpg', '新人专享 领券立减', '/coupons', 10, 1]
])

// ===== 内容批：商品短视频 + 图文富文本详情（离线视频 public/videos/demo.mp4）=====
const richDetails = {
  1: `<h3>商品参数</h3><table border="1" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:13px"><tr><td>品名</td><td>羽绒服女冬季新款</td></tr><tr><td>含绒量</td><td>90% 白鸭绒</td></tr><tr><td>尺码</td><td>M / L / XL</td></tr></table><h3>细节展示</h3><p><img src="/images/products/p1_2.jpg" style="width:100%;border-radius:8px"/></p><p>高密度锁绒工艺，防风保暖，冬季必备。</p>`,
  21: `<h3>商品参数</h3><table border="1" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:13px"><tr><td>品名</td><td>丝绒哑光正红口红</td></tr><tr><td>质地</td><td>丝绒哑光</td></tr><tr><td>特点</td><td>持久不脱色，显白不拔干</td></tr></table><h3>试色展示</h3><p><img src="/images/products/p21.jpg" style="width:100%;border-radius:8px"/></p>`,
  27: `<h3>商品参数</h3><table border="1" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:13px"><tr><td>品名</td><td>5G全网通智能手机</td></tr><tr><td>内存</td><td>8+256G</td></tr><tr><td>电池</td><td>5000mAh</td></tr></table><h3>外观展示</h3><p><img src="/images/products/p27.jpg" style="width:100%;border-radius:8px"/></p>`,
  29: `<h3>商品参数</h3><table border="1" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:13px"><tr><td>品名</td><td>真无线蓝牙耳机</td></tr><tr><td>续航</td><td>单次 6 小时</td></tr><tr><td>特点</td><td>主动降噪</td></tr></table><h3>佩戴展示</h3><p><img src="/images/products/p29.jpg" style="width:100%;border-radius:8px"/></p>`
}
for (const [id, html] of Object.entries(richDetails)) {
  await db.query('UPDATE product SET video_url = ?, rich_detail = ? WHERE id = ?', ['/videos/demo.mp4', html, Number(id)])
}
// 评价晒图 / 点赞 / 精华
await db.query(`UPDATE review SET is_essence = 1, likes = 12, images = ? WHERE id = 1`,
  [JSON.stringify(['/images/products/p1.jpg', '/images/products/p1_2.jpg'])])
await db.query(`UPDATE review SET is_essence = 0, likes = 5, images = ? WHERE id = 2`,
  [JSON.stringify(['/images/products/p21.jpg'])])

// 资讯 / 攻略文章
await ins('article', ['id', 'title', 'cover', 'summary', 'content', 'category', 'related_product_ids', 'author', 'sort', 'status'], [
  [1, '冬季羽绒服选购指南：保暖不臃肿的秘密', '/images/banners/b2.jpg', '从含绒量、蓬松度到版型，一文教你挑到又暖又显瘦的羽绒服。',
   '<p>选羽绒服核心看三点：含绒量（80%+）、蓬松度、充绒量。</p><p><img src="/images/products/p1.jpg" style="width:100%;border-radius:8px"/></p>', '选购指南', '1,2', '微商城编辑部', 50, 1],
  [2, '口红怎么选不踩雷？黄皮友好色号盘点', '/images/products/p21.jpg', '不同肤色该挑什么色号？看完不踩雷。',
   '<p>暖黄皮适合红棕、枫叶、正红；冷白皮驾驭玫红更出彩。</p><p><img src="/images/products/p21.jpg" style="width:100%;border-radius:8px"/></p>', '选购指南', '21,23,24', '微商城编辑部', 40, 1],
  [3, '真无线耳机使用技巧：让降噪效果翻倍', '/images/products/p29.jpg', '降噪耳机怎么戴怎么调？几个小技巧告诉你。',
   '<p>选合适耳塞套保证密闭性；通勤开强降噪，办公室开通透模式。</p><p><img src="/images/products/p29.jpg" style="width:100%;border-radius:8px"/></p>', '使用技巧', '29', '微商城编辑部', 30, 1],
  [4, '新品速递：5G 智能手机集中盘点', '/images/products/p27.jpg', '近期上新的 5G 手机都有哪些亮点？',
   '<p>大屏、大电池、高清影像成为标配。</p><p><img src="/images/products/p27.jpg" style="width:100%;border-radius:8px"/></p>', '新品资讯', '27,28', '微商城编辑部', 20, 1],
  [5, '护肤套装正确使用顺序，别再瞎涂了', '/images/products/p25.jpg', '洁面水乳顺序错了等于白涂。',
   '<p>正确顺序：洁面 → 爽肤水 → 精华 → 乳液 → 面霜。</p><p><img src="/images/products/p25.jpg" style="width:100%;border-radius:8px"/></p>', '使用技巧', '25,22', '微商城编辑部', 10, 1]
])
// 专题 / 活动页
await ins('topic', ['id', 'title', 'subtitle', 'cover', 'rule', 'product_ids', 'skin', 'sort', 'status'], [
  [1, '新春好物节', '年味好物 一站购齐', '/images/banners/b1.jpg', '活动期间全场满 199 减 30，限时秒杀低至 5 折。', '1,2,8,9,10', 'spring', 50, 1],
  [2, '开学季焕新', '新学年 新装备', '/images/banners/b3.jpg', '数码 / 文具满 99 减 15，组合购更划算。', '27,29,31,35', '', 40, 1],
  [3, '美妆焕新季', '焕亮肌肤 从这一套开始', '/images/products/p25.jpg', '美妆护肤满 199 减 30，限时赠好礼。', '21,22,23,24,25,26', '', 30, 1]
])

const [[pc]] = await db.query('SELECT COUNT(*) AS c FROM product')
const [[cc]] = await db.query('SELECT COUNT(*) AS c FROM category')
const [[oc]] = await db.query('SELECT COUNT(*) AS c FROM orders')
console.log(`[init-db] 种子完成：分类 ${cc.c}，商品 ${pc.c}，订单 ${oc.c}；账号 admin/123456（后台）、test/123456（前台）`)
await db.end()
