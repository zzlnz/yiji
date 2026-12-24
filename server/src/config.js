import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const config = {
  port: Number(process.env.PORT || 3030),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '123456',
    database: process.env.DB_NAME || 'micro_mall',
    // 统一按东八区解析数据库时间，避免 UTC 云端库与本机时区不一致导致订单被误判超时
    timezone: '+08:00',
    // 云数据库（TiDB Cloud 等）强制 TLS；本地 MySQL 默认关闭
    ssl: process.env.DB_SSL === '1'
  },
  jwtSecret: process.env.JWT_SECRET || 'micro-mall-dev-secret',
  // 部署环境应用目录只读，上传文件落到系统临时目录；本地开发仍用 server/uploads
  uploadRoot: process.env.UPLOAD_ROOT || (process.env.NODE_ENV === 'production'
    ? path.join(os.tmpdir(), 'micro-mall-uploads')
    : path.resolve(__dirname, '../uploads'))
}
