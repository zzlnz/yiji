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

// sql.js 是单进程内存库，这里用 SQLite 原生事务 + 互斥队列模拟 mysql2 的连接事务：
// - beginTransaction 串行获取事务所有权（等待前一个事务结束），再执行 BEGIN
// - commit / rollback 结束事务并释放所有权；rollback 恢复事务开始前的落盘标记
// - release 为 no-op（所有连接共享同一个 sql.js Database，无需归还连接池）
// 注意：SQLite 无 MySQL 的 FOR UPDATE 行锁语义，并发写通过事务队列整体串行化。
let _txActive = false
let _txUnlock = null
let _txQueue = Promise.resolve()
let _txFlagBefore = false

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
// sql.js 的 Database 没有 data 属性，必须用 export() 导出整个数据库镜像。
// 事务进行中不落盘，避免把未提交的中间状态写入文件。
function saveToDisk() {
  if (!_writeNeedsSave || !_db || _txActive) return
  try {
    fs.writeFileSync(DB_PATH, Buffer.from(_db.export()))
    _writeNeedsSave = false
  } catch (e) {
    console.warn('[db] saveToDisk failed:', e.message)
  }
}
setInterval(saveToDisk, 5000).unref()

// 退出钩子补一次同步落盘；SIGINT/SIGTERM 先保存再退出，保证写操作不丢失。
process.once('beforeExit', () => saveToDisk())
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.once(sig, () => {
    saveToDisk()
    process.exit(0)
  })
}

// MySQL → SQLite 语法适配（集中处理，所有 pool.query / conn.query 均经过此函数）
function adaptSql(sql, params = []) {
  const DATE_FORMAT_MAP = {
    '%Y-%m-%d': '%Y-%m-%d',
    '%Y-%m': '%Y-%m',
    '%H:%i': '%H:%M',
    '%i': '%M'
  }
  let s = String(sql)
    .replace(/\bINSERT\s+IGNORE\b/gi, 'INSERT OR IGNORE')
    .replace(/\s+FOR\s+UPDATE\b/gi, '') // SQLite 无行锁，由事务队列串行化
    .replace(/\bDATE_SUB\(\s*CURDATE\(\)\s*,\s*INTERVAL\s+([\w?]+)\s+DAY\s*\)/gi,
      (_m, n) => `date('now', '-' || ${n} || ' day')`)
    .replace(/\bDATE_ADD\(\s*NOW\(\)\s*,\s*INTERVAL\s+([\w?]+)\s+DAY\s*\)/gi,
      (_m, n) => `datetime('now', '+' || ${n} || ' day')`)
    .replace(/\bCURDATE\(\)/gi, "date('now')")
    .replace(/\bNOW\(\)/g, "datetime('now')")
    .replace(/\bDATE_FORMAT\(\s*date\('now'\)\s*,\s*'([^']+)'\s*\)/gi,
      (_m, fmt) => `strftime('${DATE_FORMAT_MAP[fmt] || fmt}', 'now')`)
    .replace(/\bDATE_FORMAT\(\s*([\w.]+)\s*,\s*'([^']+)'\s*\)/gi,
      (_m, col, fmt) => `strftime('${DATE_FORMAT_MAP[fmt] || fmt}', ${col})`)
    // CAST 保证 month/year 返回数字，与前端 r.month === i + 1 的数字比较一致
    .replace(/\bMONTH\(\s*([\w.]+)\s*\)/gi, (_m, col) => `CAST(strftime('%m', ${col}) AS INTEGER)`)
    .replace(/\bYEAR\(\s*([\w.]+)\s*\)/gi, (_m, col) => `CAST(strftime('%Y', ${col}) AS INTEGER)`)
    .replace(/\bFIELD\(\s*([\w.]+)\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*\)/gi,
      (_m, col, a, b, c) => `CASE ${col} WHEN '${a}' THEN 0 WHEN '${b}' THEN 1 WHEN '${c}' THEN 2 ELSE 3 END`)
    .replace(/\bFROM_UNIXTIME\(\s*([\w.]+)\s*\)/gi, (_m, col) => `datetime(${col}, 'unixepoch')`)
    .replace(/\bUNIX_TIMESTAMP\(\)/gi, "strftime('%s')")
    .replace(/\bIFNULL\b/gi, 'COALESCE')
    .replace(/\bFIND_IN_SET\(\s*([\w.]+)\s*,\s*([\w.]+)\s*\)/gi,
      (_m, a, b) => `instr(','||${b}||',', ','||${a}||',')`)
    // SQLite 标量最大/最小值函数是 max()/min()
    .replace(/\bGREATEST\(/gi, 'MAX(')
    .replace(/\bLEAST\(/gi, 'MIN(')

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
  async getConnection() { return pool },

  // mysql2 兼容的事务接口；并发事务通过 _txQueue 排队，避免 sql.js 单连接重入。
  async beginTransaction() {
    if (!_db) await init()
    const previous = _txQueue
    let unlock = null
    _txQueue = new Promise(resolve => { unlock = resolve })
    await previous
    try {
      _db.run('BEGIN TRANSACTION')
      _txActive = true
      _txFlagBefore = _writeNeedsSave
      _txUnlock = unlock
    } catch (e) {
      unlock() // 事务未开启也必须释放队列，避免后续请求永久等待
      throw e
    }
  },

  async commit() {
    if (!_txActive) return
    try {
      _db.run('COMMIT')
      _writeNeedsSave = true
      _txActive = false // 先解除事务态，让 saveToDisk 可以导出已提交数据
      // 事务提交后立即落盘，避免提交结果只停留在内存
      saveToDisk()
    } finally {
      _txActive = false
      const unlock = _txUnlock
      _txUnlock = null
      if (unlock) unlock()
    }
  },

  async rollback() {
    if (!_txActive) return
    try {
      _db.run('ROLLBACK')
      _writeNeedsSave = _txFlagBefore // 回滚后不把未提交数据写入磁盘
    } finally {
      _txActive = false
      const unlock = _txUnlock
      _txUnlock = null
      if (unlock) unlock()
    }
  },

  // sql.js 只有一个共享实例，连接归还无需任何操作（兼容既有 finally 调用）。
  release() {}
}

// 立即初始化（模块加载时就启动）
init().catch(e => { console.error('[db] init failed:', e) })

export const DB_PATH_EXPORT = DB_PATH
