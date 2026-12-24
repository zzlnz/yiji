-- ============================================================
-- 衣集 YIJI · 2026-12-04 数据库迁移
-- 目的：补齐 admin_log 表，使旧 31 表备份/数据库与当前 32 表结构一致
-- 幂等：使用 CREATE TABLE IF NOT EXISTS，可重复执行
-- 用法：
--   mysql -h127.0.0.1 -P3306 -uroot -p123456 micro_mall \
--     < server/sql/migrations/20261204-add-admin-log.sql
-- ============================================================

CREATE TABLE IF NOT EXISTS admin_log (
  id INT NOT NULL AUTO_INCREMENT,
  admin_id INT NOT NULL,
  admin_name VARCHAR(50) NOT NULL,
  action VARCHAR(80) NOT NULL COMMENT '操作类型: create_product / update_order_status / issue_invoice / delete_review ...',
  target VARCHAR(100) NOT NULL DEFAULT '' COMMENT '操作对象描述，如 product_id=1 / order_id=35',
  detail TEXT COMMENT '详情 JSON',
  ip VARCHAR(40) NOT NULL DEFAULT '',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_admin_time (admin_id, created_at),
  KEY idx_action (action)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

-- 执行后校验（应返回 1）
SELECT COUNT(*) AS admin_log_table_exists
FROM information_schema.tables
WHERE table_schema = DATABASE()
  AND table_name = 'admin_log';
