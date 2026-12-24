# SQL 迁移

当前数据库基线：MySQL `micro_mall`，33 张表。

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

## 20261205-add-qa-reply-target.sql

- 目的：问大家回复支持「回复某个人」，给 `product_qa_reply` 增加 `parent_id`、`reply_to_name` 与 `idx_parent`。
- 幂等：先查 `information_schema` 再决定是否 `ALTER`，可重复执行。
- 执行：

```bash
mysql -h127.0.0.1 -P3306 -uroot -p123456 micro_mall \
  < server/sql/migrations/20261205-add-qa-reply-target.sql
```

- 校验：

```sql
SELECT column_name, column_type FROM information_schema.columns
WHERE table_schema = DATABASE() AND table_name = 'product_qa_reply'
  AND column_name IN ('parent_id', 'reply_to_name');
-- 期望 2 行
```

- 兼容旧数据：历史回复 `parent_id` 为 `NULL`、`reply_to_name` 为空串，前端按普通回复展示。

## 20261205-add-editorial-topics.sql

- 目的：首页「造型手记」专题由 3 个扩充到 6 个，新增「奶油与沙」「橄榄周末」「深色留白」三个编辑企划，并把既有 3 个专题的 `sort` 顺延为 6 / 5 / 4。
- 幂等：新专题以主键 + `ON DUPLICATE KEY UPDATE` 写入，可重复执行；既有专题只更新 `sort`。
- 执行：

```bash
mysql -h127.0.0.1 -P3306 -uroot -p123456 micro_mall \
  < server/sql/migrations/20261205-add-editorial-topics.sql
```

- 校验：

```sql
SELECT id, title, sort FROM topic ORDER BY sort DESC;
-- 期望 6 行：冬日静物诗 / 织物的温度 / 城市与身体 / 奶油与沙 / 橄榄周末 / 深色留白
```

- 封面复用 `micro-mall/public/images/fashion/details/` 下的 look 图（p09 / p08 / p10），无需新增素材文件。

## 20261205-topic-covers-and-hero-banners.sql

- 目的：给新增专题 4/5/6 换专用编辑大片（`/images/fashion/editorial/topic-cream-sand.jpg`、`topic-olive-weekend.jpg`、`topic-deep-silence.jpg`），并在 `banner` 表补 3 条专题轮播，首页 hero 从 3 张变 6 张。
- 幂等：`UPDATE topic` 按主键；`banner` 以主键 4/5/6 + `ON DUPLICATE KEY UPDATE` 写入，可重复执行。
- 执行：

```bash
mysql -h127.0.0.1 -P3306 -uroot -p123456 micro_mall \
  < server/sql/migrations/20261205-topic-covers-and-hero-banners.sql
```

- 校验：

```sql
SELECT id, title, link, sort FROM banner ORDER BY sort DESC;
-- 期望 6 行，4/5/6 在前，链接分别为 /topics/4 /topics/5 /topics/6
```

## 20261206-add-analytics-event.sql

- 目的：新增 `analytics_event` 前台行为埋点表，支撑后台「访问 → 商品详情 → 加购 → 提交订单 → 支付成功」转化漏斗。
- 幂等：`CREATE TABLE IF NOT EXISTS`，可重复执行。
- 执行：

```bash
mysql -h127.0.0.1 -P3306 -uroot -p123456 micro_mall \
  < server/sql/migrations/20261206-add-analytics-event.sql
```

- 校验：

```sql
SHOW TABLES LIKE 'analytics_event';
-- 期望返回 1 行
```

- 说明：前端只在商城路由上报事件，后台操作不计入漏斗；历史访问没有事件数据，漏斗从迁移上线后开始累计。
