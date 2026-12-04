// 一次性迁移：把当前 SQLite 运行时数据全量同步进 MySQL micro_mall，
// 保证恢复 MySQL 后数据与停服前完全一致（含 wallet/visit_log 等运行时增量）。
// 用法：node scripts/legacy/sync-sqlite-to-mysql.mjs
import initSqlJs from 'sql.js'
import mysql from 'mysql2/promise'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from '../../src/config.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbFile = path.resolve(__dirname, '../../legacy/sqlite/micro-mall.db')

const SQL = await initSqlJs()
const lite = new SQL.Database(fs.readFileSync(dbFile))
const pool = mysql.createPool({ ...config.db, waitForConnections: true, connectionLimit: 5, multipleStatements: false })

const tables = lite.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")[0].values.map(r => r[0])

const conn = await pool.getConnection()
await conn.query('SET FOREIGN_KEY_CHECKS=0')
let totalRows = 0
try {
  for (const t of tables) {
    const cols = lite.exec(`PRAGMA table_info("${t}")`)[0].values.map(r => r[1])
    const res = lite.exec(`SELECT * FROM "${t}"`)
    let rows = res.length ? res[0].values : []
    // wallet 在 SQLite 运行时存在重复 user_id（空重复行），MySQL 有 UNIQUE 约束：
    // 按 user_id 去重，保留余额+积分最大者（即真实钱包），丢弃空重复行。
    if (t === 'wallet' && rows.length) {
      const ui = cols.indexOf('user_id'), bi = cols.indexOf('balance'), pi = cols.indexOf('points')
      const best = new Map()
      for (const r of rows) {
        const key = r[ui]
        const score = Number(r[bi] || 0) + Number(r[pi] || 0)
        if (!best.has(key) || score > best.get(key).score) best.set(key, { r, score })
      }
      rows = [...best.values()].map(x => x.r)
    }
    await conn.query(`TRUNCATE TABLE \`${t}\``)
    if (rows.length) {
      const colSql = cols.map(c => `\`${c}\``).join(',')
      const placeholders = '(' + cols.map(() => '?').join(',') + ')'
      // 分批插入，避免单条 SQL 过大
      const BATCH = 200
      for (let i = 0; i < rows.length; i += BATCH) {
        const chunk = rows.slice(i, i + BATCH)
        const valuesSql = chunk.map(() => placeholders).join(',')
        const flat = chunk.flat().map(v => (v === undefined ? null : v))
        await conn.query(`INSERT INTO \`${t}\` (${colSql}) VALUES ${valuesSql}`, flat)
      }
    }
    totalRows += rows.length
    console.log(`  ${t}: ${rows.length} 行`)
  }
  await conn.query('SET FOREIGN_KEY_CHECKS=1')
  console.log(`同步完成：${tables.length} 表 / ${totalRows} 行`)
} catch (e) {
  await conn.query('SET FOREIGN_KEY_CHECKS=1')
  console.error('同步失败：', e.message)
  process.exitCode = 1
} finally {
  conn.release()
  await pool.end()
}