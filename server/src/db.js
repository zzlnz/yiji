// SQLite 兼容层 — 用 sql.js（纯 WASM，零 native binary）
// 保持 pool.query(sql, params) 的调用签名完全不变
import initSqlJs from 'sql.js'
import path from 'node:path'
import fs from 'node:fs'

// db 文件路径（按优先级找）
const CWD = process.cwd()
const CANDIDATE_DBS = [
  path.resolve(CWD, 'server', 'data', 'micro-mall.db'),
  path.resolve(CWD, 'data', 'micro-mall.db'),
  path.resolve((process.env.TMPDIR || '/tmp').replace(/\/$/, ''), 'micro-mall.db'),
]
let DB_PATH = CANDIDATE_DBS.find(p => fs.existsSync(p)) || CANDIDATE_DBS[2]
if (DB_PATH === CANDIDATE_DBS[2]) {
  const dbDir = path.dirname(DB_PATH)
  if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true })
}

let SQL, _db
let _writeNeedsSave = false

async function init() {
  // Node.js 20+ 下 sql.js 自动找 WASM，无需 locateFile
  SQL = await initSqlJs()

  let initialData = null
  if (fs.existsSync(DB_PATH)) {
    initialData = new Uint8Array(fs.readFileSync(DB_PATH))
  }

  _db = new SQL.Database(initialData)

  // 检查是否空库 → 从 schema 建表
  const tables = _db.exec("SELECT name FROM sqlite_master WHERE type='table'")
  const tableCount = tables.length ? tables[0].values.length : 0
  if (tableCount === 0) {
    const schemaPath = [
      path.resolve(CWD, 'server', 'sql', 'schema-sqlite.sql'),
      path.resolve(CWD, 'sql', 'schema-sqlite.sql'),
    ].find(p => fs.existsSync(p))
    if (schemaPath) {
      console.log('[db] 首次启动：执行 schema-sqlite.sql ...')
      const schema = fs.readFileSync(schemaPath, 'utf8')
      _db.run(schema)
      console.log('[db] schema 建表完成')
    }
    _writeNeedsSave = true
  }

  console.log(`[db] SQLite (sql.js WASM): ${DB_PATH} (${tableCount} tables)`)
}

// 定期保存（避免每次写操作都同步 fs.writeFileSync）
function saveToDisk() {
  if (!_writeNeedsSave || !_db) return
  try {
    const data = _db.data
    fs.writeFileSync(DB_PATH, Buffer.from(data))
    _writeNeedsSave = false
  } catch (e) {
    console.warn('[db] saveToDisk failed:', e.message)
  }
}
setInterval(saveToDisk, 5000).unref()

// MySQL → SQLite 语法适配
function adaptSql(sql, params = []) {
  let s = sql
    .replace(/\bNOW\(\)/g, "datetime('now')")
    .replace(/DATE_FORMAT\((\w+),\s*['"]([^'"]+)['"]\)/g, (_m, col, fmt) => {
      const map = { '%Y-%m-%d': '%Y-%m-%d', '%Y-%m': '%Y-%m', '%H:%i': '%H:%M', '%i': '%M' }
      return `strftime('${map[fmt] || fmt.replace(/%/g, '%')}', ${col})`
    })
    .replace(/FROM_UNIXTIME\((\w+)\)/g, (_m, col) => `datetime(${col}, 'unixepoch')`)
    .replace(/UNIX_TIMESTAMP\(\)/g, "strftime('%s')")
    .replace(/\bIFNULL\b/gi, 'COALESCE')
    .replace(/FIND_IN_SET\((\w+),\s*(\w+)\)/g, (_m, a, b) => `instr(','||${b}||',', ','||${a}||',')`)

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

// sql.js 执行查询（带参数）→ 返回 rows 数组
function _select(sql, params) {
  const stmt = _db.prepare(sql)
  if (params && params.length) stmt.bind(params)
  const columns = stmt.getColumnNames()
  const rows = []
  while (stmt.step()) {
    const obj = {}
    for (let i = 0; i < columns.length; i++) {
      obj[columns[i]] = stmt.getAsObject()[columns[i]]
    }
    rows.push(obj)
  }
  stmt.free()
  return rows
}

// sql.js 执行写操作 → 返回 {affectedRows, insertId}
function _write(sql, params) {
  // 带参数的写：用 prepare + step
  if (params && params.length) {
    const stmt = _db.prepare(sql)
    stmt.bind(params)
    stmt.step()
    stmt.free()
  } else {
    // 不带参数的写：直接 run（支持多条语句）
    _db.run(sql)
  }
  _writeNeedsSave = true
  return { affectedRows: _db.getRowsModified(), insertId: _db.exec('SELECT last_insert_rowid()')[0]?.values[0][0] || null }
}

// 导出 pool：mysql2 兼容层
export const pool = {
  async query(rawSql, params = []) {
    if (!_db) await init()
    const { sql, params: paramArr } = adaptSql(String(rawSql), params)

    try {
      const trimmed = sql.trim().toUpperCase()
      if (trimmed.startsWith('SELECT')) {
        const rows = _select(sql, paramArr)
        return [rows]  // mysql2 [rows[]]
      } else {
        const info = _write(sql, paramArr)
        return [info]  // mysql2 [{affectedRows, insertId}]
      }
    } catch (e) {
      console.error(`[sql.js] ${e.message}\n  SQL: ${sql.slice(0, 200)}\n  params:`, paramArr.slice(0, 5))
      throw e
    }
  },

  async end() { saveToDisk() },
  async getConnection() { return pool }
}

// 立即初始化（模块加载时就启动）
init().catch(e => { console.error('[db] init failed:', e) })

export const DB_PATH_EXPORT = DB_PATH
