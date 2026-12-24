// 敏感词过滤：评价命中后自动转为「待审核」（status=0，前台不展示）
export const SENSITIVE_WORDS = [
  '刷单', '返现', '加微信', '加v', '加qq', 'qq群', '微信群', '代购',
  '色情', '赌博', '博彩', '诈骗', '违禁品', '发票', '套现',
  '最差', '垃圾死', '骗子', '假货死', '去死',
  'fuck', 'shit'
]

export const containsSensitive = text => {
  const s = String(text || '').toLowerCase()
  return SENSITIVE_WORDS.some(w => s.includes(w.toLowerCase()))
}

export const maskSensitive = text => {
  let s = String(text || '')
  for (const w of SENSITIVE_WORDS) {
    const re = new RegExp(w, 'gi')
    s = s.replace(re, '*'.repeat(w.length))
  }
  return s
}
