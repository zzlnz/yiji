/**
 * 分享海报生成（纯 Canvas，离线可用，零外部依赖）
 * 输入：product 对象（id/name/price/cover/brand）
 * 输出：Promise<HTMLCanvasElement>
 * 二维码区域用自绘点阵（不真正编码 URL，视觉占位），下方附"扫码下单"提示
 */

// 加载图片：HTMLCanvasElement.drawImage 必需
const loadImage = src => new Promise((resolve, reject) => {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => resolve(img)
  img.onerror = () => reject(new Error('图片加载失败'))
  img.src = src
})

// 绘制一个自绘"二维码"占位块（46x46 点阵 + 三个大定位方块）
const drawFakeQR = (ctx, x, y, size, seed) => {
  const modules = 38 // 点阵密度
  const cell = size / modules
  ctx.fillStyle = '#000'
  // 伪随机（seed 决定，保证同一商品每次结果一致）
  let s = 0
  for (let i = 0; i < modules; i++) s = (s * 9301 + 49297) % 233280
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      // 跳过三个定位角（7x7 区域）
      const inCorner =
        (r < 7 && c < 7) ||
        (r < 7 && c >= modules - 7) ||
        (r >= modules - 7 && c < 7)
      if (inCorner) continue
      if (rnd() > 0.5) {
        ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell))
      }
    }
  }
  // 三个定位方块
  const drawFinder = (cx, cy) => {
    const fx = x + cx * cell, fy = y + cy * cell, fs = 7 * cell
    ctx.fillRect(fx, fy, fs, fs)
    ctx.fillStyle = '#fff'
    ctx.fillRect(fx + cell, fy + cell, fs - cell * 2, fs - cell * 2)
    ctx.fillStyle = '#000'
    ctx.fillRect(fx + cell * 2, fy + cell * 2, fs - cell * 4, fs - cell * 4)
  }
  drawFinder(0, 0)
  drawFinder(modules - 7, 0)
  drawFinder(0, modules - 7)
}

/**
 * 生成商品分享海报
 * @param {Object} product - { id, name, price, cover, brand }
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function generateProductPoster(product) {
  const W = 750, H = 1200 // 2x 尺寸，展示清晰

  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')

  // 背景渐变
  const grad = ctx.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, '#fff1f0')
  grad.addColorStop(1, '#ffe8e6')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // 顶部装饰条（品牌 logo 占位 + slogan）
  ctx.fillStyle = '#ee0a24'
  ctx.fillRect(0, 0, W, 100)
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 30px sans-serif'
  ctx.fillText('衣集 YIJI', 40, 62)
  ctx.font = '18px sans-serif'
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.textAlign = 'right'
  ctx.fillText('精选好物 · 限时优惠', W - 40, 62)
  ctx.textAlign = 'left'

  // 商品图
  let imgH = 560
  try {
    const img = await loadImage(product.cover)
    const ratio = img.width / img.height
    let drawW = 560, drawH = 560 / ratio
    if (drawH > 560) { drawH = 560; drawW = 560 * ratio }
    const dx = (W - drawW) / 2, dy = 130
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.2)'
    ctx.shadowBlur = 20
    ctx.shadowOffsetY = 6
    ctx.fillStyle = '#fff'
    // 圆角矩形
    const rx = 95, ry = 130, rw = 560, rh = 560, rr = 24
    ctx.beginPath()
    ctx.moveTo(rx + rr, ry)
    ctx.lineTo(rx + rw - rr, ry); ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr)
    ctx.lineTo(rx + rw, ry + rh - rr); ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh)
    ctx.lineTo(rx + rr, ry + rh); ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr)
    ctx.lineTo(rx, ry + rr); ctx.quadraticCurveTo(rx, ry, rx + rr, ry)
    ctx.closePath(); ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(rx + rr, ry + 10)
    ctx.lineTo(rx + rw - rr, ry + 10); ctx.quadraticCurveTo(rx + rw, ry + 10, rx + rw, ry + rr + 10)
    ctx.lineTo(rx + rw, ry + rh - rr - 10); ctx.quadraticCurveTo(rx + rw, ry + rh - 10, rx + rw - rr, ry + rh - 10)
    ctx.lineTo(rx + rr, ry + rh - 10); ctx.quadraticCurveTo(rx, ry + rh - 10, rx, ry + rh - rr - 10)
    ctx.lineTo(rx, ry + rr + 10); ctx.quadraticCurveTo(rx, ry + 10, rx + rr, ry + 10)
    ctx.closePath(); ctx.clip()
    ctx.drawImage(img, rx + (rw - drawW) / 2, ry + (rh - drawH) / 2, drawW, drawH)
    ctx.restore()
    imgH = rh
  } catch {
    // 降级：用占位色块
    ctx.fillStyle = '#f2f3f5'
    ctx.fillRect(95, 130, 560, 560)
    ctx.fillStyle = '#969799'
    ctx.font = '24px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('📦 商品图片加载中', W / 2, 410)
    ctx.textAlign = 'left'
  }

  // 商品名 + 品牌
  const infoY = 130 + imgH + 40
  ctx.fillStyle = '#323233'
  ctx.font = 'bold 28px sans-serif'
  // 商品名最多 2 行
  const name = product.name || '精选商品'
  ctx.textAlign = 'center'
  const maxW = W - 120
  const lines = []
  let line = ''
  for (const ch of name) {
    if (ctx.measureText(line + ch).width > maxW) {
      lines.push(line); line = ch
    } else line += ch
  }
  lines.push(line)
  lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, W / 2, infoY + i * 38))
  ctx.textAlign = 'left'

  const yOff = infoY + Math.min(lines.length, 2) * 38
  if (product.brand) {
    ctx.fillStyle = '#ee0a24'
    ctx.font = '18px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`「${product.brand}」品牌好物`, W / 2, yOff + 8)
    ctx.textAlign = 'left'
  }

  // 价格
  ctx.fillStyle = '#ee0a24'
  ctx.font = 'bold 48px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(`¥${Number(product.price).toFixed(2)}`, W / 2, yOff + 55)
  ctx.textAlign = 'left'

  // 二维码区块（左下）
  const qrX = 95, qrY = 130 + imgH + 180, qrSize = 200
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 70)
  ctx.strokeStyle = '#ebedf0'; ctx.lineWidth = 1
  ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 70)
  drawFakeQR(ctx, qrX, qrY, qrSize, Number(product.id) || 1)
  ctx.fillStyle = '#323233'
  ctx.font = '18px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('扫码下单 · 手机购买更方便', qrX + qrSize / 2, qrY + qrSize + 34)
  ctx.textAlign = 'left'

  // 右下亮点
  const bx = 340, by = qrY
  ctx.fillStyle = '#323233'
  ctx.font = 'bold 22px sans-serif'
  ctx.fillText('🎁 限时优惠', bx, by)
  ctx.font = '18px sans-serif'; ctx.fillStyle = '#646566'
  ctx.fillText('✅ 正品保证', bx, by + 34)
  ctx.fillText('✅ 顺丰包邮', bx, by + 62)
  ctx.fillText('✅ 七天无理由', bx, by + 90)
  ctx.fillText('✅ 多件多折', bx, by + 118)

  return canvas
}

/** canvas → dataURL（PNG） */
export const canvasToDataURL = canvas => canvas.toDataURL('image/png')
