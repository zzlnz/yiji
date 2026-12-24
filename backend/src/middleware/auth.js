import jwt from 'jsonwebtoken'
import { pool } from '../db.js'
import { config } from '../config.js'

// 后台角色集合
const ADMIN_ROLES = new Set(['admin', 'operator', 'service', 'readonly'])

// JWT 校验中间件：解析 Bearer token，挂载 req.user = { id, username, role }
// role 参数用于双端鉴权：'admin' 匹配所有后台角色，'user' 仅前台用户，缺省两者皆可
export const authRequired = role => async (req, res, next) => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return res.status(401).json({ code: 401, message: '未登录或登录已过期' })
  try {
    const payload = jwt.verify(token, config.jwtSecret)
    if (payload.type === 'refresh') {
      return res.status(401).json({ code: 401, message: '未登录或登录已过期' })
    }
    if (payload.role === 'user') {
      const [rows] = await pool.query('SELECT status FROM user WHERE id = ?', [payload.id])
      if (!rows.length || Number(rows[0].status) !== 1) {
        return res.status(401).json({ code: 401, message: '账号已被禁用或不存在' })
      }
    } else if (ADMIN_ROLES.has(payload.role)) {
      const [rows] = await pool.query('SELECT role FROM admin_user WHERE id = ?', [payload.id])
      if (!rows.length) {
        return res.status(401).json({ code: 401, message: '账号不存在或已失效' })
      }
      payload.role = rows[0].role
    } else {
      return res.status(401).json({ code: 401, message: '未登录或登录已过期' })
    }
    if (role) {
      if (role === 'admin') {
        if (!ADMIN_ROLES.has(payload.role)) {
          return res.status(403).json({ code: 403, message: '无权限访问该接口' })
        }
      } else if (role === 'user') {
        if (payload.role !== 'user') {
          return res.status(403).json({ code: 403, message: '无权限访问该接口' })
        }
      } else if (Array.isArray(role)) {
        if (!role.includes(payload.role)) {
          return res.status(403).json({ code: 403, message: '无权限访问该接口' })
        }
      }
    }
    req.user = payload
    next()
  } catch (e) {
    if (e?.name === 'JsonWebTokenError' || e?.name === 'TokenExpiredError' || e?.name === 'NotBeforeError') {
      return res.status(401).json({ code: 401, message: '未登录或登录已过期' })
    }
    return next(e)
  }
}

// 角色细粒度检查：放在 authRequired 之后，限制可执行当前操作的角色
// requireRole('admin') 或 requireRole(['admin','operator'])
export const requireRole = allowed => (req, res, next) => {
  if (!req.user) return res.status(401).json({ code: 401, message: '未登录' })
  const list = Array.isArray(allowed) ? allowed : [allowed]
  if (!list.includes(req.user.role)) {
    return res.status(403).json({ code: 403, message: `当前角色(${req.user.role})无此操作权限` })
  }
  next()
}
