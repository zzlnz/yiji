import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { pool } from '../db.js'
import { config } from '../config.js'
import { authRequired } from '../middleware/auth.js'

const router = Router()
const ok = (res, data) => res.json({ code: 0, message: 'ok', data })
const fail = (res, message, status = 400) => res.status(status).json({ code: status, message })

const signToken = user =>
  jwt.sign({ id: user.id, username: user.username, role: user.role }, config.jwtSecret, { expiresIn: '7d' })

// 管理员登录
router.post('/admin/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {}
    if (!username || !password) return fail(res, '用户名和密码不能为空')
    const [rows] = await pool.query('SELECT * FROM admin_user WHERE username = ?', [username])
    const admin = rows[0]
    if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
      return fail(res, '用户名或密码错误')
    }
    await pool.query('UPDATE admin_user SET login_time = NOW() WHERE id = ?', [admin.id])
    ok(res, {
      token: signToken({ id: admin.id, username: admin.username, role: 'admin' }),
      userInfo: {
        id: admin.id,
        username: admin.username,
        nickname: admin.nickname,
        role: 'admin',
        avatar: admin.avatar,
        loginTime: new Date().toISOString(),
        loginPlace: admin.login_place
      }
    })
  } catch (e) { next(e) }
})

// 前台用户注册（注册成功即登录）
router.post('/user/register', async (req, res, next) => {
  try {
    const { username, password, nickname } = req.body || {}
    if (!username || !password) return fail(res, '用户名和密码不能为空')
    if (username.length < 3 || username.length > 20) return fail(res, '用户名需为 3-20 个字符')
    if (password.length < 6) return fail(res, '密码至少 6 位')
    const [exists] = await pool.query('SELECT id FROM user WHERE username = ?', [username])
    if (exists.length) return fail(res, '用户名已存在')
    const hash = bcrypt.hashSync(password, 10)
    const [result] = await pool.query(
      'INSERT INTO user (username, password_hash, nickname) VALUES (?, ?, ?)',
      [username, hash, nickname || username]
    )
    ok(res, {
      token: signToken({ id: result.insertId, username, role: 'user' }),
      userInfo: { id: result.insertId, username, nickname: nickname || username, role: 'user', avatar: '' }
    })
  } catch (e) { next(e) }
})

// 前台用户登录
router.post('/user/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {}
    if (!username || !password) return fail(res, '用户名和密码不能为空')
    const [rows] = await pool.query('SELECT * FROM user WHERE username = ?', [username])
    const user = rows[0]
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return fail(res, '用户名或密码错误')
    }
    ok(res, {
      token: signToken({ id: user.id, username: user.username, role: 'user' }),
      userInfo: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        role: 'user',
        avatar: user.avatar,
        phone: user.phone
      }
    })
  } catch (e) { next(e) }
})

// 当前登录者信息（双端通用，按角色查对应表）
router.get('/profile', authRequired(), async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin'
    const cols = isAdmin
      ? 'id, username, nickname, avatar, role, login_time, login_place'
      : 'id, username, nickname, avatar, phone'
    const [rows] = await pool.query(
      `SELECT ${cols} FROM ${isAdmin ? 'admin_user' : 'user'} WHERE id = ?`,
      [req.user.id]
    )
    if (!rows.length) return fail(res, '用户不存在', 401)
    ok(res, rows[0])
  } catch (e) { next(e) }
})

export default router
