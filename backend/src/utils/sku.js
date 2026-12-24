// SKU / 规格相关工具

// 解析 product.specs：新版存规格组 JSON，旧版为纯文本，这里仅在合法时返回数组
// 形如 [{ name: "颜色", values: ["黑", "白"] }, { name: "尺码", values: ["M", "L"] }]
export function parseSpecGroups(specs) {
  if (!specs) return null
  try {
    const arr = JSON.parse(specs)
    if (
      Array.isArray(arr) &&
      arr.length &&
      arr.every(g => g && typeof g.name === 'string' && Array.isArray(g.values))
    ) {
      return arr
    }
  } catch {
    /* 旧版纯文本，忽略 */
  }
  return null
}

// 将 SKU 的规格组合（JSON 字符串或数组）转成展示文本，如 "颜色:黑色 尺码:M"
export function skuSpecText(specs) {
  if (!specs) return ''
  try {
    const arr = typeof specs === 'string' ? JSON.parse(specs) : specs
    if (Array.isArray(arr) && arr.length) {
      return arr.map(s => `${s.name}:${s.value}`).join(' ')
    }
  } catch {
    return String(specs)
  }
  return String(specs || '')
}
