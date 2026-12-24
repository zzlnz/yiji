export const formatPrice = n => `¥${Number(n).toFixed(2)}`

// 编辑排版价格：千分位、整数去尾零（商品墙 / 详情主价用；订单与钱包仍用 formatPrice）
export const formatPriceEditorial = n => {
  const num = Number(n)
  if (!Number.isFinite(num)) return '¥—'
  const fixed = Number.isInteger(num) ? String(num) : num.toFixed(2)
  const [int, dec] = fixed.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `¥${grouped}${dec ? '.' + dec : ''}`
}

export const orderStatusText = {
  pending_payment: '待付款',
  pending_receipt: '待收货',
  pending_review: '待评价',
  completed: '已完成',
  cancelled: '已取消',
  after_sale: '售后中'
}

export const afterSaleStatusText = {
  processing: '审核中',
  approved: '退款中',
  completed: '退款完成',
  rejected: '已拒绝',
  done: '退款完成'
}

export const afterSaleTypeText = {
  refund: '仅退款',
  return_refund: '退货退款'
}

const pad2 = n => String(n).padStart(2, '0')
const BEIJING_OFFSET = 8 * 60 * 60 * 1000

// 统一时间展示：接口返回的 UTC ISO（带 Z）固定换算为东八区（Asia/Shanghai），
// 不跟随浏览器所在时区；已经是 MySQL 本地时间字符串（YYYY-MM-DD HH:mm:ss，无时区）则原样展示。
export const formatTime = (t, withSeconds = false) => {
  if (t === null || t === undefined || t === '') return ''
  if (typeof t === 'string') {
    const s = t.trim()
    if (/^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?$/.test(s)) {
      return s.replace('T', ' ').slice(0, withSeconds ? 19 : 16)
    }
  }
  const d = t instanceof Date ? t : new Date(t)
  if (Number.isNaN(d.getTime())) {
    return String(t).replace('T', ' ').slice(0, withSeconds ? 19 : 16)
  }
  const bj = new Date(d.getTime() + BEIJING_OFFSET)
  const base = `${bj.getUTCFullYear()}-${pad2(bj.getUTCMonth() + 1)}-${pad2(bj.getUTCDate())} ${pad2(bj.getUTCHours())}:${pad2(bj.getUTCMinutes())}`
  return withSeconds ? `${base}:${pad2(bj.getUTCSeconds())}` : base
}
export const formatDateTime = formatTime
export const formatDate = t => formatTime(t).slice(0, 10)

// 解析 product.specs：新版规格组 JSON，旧版纯文本返回 null
export const parseSpecGroups = specs => {
  if (!specs) return null
  try {
    const arr = JSON.parse(specs)
    if (Array.isArray(arr) && arr.length && arr.every(g => g && g.name && Array.isArray(g.values))) return arr
  } catch {
    /* 旧版纯文本 */
  }
  return null
}

// SKU 规格展示文本：解析 JSON → "颜色:黑色 尺码:M"，纯文本原样返回
export const formatSku = specs => {
  if (!specs) return ''
  try {
    const arr = typeof specs === 'string' ? JSON.parse(specs) : specs
    if (Array.isArray(arr) && arr.length) return arr.map(s => `${s.name}:${s.value}`).join(' ')
  } catch {
    return String(specs)
  }
  return String(specs)
}
