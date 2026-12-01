import jwt from 'jsonwebtoken'
import { config } from '../config.js'

// JWT 校验中间件：解析 Bearer token，挂载 req.user = { id, username, role }
// role 参数用于双端鉴权：'admin' 仅管理员，'user' 仅前台用户，缺省两者皆可
export const authRequired = role => (req, res, next) => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return res.status(401).json({ code: 401, message: '未登录或登录已过期' })
  try {
    const payload = jwt.verify(token, config.jwtSecret)
    if (role && payload.role !== role) {
      return res.status(403).json({ code: 403, message: '无权限访问该接口' })
    }
    req.user = payload
    next()
  } catch {
    return res.status(401).json({ code: 401, message: '未登录或登录已过期' })
  }
}
