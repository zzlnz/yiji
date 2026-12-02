// 临时脚本：给 admin.js 所有写操作路由补齐 requireRole 守卫
// 执行后删除本脚本
import { readFileSync, writeFileSync } from 'fs'

const path = '/Users/zhanshuihua/Desktop/web期末大作业/server/src/routes/admin.js'
let src = readFileSync(path, 'utf-8')

// 角色权限矩阵（按路由路径前缀匹配）
// 顺序：长前缀优先匹配
const PERMS = [
  // admin only
  { match: "router.patch('/admins/:id/role'", role: "['admin']" },
  // admin + operator + service (客服相关)
  { match: "router.post('/after-sales/:id/approve'", role: "['admin', 'operator', 'service']" },
  { match: "router.post('/after-sales/:id/reject'", role: "['admin', 'operator', 'service']" },
  { match: "router.put('/reviews/:id/reply'", role: "['admin', 'operator', 'service']" },
  // admin + service (客服工作台)
  { match: "router.post('/chat/:userId'", role: "['admin', 'service']" },
  { match: "router.post('/chat/:userId/read'", role: "['admin', 'service']" },
  { match: "router.post('/quick-replies'", role: "['admin', 'service']" },
  { match: "router.put('/quick-replies/:id'", role: "['admin', 'service']" },
  { match: "router.delete('/quick-replies/:id'", role: "['admin', 'service']" },
  // all admin roles (个人中心自服务)
  { match: "router.put('/profile'", role: "['admin', 'operator', 'service', 'readonly']" },
  { match: "router.put('/password'", role: "['admin', 'operator', 'service', 'readonly']" },
]

// 默认：admin + operator（不含 service / readonly）
const DEFAULT_ROLE = "['admin', 'operator']"

// 查找所有写操作路由（已经有 requireRole 的跳过）
const writeRe = /router\.(post|put|patch|delete)\('([^']+)'/g
const alreadyGuardedRe = /requireRole\(\[.*\]\),/

let matches = []
let m
while ((m = writeRe.exec(src)) !== null) {
  // 看匹配行 + 下一行是否已有 requireRole
  const afterMatch = src.slice(m.index + m[0].length, m.index + m[0].length + 80)
  if (afterMatch.startsWith(', requireRole(')) {
    console.log(`  SKIP (already guarded): ${m[1]} ${m[2]}`)
    continue
  }
  matches.push({ index: m.index, fullMatch: m[0], method: m[1], path: m[2] })
}

console.log(`共找到 ${matches.length} 个需补守卫的写路由`)

// 从后往前替换，避免 index 偏移
for (let i = matches.length - 1; i >= 0; i--) {
  const { index, fullMatch, path } = matches[i]
  let role = DEFAULT_ROLE
  for (const p of PERMS) {
    if (fullMatch.startsWith(p.match) || fullMatch === p.match) {
      role = p.role
      break
    }
  }
  // 插入位置：fullMatch 后面加 , requireRole(role)
  const injection = `, requireRole(${role})`
  src = src.slice(0, index + fullMatch.length) + injection + src.slice(index + fullMatch.length)
  console.log(`  [${role.replace(/'/g, '"')}] ${fullMatch}${injection}`)
}

writeFileSync(path, src)
console.log(`\n✅ 写入完成，admin.js 已更新`)
