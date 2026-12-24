-- ============================================================
-- 衣集 YIJI · 2026-12-06 数据库迁移
-- 目的：新增前台行为埋点表，支持访问 → 商品详情 → 加购 → 提交订单 → 支付漏斗
-- 幂等：CREATE TABLE IF NOT EXISTS，可重复执行
-- 用法：
--   mysql -h127.0.0.1 -P3306 -uroot -p123456 micro_mall \
--     < server/sql/migrations/20261206-add-analytics-event.sql
-- ============================================================

CREATE TABLE IF NOT EXISTS analytics_event (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  session_id VARCHAR(64) NOT NULL COMMENT '前端会话标识，漏斗按此去重',
  user_id INT NULL COMMENT '登录用户 id，未登录为空',
  event_type VARCHAR(32) NOT NULL COMMENT 'page_view/product_view/add_cart/order_created/pay_success',
  page_path VARCHAR(255) NULL COMMENT '事件发生页路径',
  product_id INT NULL COMMENT '商品详情/加购事件关联商品',
  order_id INT NULL COMMENT '下单/支付事件关联订单',
  metadata TEXT NULL COMMENT '附加 JSON 字符串',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_event_created (event_type, created_at),
  KEY idx_session_created (session_id, created_at),
  KEY idx_product_created (product_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 执行后校验：应返回 analytics_event
SHOW TABLES LIKE 'analytics_event';
