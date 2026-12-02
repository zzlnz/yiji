#!/usr/bin/env node
// 从 MySQL 当前实例导出 schema + 种子数据 → SQLite .db 文件
import mysql from 'mysql2/promise'
import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'

const MYSQL_CFG = { host: '127.0.0.1', port: 3306, user: 'root', password: '123456', database: 'micro_mall' }
const OUT = process.argv[2] || path.resolve(process.env.TMPDIR || '/tmp', 'micro-mall.db')

function mysqlToSqliteSchema(ddl) {
  let s = ddl
    // 去注释
    .replace(/COMMENT ['"][^'"]*['"]/g, '')
    // 去所有 COLLATE / CHARSET（更暴力）
    .replace(/\bCOLLATE\s+\w+[\d_]*\b/gi, '')
    .replace(/\bCHARACTER\s+SET\s+\w+\b/gi, '')
    .replace(/\bCHARSET\s*=\s*\w+/gi, '')
    // 去 ENGINE
    .replace(/ENGINE=[^;]+;?/gi, '')
    // 类型归一
    .replace(/\b(?:BIG|SMALL|MEDIUM|TINY)?INT\s*\(\d+\)/gi, 'INTEGER')
    .replace(/\b(?:BIG|SMALL|MEDIUM|TINY)?INT\b/gi, 'INTEGER')
    .replace(/\bDECIMAL\s*\([^)]+\)/gi, 'REAL').replace(/\bDOUBLE\b/gi, 'REAL').replace(/\bFLOAT\b/gi, 'REAL')
    .replace(/\bDATETIME\b/gi, 'TEXT').replace(/\bTIMESTAMP\b/gi, 'TEXT').replace(/\bDATE\b/gi, 'TEXT')
    .replace(/\bUNSIGNED\b/gi, '')
    // ON UPDATE
    .replace(/\s+ON UPDATE\s+\w+/gi, '')
    // DEFAULT CURRENT_TIMESTAMP
    .replace(/DEFAULT\s+CURRENT_TIMESTAMP/gi, "DEFAULT (datetime('now'))")
    // 把 `id INTEGER NOT NULL AUTO_INCREMENT,` + 后面的 PRIMARY KEY (id) 合并
    .replace(/`?id`?\s+INTEGER\s+NOT\s+NULL\s+AUTO_INCREMENT/g, 'id INTEGER PRIMARY KEY AUTOINCREMENT')
    // 普通 AUTO_INCREMENT 列（非 id 的）
    .replace(/\bAUTO_INCREMENT\b/gi, '')
    // 去表级 PRIMARY KEY / UNIQUE KEY / KEY / INDEX（整行删掉）
    .split('\n').filter(line => {
      const t = line.trim()
      if (/^(PRIMARY\s+KEY|UNIQUE\s+KEY|KEY|INDEX)\b/i.test(t)) return false
      return true
    }).join('\n')
    // 去反引号
    .replace(/`/g, '')
    // 清理多余逗号
    .replace(/,\s*\n\s*\)/g, '\n)')
    .replace(/,\s+\)/g, ')')
    .replace(/\n\s*\n/g, '\n')
  return s.trim()
}

async function main() {
  const conn = await mysql.createConnection(MYSQL_CFG)
  const [tables] = await conn.query("SHOW TABLES")
  const tableNames = tables.map(t => Object.values(t)[0])
  console.log(`[export] ${tableNames.length} tables from MySQL`)

  const db = new Database(OUT)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  for (const t of tableNames) {
    try {
      const [[{ 'Create Table': ddl }]] = await conn.query(`SHOW CREATE TABLE \`${t}\``)
      const sqliteDDL = mysqlToSqliteSchema(ddl)
      db.exec('DROP TABLE IF EXISTS ' + t)
      db.exec(sqliteDDL)
      const [rows] = await conn.query(`SELECT * FROM \`${t}\``)
      if (rows.length > 0) {
        const cols = Object.keys(rows[0])
        const placeholders = cols.map(() => '?').join(',')
        const colNames = cols.join(',')
        const stmt = db.prepare(`INSERT INTO ${t} (${colNames}) VALUES (${placeholders})`)
        // MySQL DECIMAL 返回 BigInt/字符串；Date 返回 Date 对象 → 全转成 SQLite 可接受的类型
        const clean = v => {
          if (v === null || v === undefined) return null
          if (v instanceof Date) return v.toISOString().slice(0, 19).replace('T', ' ')
          if (typeof v === 'bigint') return Number(v)
          if (typeof v === 'object') return JSON.stringify(v)
          if (Buffer.isBuffer(v)) return v.toString('utf8')
          return v
        }
        const tx = db.transaction(rs => { for (const r of rs) stmt.run(...cols.map(c => clean(r[c]))) })
        tx(rows)
      }
      console.log(`  ✅ ${t.padEnd(24)} ${rows.length} rows`)
    } catch (e) {
      console.error(`  ❌ ${t}: ${e.message}`)
    }
  }
  await conn.end()
  console.log(`\n✅ SQLite: ${OUT} (${(fs.statSync(OUT).size/1024).toFixed(0)} KB)`)
}

main().catch(e => { console.error(e); process.exit(1) })
