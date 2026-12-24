import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
router.use(authRequired('user'))

const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

const validate = body => {
  const receiver = String(body.receiver || '').trim()
  const phone = String(body.phone || '').trim()
  const detail = String(body.detail || '').trim()
  if (!receiver || receiver.length > 20) return '请填写收货人（20 字以内）'
  if (phone && !/^1\d{10}$/.test(phone)) return '手机号格式不正确'
  if (!detail || detail.length > 100) return '请填写详细地址（100 字以内）'
  return null
}

// 地址列表：默认地址置顶
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM address WHERE user_id = ? ORDER BY is_default DESC, id DESC', [req.user.id])
    ok(res, rows)
  } catch (e) { next(e) }
})

// 新增地址：首条自动设为默认
router.post('/', async (req, res, next) => {
  try {
    const err = validate(req.body || {})
    if (err) return fail(res, err)
    const { receiver, phone = '', detail } = req.body
    const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM address WHERE user_id = ?', [req.user.id])
    const isDefault = req.body.isDefault || n === 0 ? 1 : 0
    if (isDefault) await pool.query('UPDATE address SET is_default = 0 WHERE user_id = ?', [req.user.id])
    const [result] = await pool.query(
      'INSERT INTO address (user_id, receiver, phone, detail, is_default) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, receiver.trim(), String(phone).trim(), detail.trim(), isDefault]
    )
    ok(res, { id: result.insertId })
  } catch (e) { next(e) }
})

// 修改地址
router.put('/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM address WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    if (!rows.length) return fail(res, '地址不存在', 404)
    const err = validate(req.body || {})
    if (err) return fail(res, err)
    const { receiver, phone = '', detail } = req.body
    if (req.body.isDefault) await pool.query('UPDATE address SET is_default = 0 WHERE user_id = ?', [req.user.id])
    await pool.query(
      'UPDATE address SET receiver = ?, phone = ?, detail = ?, is_default = ? WHERE id = ?',
      [receiver.trim(), String(phone).trim(), detail.trim(), req.body.isDefault ? 1 : rows[0].is_default, req.params.id]
    )
    ok(res, null)
  } catch (e) { next(e) }
})

// 删除地址：删掉默认地址时自动顺延一条
router.delete('/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM address WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    if (!rows.length) return fail(res, '地址不存在', 404)
    await pool.query('DELETE FROM address WHERE id = ?', [req.params.id])
    if (rows[0].is_default) {
      await pool.query('UPDATE address SET is_default = 1 WHERE user_id = ? ORDER BY id DESC LIMIT 1', [req.user.id])
    }
    ok(res, null)
  } catch (e) { next(e) }
})

// 设为默认
router.put('/:id/default', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT id FROM address WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    if (!rows.length) return fail(res, '地址不存在', 404)
    await pool.query('UPDATE address SET is_default = 0 WHERE user_id = ?', [req.user.id])
    await pool.query('UPDATE address SET is_default = 1 WHERE id = ?', [req.params.id])
    ok(res, null)
  } catch (e) { next(e) }
})

export default router
