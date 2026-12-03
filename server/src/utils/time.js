// 数据库时间解析工具
// sql.js 的 NOW()/CURRENT_TIMESTAMP 写入的是无时区标记的 UTC 墙钟字符串
// （例如 2026-12-03 06:55:26）。JS 的 new Date('2026-12-03 06:55:26') 会按
// 运行环境的本地时区解释，在 CST 环境下产生 8 小时偏差。此处只对这类
// “裸”数据库时间补 Z 后缀；ISO 带 Z/offset 的字符串与 Date 实例保持原语义。

const NAIVE_DB_TIME = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?$/

/**
 * 把 sql.js 写入的无时区时间字符串解析为 UTC Date。
 * @param {string|Date|number} value 数据库中的时间值
 * @return {Date} 对应的 Date 实例
 */
export function parseUtcDbTime(value) {
  if (value instanceof Date) return value
  if (typeof value === 'string' && NAIVE_DB_TIME.test(value)) {
    return new Date(value.replace(' ', 'T') + 'Z')
  }
  return new Date(value)
}
