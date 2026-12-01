// 轻量 HTML 清洗：移除 script/style 标签与内联事件属性（富文本来自后台，仍做基础 XSS 防护）
export function sanitizeHtml(html) {
  if (!html) return ''
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|')?\s*javascript:/gi, '$1=$2')
}
