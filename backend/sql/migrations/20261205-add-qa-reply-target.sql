-- ============================================================
-- 衣集 YIJI · 2026-12-05 数据库迁移
-- 目的：问大家回复支持"回复某个人"，记录被回复的回复与显示名
-- 幂等：先查 information_schema 再决定是否 ALTER，可重复执行
-- 用法：
--   mysql -h127.0.0.1 -P3306 -uroot -p123456 micro_mall \
--     < server/sql/migrations/20261205-add-qa-reply-target.sql
-- ============================================================

SET @db := DATABASE();

-- parent_id：被回复的回复 id；回复"回答本身"时为 NULL
SET @has_parent := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = @db AND table_name = 'product_qa_reply' AND column_name = 'parent_id'
);
SET @sql := IF(@has_parent = 0,
  'ALTER TABLE product_qa_reply ADD COLUMN parent_id INT NULL COMMENT ''被回复的回复ID，回复回答本身时为 NULL'' AFTER user_id',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- reply_to_name：被回复人的显示名快照，避免对方改昵称后历史记录失真
SET @has_target := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = @db AND table_name = 'product_qa_reply' AND column_name = 'reply_to_name'
);
SET @sql := IF(@has_target = 0,
  'ALTER TABLE product_qa_reply ADD COLUMN reply_to_name VARCHAR(50) NOT NULL DEFAULT '''' COMMENT ''被回复人显示名'' AFTER parent_id',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 索引：按父回复查子回复（当前前端平铺展示，保留索引便于后续做楼层）
SET @has_idx := (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = @db AND table_name = 'product_qa_reply' AND index_name = 'idx_parent'
);
SET @sql := IF(@has_idx = 0,
  'ALTER TABLE product_qa_reply ADD KEY idx_parent (parent_id)',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 执行后校验：应返回 2 行（parent_id / reply_to_name）
SELECT column_name, column_type, is_nullable
FROM information_schema.columns
WHERE table_schema = @db
  AND table_name = 'product_qa_reply'
  AND column_name IN ('parent_id', 'reply_to_name')
ORDER BY column_name;
