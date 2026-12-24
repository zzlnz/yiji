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
// 刷新令牌（有效期更长，用于无感续期）
const signRefresh = user =>
  jwt.sign({ id: user.id, username: user.username, role: user.role, type: 'refresh' }, config.jwtSecret, { expiresIn: '30d' })

// ---------- 登录失败限流（内存，按 角色:用户名:IP 计数） ----------
const MAX_FAIL = 5
const LOCK_MS = 60_000
const failMap = new Map() // key -> { count, lockUntil }
const clientIp = req => String(req.ip || req.socket?.remoteAddress || 'unknown')
const checkLimit = (role, username, req) => {
  const key = `${role}:${username}:${clientIp(req)}`
  const rec = failMap.get(key)
  if (rec && rec.lockUntil) {
    if (Date.now() < rec.lockUntil) {
      return { locked: true, sec: Math.ceil((rec.lockUntil - Date.now()) / 1000), key }
    }
    failMap.delete(key)
  }
  return { locked: false, key }
}
const recordFail = key => {
  let rec = failMap.get(key)
  if (!rec || (rec.lockUntil && Date.now() >= rec.lockUntil)) {
    rec = { count: 0, lockUntil: 0 }
  }
  rec.count += 1
  if (rec.count >= MAX_FAIL) rec.lockUntil = Date.now() + LOCK_MS
  failMap.set(key, rec)
  return rec.count
}
const clearLimit = key => failMap.delete(key)

// ---------- 模拟登录地点（按 IP 哈希映射城市，用于异地登录提示） ----------
const CITIES = ['北京', '上海', '广州', '深圳', '杭州', '成都', '武汉', '南京', '西安', '重庆']
const ADMIN_LOGIN_PLACE = '广东'
const placeOf = ip => {
  let h = 0
  for (let i = 0; i < ip.length; i++) h = (h * 31 + ip.charCodeAt(i)) >>> 0
  return CITIES[h % CITIES.length]
}

// 管理员登录
router.post('/admin/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {}
    if (!username || !password) return fail(res, '用户名和密码不能为空')
    const lim = checkLimit('admin', username, req)
    if (lim.locked) return fail(res, `登录失败次数过多，请 ${lim.sec} 秒后再试`, 429)
    const [rows] = await pool.query('SELECT * FROM admin_user WHERE username = ?', [username])
    const admin = rows[0]
    if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
      recordFail(lim.key)
      return fail(res, '用户名或密码错误')
    }
    clearLimit(lim.key)
    // 后台演示统一显示省份，前台用户仍按 IP 映射城市
    const newPlace = ADMIN_LOGIN_PLACE
    const loginPlaceChanged = !!admin.login_place && admin.login_place !== newPlace
    await pool.query('UPDATE admin_user SET login_time = NOW(), login_place = ? WHERE id = ?', [newPlace, admin.id])
    await pool.query(
      'INSERT INTO admin_log (admin_id, admin_name, action, target, detail, ip) VALUES (?, ?, ?, ?, ?, ?)',
      [
        admin.id, admin.username, 'admin_login', `admin#${admin.id}`,
        JSON.stringify({ place: newPlace, loginPlaceChanged }).slice(0, 2000),
        clientIp(req).slice(0, 40)
      ]
    ).catch(() => {})
    ok(res, {
      token: signToken({ id: admin.id, username: admin.username, role: admin.role }),
      refreshToken: signRefresh({ id: admin.id, username: admin.username, role: admin.role }),
      loginPlaceChanged,
      userInfo: {
        id: admin.id,
        username: admin.username,
        nickname: admin.nickname,
        role: admin.role,
        avatar: admin.avatar,
        loginTime: new Date().toISOString(),
        loginPlace: newPlace
      }
    })
  } catch (e) { next(e) }
})

// 前台用户注册（注册成功即登录）
router.post('/user/register', async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim()
    const password = String(req.body?.password || '')
    const nickname = String(req.body?.nickname || '').trim().slice(0, 20)
    if (!username || !password) return fail(res, '用户名和密码不能为空')
    if (!/^[\w\u4e00-\u9fa5]{3,20}$/.test(username)) return fail(res, '用户名需为 3-20 位字母、数字、下划线或中文')
    if (password.length < 6 || password.length > 20) return fail(res, '密码需为 6-20 位')
    const [exists] = await pool.query('SELECT id FROM user WHERE username = ?', [username])
    if (exists.length) return fail(res, '用户名已存在')
    const hash = bcrypt.hashSync(password, 10)
    const [result] = await pool.query(
      'INSERT INTO user (username, password_hash, nickname) VALUES (?, ?, ?)',
      [username, hash, nickname || username]
    )
    // 新用户初始化钱包
    await pool.query('INSERT IGNORE INTO wallet (user_id) VALUES (?)', [result.insertId])
    ok(res, {
      token: signToken({ id: result.insertId, username, role: 'user' }),
      refreshToken: signRefresh({ id: result.insertId, username, role: 'user' }),
      userInfo: { id: result.insertId, username, nickname: nickname || username, role: 'user', avatar: '' }
    })
  } catch (e) { next(e) }
})

// 前台用户登录
router.post('/user/login', async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim()
    const password = String(req.body?.password || '')
    if (!username || !password) return fail(res, '用户名和密码不能为空')
    const lim = checkLimit('user', username, req)
    if (lim.locked) return fail(res, `登录失败次数过多，请 ${lim.sec} 秒后再试`, 429)
    const [rows] = await pool.query('SELECT * FROM user WHERE username = ?', [username])
    const user = rows[0]
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      recordFail(lim.key)
      return fail(res, '用户名或密码错误')
    }
    if (user.status === 0) {
      return fail(res, '账号已被禁用，请联系管理员')
    }
    clearLimit(lim.key)
    const newPlace = placeOf(clientIp(req))
    const loginPlaceChanged = !!user.login_place && user.login_place !== newPlace
    await pool.query('UPDATE user SET login_place = ? WHERE id = ?', [newPlace, user.id])
    ok(res, {
      token: signToken({ id: user.id, username: user.username, role: 'user' }),
      refreshToken: signRefresh({ id: user.id, username: user.username, role: 'user' }),
      loginPlaceChanged,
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

// 刷新令牌：用 refreshToken 换取新的 accessToken（无感续期）
router.post('/refresh', async (req, res, next) => {
  try {
    const token = String(req.body?.refreshToken || '')
    if (!token) return fail(res, '缺少刷新凭证', 401)
    let payload
    try { payload = jwt.verify(token, config.jwtSecret) } catch { return fail(res, '登录已过期，请重新登录', 401) }
    if (payload.type !== 'refresh') return fail(res, '无效的刷新凭证', 401)
    const ADMIN_ROLES = new Set(['admin', 'operator', 'service', 'readonly'])
    const isAdmin = ADMIN_ROLES.has(payload.role)
    const table = isAdmin ? 'admin_user' : 'user'
    const [rows] = await pool.query(`SELECT id, username, ${isAdmin ? 'role' : 'status'} FROM ${table} WHERE id = ?`, [payload.id])
    const u = rows[0]
    if (!u) return fail(res, '账号不存在', 401)
    if (!isAdmin && u.status === 0) return fail(res, '账号已被禁用', 403)
    const nextRole = isAdmin ? u.role : 'user'
    ok(res, {
      token: signToken({ id: u.id, username: u.username, role: nextRole }),
      refreshToken: signRefresh({ id: u.id, username: u.username, role: nextRole })
    })
  } catch (e) { next(e) }
})

// 修改个人资料（前台用户）：昵称/手机号/头像
router.put('/profile', authRequired('user'), async (req, res, next) => {
  try {
    const nickname = String(req.body?.nickname || '').trim()
    const phone = String(req.body?.phone || '').trim()
    const avatar = String(req.body?.avatar || '').trim()
    if (!nickname || nickname.length > 20) return fail(res, '昵称需为 1-20 个字符')
    if (phone && !/^1\d{10}$/.test(phone)) return fail(res, '手机号格式不正确')
    if (avatar.length > 255) return fail(res, '头像地址过长')
    await pool.query('UPDATE user SET nickname = ?, phone = ?, avatar = ? WHERE id = ?', [nickname, phone, avatar, req.user.id])
    ok(res, { nickname, phone, avatar })
  } catch (e) { next(e) }
})

// 修改密码（前台用户）：校验旧密码
router.put('/password', authRequired('user'), async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body || {}
    if (!oldPassword || !newPassword) return fail(res, '请填写旧密码和新密码')
    if (newPassword.length < 6 || newPassword.length > 20) return fail(res, '新密码需为 6-20 位')
    const [rows] = await pool.query('SELECT password_hash FROM user WHERE id = ?', [req.user.id])
    if (!bcrypt.compareSync(oldPassword, rows[0].password_hash)) return fail(res, '旧密码不正确')
    await pool.query('UPDATE user SET password_hash = ? WHERE id = ?', [bcrypt.hashSync(newPassword, 10), req.user.id])
    ok(res, null)
  } catch (e) { next(e) }
})

// 当前登录者信息（双端通用，按角色查对应表）
router.get('/profile', authRequired(), async (req, res, next) => {
  try {
    // 所有后台角色都查 admin_user 表
    const ADMIN_ROLES = new Set(['admin', 'operator', 'service', 'readonly'])
    const isAdmin = ADMIN_ROLES.has(req.user.role)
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
