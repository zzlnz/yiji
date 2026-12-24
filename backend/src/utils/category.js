import { pool } from '../db.js'

// 获取某分类及其所有后代分类 id（品类券限定范围判断用）
export async function getDescendantIds(rootId) {
  if (!rootId) return []
  const ids = new Set([Number(rootId)])
  let frontier = [Number(rootId)]
  while (frontier.length) {
    const [rows] = await pool.query('SELECT id FROM category WHERE parent_id IN (?)', [frontier])
    frontier = rows.map(r => r.id)
    rows.forEach(r => ids.add(r.id))
  }
  return [...ids]
}
