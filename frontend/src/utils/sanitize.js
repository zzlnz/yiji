// 基于 DOMParser 的白名单 HTML 清洗：防御富文本 XSS（含无空格属性、SVG/iframe、javascript: 等绕过）
const ALLOWED_TAGS = new Set([
  'P', 'BR', 'HR', 'DIV', 'SPAN', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'DEL', 'SUB', 'SUP',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'CODE',
  'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD',
  'IMG', 'A', 'FIGURE', 'FIGCAPTION', 'SMALL'
])
const ALLOWED_ATTRS = new Set(['href', 'src', 'alt', 'title', 'target', 'rel', 'width', 'height', 'colspan', 'rowspan'])
const SAFE_URL_RE = /^(?:https?:\/\/|\/|\.\/|\.\.\/|#|mailto:|tel:)/i

export function sanitizeHtml(html) {
  if (!html) return ''
  const raw = String(html)
  if (typeof DOMParser === 'undefined') {
    return raw.replace(/</g, '&lt;').replace(/>/g, '&gt;')
  }
  const doc = new DOMParser().parseFromString(raw, 'text/html')
  const walk = node => {
    const children = [...node.childNodes]
    for (const child of children) {
      if (child.nodeType === 1) {
        const tag = child.tagName.toUpperCase()
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'NOSCRIPT', 'TEMPLATE'].includes(tag)) {
          child.remove()
          continue
        }
        if (!ALLOWED_TAGS.has(tag)) {
          const frag = doc.createDocumentFragment()
          while (child.firstChild) frag.appendChild(child.firstChild)
          child.replaceWith(frag)
          walk(node)
          continue
        }
        for (const attr of [...child.attributes]) {
          const name = attr.name.toLowerCase()
          const val = attr.value.trim()
          if (name.startsWith('on') || !ALLOWED_ATTRS.has(name)) {
            child.removeAttribute(attr.name)
            continue
          }
          if (name === 'href' || name === 'src') {
            const normalized = val.replace(/[\u0000-\u001f\s]+/g, '')
            if (normalized && !SAFE_URL_RE.test(normalized)) {
              child.removeAttribute(attr.name)
            }
          }
        }
        if (tag === 'A' && child.getAttribute('target') === '_blank') {
          child.setAttribute('rel', 'noopener noreferrer')
        }
        walk(child)
      } else if (child.nodeType === 8) {
        child.remove()
      }
    }
  }
  walk(doc.body)
  return doc.body.innerHTML
}
