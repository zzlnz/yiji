// 钱包 / 积分通用操作：余额与积分的增减、流水记录，均在调用方事务内执行
import { pool } from '../db.js'

export const POINTS = {
  PER_YUAN: 100, // 100 积分抵 1 元
  CHECKIN: 10,   // 每日签到奖励
  REVIEW: 20     // 每单评价奖励
}

// 确保用户钱包行存在（写场景，带行锁，须在事务内调用）
const ensureWallet = async (conn, userId) => {
  await conn.query('INSERT IGNORE INTO wallet (user_id) VALUES (?)', [userId])
  const [rows] = await conn.query('SELECT * FROM wallet WHERE user_id = ? FOR UPDATE', [userId])
  return rows[0]
}

// 读取钱包（无锁，读场景），不存在则创建
export const getWallet = async (userId) => {
  const conn = await pool.getConnection()
  try {
    await conn.query('INSERT IGNORE INTO wallet (user_id) VALUES (?)', [userId])
    const [rows] = await conn.query('SELECT * FROM wallet WHERE user_id = ?', [userId])
    return rows[0]
  } finally {
    conn.release()
  }
}

// 变更积分：delta 正为获得，负为消耗；返回变更后余额
export const changePoints = async (conn, userId, delta, type, remark = '', refId = null, options = {}) => {
  const w = await ensureWallet(conn, userId)
  const rawDelta = Number(delta)
  let actualDelta = rawDelta
  let next = w.points + rawDelta
  if (rawDelta < 0 && next < 0) {
    if (!options.allowFloor) throw new Error('积分不足')
    if (w.points <= 0) return 0
    actualDelta = -w.points
    next = 0
  }
  await conn.query('UPDATE wallet SET points = ? WHERE user_id = ?', [next, userId])
  await conn.query(
    'INSERT INTO points_log (user_id, change_amount, balance_after, type, remark, ref_id) VALUES (?, ?, ?, ?, ?, ?)',
    [userId, actualDelta, next, type, remark, refId]
  )
  return next
}

// 变更余额：delta 正为充值/退款，负为消费；返回变更后余额；充值计入累计充值
export const changeBalance = async (conn, userId, delta, type, remark = '', refId = null) => {
  const w = await ensureWallet(conn, userId)
  const next = Number((Number(w.balance) + Number(delta)).toFixed(2))
  if (next < 0) throw new Error('余额不足')
  const rechargeDelta = type === 'recharge' ? Number(delta) : 0
  await conn.query('UPDATE wallet SET balance = ?, total_recharged = total_recharged + ? WHERE user_id = ?', [next, rechargeDelta, userId])
  await conn.query(
    'INSERT INTO wallet_log (user_id, change_amount, balance_after, type, remark, ref_id) VALUES (?, ?, ?, ?, ?, ?)',
    [userId, delta, next, type, remark, refId]
  )
  return next
}
