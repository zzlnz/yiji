/**
 * 前端 CSV 导出（纯 Blob + a.click，零后端依赖）
 * @param {string[]} headers 表头行
 * @param {Array<any[]>} rows 数据二维数组
 * @param {string} filename 文件名（含 .csv）
 */
export function exportCsv(headers, rows, filename = 'export.csv') {
  const escape = v => {
    if (v === null || v === undefined) return ''
    let s = String(v)
    // 防 CSV 公式注入：以 = + - @ \t \r 开头时前置单引号
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    // 引号 / 换行 / 逗号 都用双引号包裹 + 双引号转义
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
    return s
  }
  const lines = [headers.map(escape).join(',')]
  for (const row of rows) lines.push(row.map(escape).join(','))
  // \r\n 兼容 Excel
  const csv = lines.join('\r\n')
  // UTF-8 BOM 让 Excel 正确识别中文
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // 释放 Blob URL（Safari 延迟一下）
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
