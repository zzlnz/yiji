import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// 轻量加载 backend/.env（仅补充未设置的环境变量，不覆盖外部注入值）
const envFile = path.resolve(__dirname, '../.env')
if (fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/)
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const idx = line.indexOf('=')
    if (idx <= 0) continue
    const key = line.slice(0, idx).trim()
    let val = line.slice(idx + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    if (process.env[key] === undefined) {
      process.env[key] = val
    }
  }
}

const isProd = process.env.NODE_ENV === 'production'
const jwtSecret = process.env.JWT_SECRET || (isProd ? '' : 'yiji-local-dev-jwt-secret')
const dbPassword = process.env.DB_PASSWORD ?? (isProd ? '' : '123456')

if (isProd && (!jwtSecret || !dbPassword)) {
  throw new Error('[config] 生产环境必须通过环境变量显式配置 JWT_SECRET 与 DB_PASSWORD')
}

export const config = {
  port: Number(process.env.PORT || 3030),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: dbPassword,
    database: process.env.DB_NAME || 'micro_mall',
    // 统一按东八区解析数据库时间，避免 UTC 云端库与本机时区不一致导致订单被误判超时
    timezone: '+08:00',
    // 云数据库（TiDB Cloud 等）强制 TLS；本地 MySQL 默认关闭
    ssl: process.env.DB_SSL === '1'
  },
  jwtSecret,
  corsOrigin: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()).filter(Boolean)
    : null,
  defaultResetPassword: process.env.DEFAULT_RESET_PASSWORD || '123456',
  // 部署环境应用目录只读，上传文件落到系统临时目录；本地开发仍用 backend/uploads
  uploadRoot: process.env.UPLOAD_ROOT || (isProd
    ? path.join(os.tmpdir(), 'yiji-uploads')
    : path.resolve(__dirname, '../uploads'))
}
