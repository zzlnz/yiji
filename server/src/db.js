// SQLite 兼容层：保持 pool.query(sql, params) 的调用签名不变
// SQLite 是单进程文件数据库，用 better-sqlite3 同步 API 包装成 async
import Database from 'better-sqlite3'
import path from 'node:path'
import fs from 'node:fs'

// db 文件路径：优先用 data/micro-mall.db（打包好的完整种子），否则放 TMPDIR
const PROD_DB = path.resolve(process.cwd(), 'data', 'micro-mall.db')
const FALLBACK_DB = path.resolve(
  process.env.TMPDIR ? process.env.TMPDIR.replace(/\/$/, '') : '/tmp',
  'micro-mall.db'
)

let DB_PATH = PROD_DB
if (!fs.existsSync(DB_PATH)) {
  DB_PATH = FALLBACK_DB
  const dbDir = path.dirname(DB_PATH)
  if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true })
}

const _db = new Database(DB_PATH)
_db.pragma('journal_mode = WAL')
_db.pragma('foreign_keys = ON')

// 启动时检查表是否存在，不存在就从 schema-sqlite.sql 建表
const tableCount = _db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().length
if (tableCount === 0) {
  const schemaPath = path.resolve(process.cwd(), 'sql', 'schema-sqlite.sql')
  if (fs.existsSync(schemaPath)) {
    console.log('[db] 首次启动：执行 schema-sqlite.sql ...')
    const schema = fs.readFileSync(schemaPath, 'utf8')
    for (const stmt of schema.split(';').map(s => s.trim()).filter(Boolean)) {
      _db.exec(stmt + ';')
    }
    console.log('[db] schema 建表完成')
  }
}

console.log(`[db] SQLite: ${DB_PATH} (${_db.prepare("SELECT COUNT(*) FROM sqlite_master WHERE type='table'").get()['COUNT(*)']} tables)`)

// MySQL → SQLite 语法适配
function adaptSql(sql, params = []) {
  let s = sql
    // NOW() → datetime('now')
    .replace(/\bNOW\(\)/g, "datetime('now')")
    // DATE_FORMAT(col, '%Y-%m-%d') → strftime(...)
    .replace(/DATE_FORMAT\((\w+),\s*['"]([^'"]+)['"]\)/g, (_m, col, fmt) => {
      const map = { '%Y-%m-%d': '%Y-%m-%d', '%Y-%m': '%Y-%m', '%H:%i': '%H:%M', '%i': '%M' }
      return `strftime('${map[fmt] || fmt.replace(/%/g, '%')}', ${col})`
    })
    // FROM_UNIXTIME → datetime
    .replace(/FROM_UNIXTIME\((\w+)\)/g, (_m, col) => `datetime(${col}, 'unixepoch')`)
    // UNIX_TIMESTAMP → strftime('%s')
    .replace(/UNIX_TIMESTAMP\(\)/g, "strftime('%s')")
    // IFNULL(a,b) → COALESCE(a,b)
    .replace(/\bIFNULL\b/gi, 'COALESCE')
    // FIND_IN_SET(a,b) → instr(','||b||',', ','||a||',')
    .replace(/FIND_IN_SET\((\w+),\s*(\w+)\)/g, (_m, a, b) => `instr(','||${b}||',', ','||${a}||',')`)

  // mysql2 的 IN (?) 自动展开数组 → SQLite 需要显式 IN (?, ?, ?)
  // 策略：一次扫描替换所有 ?，遇到数组就展开成 IN (?,?,?) + flatParams.push(...v)
  const paramArr = Array.isArray(params) ? params : (params == null ? [] : [params])
  let idx = 0
  const flatParams = []
  const resultSql = s.replace(/\?/g, () => {
    const v = paramArr[idx++]
    if (Array.isArray(v)) {
      if (v.length === 0) return 'NULL'
      flatParams.push(...v)
      return v.map(() => '?').join(',')
    }
    flatParams.push(v)
    return '?'
  })

  return { sql: resultSql, params: flatParams }
}

// 兼容 mysql2 的 pool.query(sql, params) → Promise<[rows]>
export const pool = {
  async query(rawSql, params = []) {
    const { sql, params: paramArr } = adaptSql(String(rawSql), params)

    // 多行 CREATE TABLE 分号拆分
    if (sql.includes(';') && sql.trim().toUpperCase().startsWith('CREATE')) {
      for (const s of sql.split(';')) {
        if (s.trim()) _db.exec(s)
      }
      return [[]]
    }

    try {
      const trimmed = sql.trim().toUpperCase()
      if (trimmed.startsWith('SELECT')) {
        // 检查是否只有聚合 → 单行
        const singleRow = /\bCOUNT\s*\(|\bSUM\s*\(|\bAVG\s*\(|\bMIN\s*\(|\bMAX\s*\(/.test(trimmed)
        if (singleRow && !/\bFROM\b.*\bUNION\b|\bGROUP\b/.test(trimmed)) {
          const row = _db.prepare(sql).get(...paramArr)
          return [[row]]  // mysql2 [[{cnt:3}]] 格式
        }
        const rows = _db.prepare(sql).all(...paramArr)
        return [rows]
      } else {
        const info = _db.prepare(sql).run(...paramArr)
        return [{ affectedRows: info.changes, insertId: info.lastInsertRowid }]
      }
    } catch (e) {
      console.error(`[SQLite] ${e.message}\n  SQL: ${sql.slice(0, 200)}\n  params:`, paramArr.slice(0, 5))
      throw e
    }
  },

  async end() { },
  async getConnection() { return pool }
}

export const _sqlite = _db  // 导出底层实例供 init-db 使用
export const DB_PATH_EXPORT = DB_PATH
