// 图片接入：主图改色码路径、商品图集、SKU 变体图、新增色阶；不动订单/购物车/评价。
// 用法：node scripts/seed/apply-image-integration.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'
import { config } from '../../src/config.js'
import { PRODUCTS, buildSkus } from './fashion-seed.mjs'

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const IMAGE_ROOT = path.resolve(SCRIPT_DIR, '../../../micro-mall/public')
const localPath = url => path.join(IMAGE_ROOT, url.replace(/^\//, ''))

const allSkus = buildSkus()
const checks = []
for (const p of PRODUCTS) {
  checks.push(p.image, ...(p.gallery || []))
}
checks.push(...allSkus.map(s => s.image))
checks.push(
  '/images/fashion/editorial/look-winter-layering.jpg',
  '/images/fashion/editorial/look-commute-capsule.jpg',
  '/images/fashion/editorial/look-fabric-flatlay.jpg'
)
const missing = [...new Set(checks)].filter(url => !fs.existsSync(localPath(url)))
if (missing.length) {
  console.error('缺少图片，已中止：\n' + missing.map(m => ' - ' + m).join('\n'))
  process.exit(1)
}

const pool = mysql.createPool({ ...config.db, waitForConnections: true, connectionLimit: 5, decimalNumbers: true })
const conn = await pool.getConnection()
const q = (sql, p) => conn.query(sql, p)
const skuByProduct = new Map()
for (const s of allSkus) {
  if (!skuByProduct.has(s.product_id)) skuByProduct.set(s.product_id, [])
  skuByProduct.get(s.product_id).push(s)
}
const comboOf = specsStr => {
  try {
    const arr = JSON.parse(specsStr || '[]')
    const color = arr.find(x => x.name === '颜色')?.value || ''
    const size = arr.find(x => x.name === '尺码')?.value || '均码'
    return `${color}|${size}`
  } catch { return '' }
}

try {
  await conn.beginTransaction()
  let newSkus = 0
  let updatedSkus = 0
  let galleryRows = 0

  for (const p of PRODUCTS) {
    await q('UPDATE product SET specs=?, image=?, rich_detail=? WHERE id=?',
      [p.specs, p.image, p.rich_detail, p.id])

    await q('DELETE FROM product_image WHERE product_id=?', [p.id])
    for (let i = 0; i < p.gallery.length; i++) {
      await q('INSERT INTO product_image (product_id,url,sort) VALUES (?,?,?)', [p.id, p.gallery[i], i])
      galleryRows++
    }

    const [existing] = await q('SELECT id,specs,image FROM product_sku WHERE product_id=?', [p.id])
    const existMap = new Map(existing.map(row => [comboOf(row.specs), row]))
    for (const s of skuByProduct.get(p.id) || []) {
      const key = comboOf(s.specs)
      const row = existMap.get(key)
      if (row) {
        if (row.image !== s.image) {
          await q('UPDATE product_sku SET image=? WHERE id=?', [s.image, row.id])
        }
        updatedSkus++
      } else {
        await q('INSERT INTO product_sku (product_id,sku_code,specs,price,stock,image,status) VALUES (?,?,?,?,?,?,?)',
          [s.product_id, s.sku_code, s.specs, s.price, s.stock, s.image, s.status])
        newSkus++
      }
    }
    await q('UPDATE product SET stock=(SELECT COALESCE(SUM(stock),0) FROM product_sku WHERE product_id=?) WHERE id=?', [p.id, p.id])
  }

  // 专题 / 文章封面：只保留横版可用的 Lookbook；竖版在横版容器会裁头
  await q("UPDATE topic SET cover='/images/fashion/editorial/look-winter-layering.jpg' WHERE id=1")
  await q("UPDATE topic SET cover='/images/fashion/banners/b3.jpg' WHERE id=3")
  await q("UPDATE article SET cover='/images/fashion/banners/b3.jpg' WHERE id=3")
  await q("UPDATE article SET cover='/images/fashion/products/p37-snd-main.jpg' WHERE id=4")
  await q("UPDATE article SET cover='/images/fashion/products/p39-esp-main.jpg' WHERE id=5")

  await conn.commit()

  const [[chk]] = await q(`SELECT
    (SELECT COUNT(*) FROM product_image) images,
    (SELECT COUNT(*) FROM product_sku) skus,
    (SELECT COUNT(*) FROM product p WHERE p.stock <> (SELECT COALESCE(SUM(stock),0) FROM product_sku s WHERE s.product_id=p.id)) stock_mismatch,
    (SELECT COUNT(*) FROM product WHERE image NOT LIKE '/images/fashion/products/p%-main.jpg') bad_image,
    (SELECT COUNT(*) FROM product_image WHERE url NOT LIKE '/images/fashion/%') bad_gallery`)
  console.log(`图片接入完成：新增 SKU ${newSkus} / 校验 SKU ${updatedSkus} / 图集 ${galleryRows} 行`)
  console.log('校验：', JSON.stringify(chk))
} catch (e) {
  await conn.rollback()
  console.error('图片接入失败已回滚：', e.message)
  process.exitCode = 1
} finally {
  conn.release()
  await pool.end()
}
