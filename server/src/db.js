import mysql from 'mysql2/promise'
import { config } from './config.js'

const { ssl, ...dbConfig } = config.db

export const pool = mysql.createPool({
  ...dbConfig,
  ssl: ssl ? { minVersion: 'TLSv1.2' } : undefined,
  waitForConnections: true,
  connectionLimit: 10
})

// 云端 TiDB 默认会话时区为 UTC，统一为东八区，保证 NOW() 与本地时间解析一致
pool.on('connection', conn => {
  conn.query("SET time_zone = '+08:00'")
})
