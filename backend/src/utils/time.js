// 数据库时间解析工具
// 本项目 MySQL 连接固定 time_zone = '+08:00'（见 db.js），NOW()/CURRENT_TIMESTAMP
// 写入的是东八区墙钟时间，无时区标记（例如 2026-12-07 08:42:03）。
// mysql2 默认把 DATETIME 解析成 Date 对象（config.db.timezone = '+08:00'），此时直接使用；
// 若拿到的是裸字符串，必须按 +08:00 解释，不能补 Z（补 Z 会再晚 8 小时）。

const NAIVE_DB_TIME = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?$/

/**
 * 把数据库中的时间值解析为 Date。
 * @param {string|Date|number} value 数据库中的时间值
 * @return {Date} 对应的 Date 实例
 */
export function parseDbTime(value) {
  if (value instanceof Date) return value
  if (typeof value === 'string' && NAIVE_DB_TIME.test(value)) {
    return new Date(value.replace(' ', 'T') + '+08:00')
  }
  return new Date(value)
}

// 兼容旧调用名
export const parseUtcDbTime = parseDbTime
