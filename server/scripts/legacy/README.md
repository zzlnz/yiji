# 历史脚本

> 最后核对：2026-12-04。这些脚本只用于旧 SQLite 迁移或旧商城初始化，不是当前服饰库的推荐入口。

- `sync-sqlite-to-mysql.mjs`：把 `server/legacy/sqlite/micro-mall.db` 同步到 MySQL。
- `init-db.js`：旧商城种子初始化，会写入已废弃的通用商品数据；不要在当前 `micro_mall` 库执行。

当前服饰种子在 `server/scripts/seed/`：

```bash
node scripts/seed/seed-demo-users.mjs
node scripts/seed/apply-fashion.mjs   # 只对已有 40 商品基线执行，先停服并备份
```

当前运行说明见根 `README.md` 和 `docs/delivery/启动说明.md`。
