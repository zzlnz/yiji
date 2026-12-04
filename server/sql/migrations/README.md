# SQL 迁移

当前数据库基线：MySQL `micro_mall`，32 张表。

## 20261204-add-admin-log.sql

- 目的：补齐 `admin_log`，让旧 31 表备份/数据库与当前 32 表结构一致。
- 幂等：`CREATE TABLE IF NOT EXISTS`，可重复执行。
- 执行：

```bash
mysql -h127.0.0.1 -P3306 -uroot -p123456 micro_mall \
  < server/sql/migrations/20261204-add-admin-log.sql
```

- 校验：

```sql
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = DATABASE() AND table_name = 'admin_log';
-- 期望 1
```

新库直接执行 `server/sql/schema.sql` 已包含该表，不需要再单独执行本迁移。
