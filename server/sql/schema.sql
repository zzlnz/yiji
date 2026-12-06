-- 衣集 YIJI 数据库 schema（MySQL 8，utf8mb4，当前 32 张表）
-- 注意：本文件用于首次建库，后续增量变更请使用幂等的 CREATE TABLE IF NOT EXISTS / ALTER TABLE 语句，勿在此文件中加入 DROP TABLE
CREATE DATABASE IF NOT EXISTS micro_mall DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE micro_mall;
-- DROP TABLE 已移除（禁止自动清数据）

CREATE TABLE IF NOT EXISTS admin_user (
  id INT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  nickname VARCHAR(50) NOT NULL DEFAULT '',
  role VARCHAR(20) NOT NULL DEFAULT 'admin',
  avatar VARCHAR(255) NOT NULL DEFAULT '',
  login_time DATETIME NULL,
  login_place VARCHAR(50) NOT NULL DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 后台操作日志。旧库从 31 表升到 32 表时，可单独执行
-- server/sql/migrations/20261204-add-admin-log.sql
CREATE TABLE IF NOT EXISTS admin_log (
  id INT PRIMARY KEY AUTO_INCREMENT,
  admin_id INT NOT NULL,
  admin_name VARCHAR(50) NOT NULL,
  action VARCHAR(80) NOT NULL COMMENT '操作类型: create_product / update_order_status / issue_invoice / delete_review ...',
  target VARCHAR(100) NOT NULL DEFAULT '' COMMENT '操作对象描述，如 product_id=1 / order_id=35',
  detail TEXT COMMENT '详情 JSON',
  ip VARCHAR(40) NOT NULL DEFAULT '',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_admin_time (admin_id, created_at),
  KEY idx_action (action)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user (
  id INT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  nickname VARCHAR(50) NOT NULL DEFAULT '',
  avatar VARCHAR(255) NOT NULL DEFAULT '',
  phone VARCHAR(20) NOT NULL DEFAULT '',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1启用 0禁用',
  login_place VARCHAR(32) NOT NULL DEFAULT '' COMMENT '最近登录地点（模拟）',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS category (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  level TINYINT NOT NULL DEFAULT 1,
  parent_id INT NULL,
  code INT NOT NULL DEFAULT 0,
  image VARCHAR(255) NOT NULL DEFAULT '',
  sort INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_parent (parent_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS product (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  original_price DECIMAL(10,2) NULL,
  category_id INT NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  sales INT NOT NULL DEFAULT 0,
  freight DECIMAL(10,2) NOT NULL DEFAULT 0,
  brand VARCHAR(50) NOT NULL DEFAULT '',
  specs VARCHAR(255) NOT NULL DEFAULT '',
  description TEXT,
  video_url VARCHAR(255) NOT NULL DEFAULT '' COMMENT '商品短视频地址（本地资源）',
  rich_detail MEDIUMTEXT NULL COMMENT '图文富文本详情（HTML）',
  image VARCHAR(255) NOT NULL DEFAULT '',
  is_new TINYINT NOT NULL DEFAULT 0,
  is_hot TINYINT NOT NULL DEFAULT 0,
  is_on_sale TINYINT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_category (category_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS product_image (
  id INT PRIMARY KEY AUTO_INCREMENT,
  product_id INT NOT NULL,
  url VARCHAR(255) NOT NULL,
  sort INT NOT NULL DEFAULT 0,
  KEY idx_product (product_id)
) ENGINE=InnoDB;

-- 多规格 SKU：同一商品的不同规格组合，拥有独立价格 / 库存 / 图片
-- specs 存规格快照 JSON，如 [{"name":"颜色","value":"红"},{"name":"尺码","value":"L"}]
CREATE TABLE IF NOT EXISTS product_sku (
  id INT PRIMARY KEY AUTO_INCREMENT,
  product_id INT NOT NULL,
  sku_code VARCHAR(50) NOT NULL DEFAULT '',
  specs VARCHAR(255) NOT NULL DEFAULT '',
  price DECIMAL(10,2) NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  image VARCHAR(255) NOT NULL DEFAULT '',
  status TINYINT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_product (product_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cart_item (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  sku_id INT NOT NULL DEFAULT 0,
  quantity INT NOT NULL DEFAULT 1,
  checked TINYINT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_product_sku (user_id, product_id, sku_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id INT PRIMARY KEY AUTO_INCREMENT,
  order_no VARCHAR(32) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending_payment',
  receiver VARCHAR(50) NOT NULL DEFAULT '',
  address VARCHAR(255) NOT NULL DEFAULT '',
  remark VARCHAR(255) NOT NULL DEFAULT '',
  coupon_id INT NULL,
  seckill_id INT NULL COMMENT '秒杀活动 id',
  discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  balance_used DECIMAL(10,2) NOT NULL DEFAULT 0,
  points_used INT NOT NULL DEFAULT 0,
  points_earned INT NOT NULL DEFAULT 0,
  pay_method VARCHAR(20) NOT NULL DEFAULT 'weixin' COMMENT '支付方式 weixin/alipay/balance/cod',
  tracking_no VARCHAR(40) NOT NULL DEFAULT '' COMMENT '模拟运单号',
  carrier VARCHAR(40) NOT NULL DEFAULT '' COMMENT '模拟承运商',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  paid_at DATETIME NULL,
  received_at DATETIME NULL,
  KEY idx_user (user_id),
  KEY idx_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_item (
  id INT PRIMARY KEY AUTO_INCREMENT,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  sku_id INT NOT NULL DEFAULT 0,
  sku_specs VARCHAR(255) NOT NULL DEFAULT '',
  product_name VARCHAR(100) NOT NULL,
  image VARCHAR(255) NOT NULL DEFAULT '',
  price DECIMAL(10,2) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  KEY idx_order (order_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS invoice (
  id INT PRIMARY KEY AUTO_INCREMENT,
  order_id INT NOT NULL,
  user_id INT NOT NULL,
  type VARCHAR(20) NOT NULL DEFAULT 'electronic' COMMENT '发票类型 electronic 电子普票',
  title VARCHAR(100) NOT NULL DEFAULT '' COMMENT '发票抬头',
  tax_no VARCHAR(30) NOT NULL DEFAULT '' COMMENT '税号',
  status VARCHAR(20) NOT NULL DEFAULT 'pending' COMMENT 'pending 待开票 / issued 已开票',
  pdf_url VARCHAR(255) NOT NULL DEFAULT '' COMMENT '模拟发票文件地址',
  amount DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '开票金额',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  issued_at DATETIME NULL,
  KEY idx_order (order_id),
  KEY idx_user (user_id),
  KEY idx_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notification (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  type VARCHAR(20) NOT NULL DEFAULT 'order' COMMENT 'order 订单 / coupon 优惠券 / activity 活动',
  title VARCHAR(100) NOT NULL DEFAULT '',
  content VARCHAR(500) NOT NULL DEFAULT '',
  is_read TINYINT NOT NULL DEFAULT 0 COMMENT '0 未读 1 已读',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_read (user_id, is_read),
  KEY idx_user_created (user_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS review (
  id INT PRIMARY KEY AUTO_INCREMENT,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  user_id INT NOT NULL,
  rating TINYINT NOT NULL DEFAULT 5,
  content VARCHAR(500) NOT NULL DEFAULT '',
  images VARCHAR(1000) NOT NULL DEFAULT '' COMMENT '晒图 JSON 数组',
  likes INT NOT NULL DEFAULT 0 COMMENT '点赞数',
  is_essence TINYINT NOT NULL DEFAULT 0 COMMENT '1精华置顶',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1显示 0隐藏待审核',
  reply VARCHAR(500) NOT NULL DEFAULT '' COMMENT '商家回复',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS after_sale (
  id INT PRIMARY KEY AUTO_INCREMENT,
  order_id INT NOT NULL,
  user_id INT NOT NULL,
  type VARCHAR(20) NOT NULL DEFAULT 'refund',
  reason VARCHAR(255) NOT NULL DEFAULT '',
  images VARCHAR(500) NOT NULL DEFAULT '',
  refund_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  prev_status VARCHAR(20) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'processing',
  admin_remark VARCHAR(255) NOT NULL DEFAULT '',
  reject_reason VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  handled_at DATETIME NULL,
  KEY idx_user (user_id),
  KEY idx_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS message_group (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  type VARCHAR(20) NOT NULL DEFAULT 'shop',
  avatar VARCHAR(255) NOT NULL DEFAULT '',
  last_content VARCHAR(255) NOT NULL DEFAULT '',
  last_time DATETIME NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chat_record (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  group_id INT NOT NULL,
  sender VARCHAR(10) NOT NULL DEFAULT 'user',
  content VARCHAR(500) NOT NULL,
  is_read TINYINT NOT NULL DEFAULT 0 COMMENT '用户消息是否已被客服阅读',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_group (user_id, group_id),
  KEY idx_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quick_reply (
  id INT PRIMARY KEY AUTO_INCREMENT,
  content VARCHAR(255) NOT NULL,
  sort INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 首页轮播图（运营可后台管理）
CREATE TABLE IF NOT EXISTS banner (
  id INT PRIMARY KEY AUTO_INCREMENT,
  image VARCHAR(255) NOT NULL COMMENT '图片地址',
  title VARCHAR(100) NOT NULL DEFAULT '' COMMENT '标题',
  link VARCHAR(255) NOT NULL DEFAULT '' COMMENT '跳转链接：站内路径或 http(s) 外链',
  sort INT NOT NULL DEFAULT 0 COMMENT '排序，越大越靠前',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1上线 0下线',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS visit_log (
  id INT PRIMARY KEY AUTO_INCREMENT,
  path VARCHAR(100) NOT NULL DEFAULT '/',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 前台行为埋点：访问 → 商品 → 加购 → 下单 → 支付漏斗
CREATE TABLE IF NOT EXISTS analytics_event (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  session_id VARCHAR(64) NOT NULL,
  user_id INT NULL,
  event_type VARCHAR(32) NOT NULL,
  page_path VARCHAR(255) NULL,
  product_id INT NULL,
  order_id INT NULL,
  metadata TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_event_created (event_type, created_at),
  KEY idx_session_created (session_id, created_at),
  KEY idx_product_created (product_id, created_at)
) ENGINE=InnoDB;

-- 收货地址簿
CREATE TABLE IF NOT EXISTS address (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  receiver VARCHAR(50) NOT NULL,
  phone VARCHAR(20) NOT NULL DEFAULT '',
  detail VARCHAR(255) NOT NULL,
  is_default TINYINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user (user_id)
) ENGINE=InnoDB;

-- 优惠券模板（满减 / 折扣 / 无门槛 / 品类券 / 新人券）
CREATE TABLE IF NOT EXISTS coupon (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  type VARCHAR(20) NOT NULL DEFAULT 'full_reduction' COMMENT 'full_reduction满减/discount折扣/no_threshold无门槛/category品类券/new_user新人券',
  amount DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '满减/无门槛/品类券的优惠金额',
  discount DECIMAL(3,2) NULL COMMENT '折扣率（0.10~0.99），折扣券用',
  min_amount DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '使用门槛金额',
  category_id INT NULL COMMENT '品类券限定分类 id',
  valid_days INT NOT NULL DEFAULT 7,
  points_cost INT NOT NULL DEFAULT 0 COMMENT '积分兑换所需积分，0 表示不可兑换',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1启用 0停用',
  total_count INT NOT NULL DEFAULT 0 COMMENT '发放总量，0 不限',
  received_count INT NOT NULL DEFAULT 0 COMMENT '已领取数',
  per_user_limit INT NOT NULL DEFAULT 1 COMMENT '每人限领张数',
  description VARCHAR(200) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 用户领券记录
CREATE TABLE IF NOT EXISTS user_coupon (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  coupon_id INT NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'unused',
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expire_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  order_id INT NULL,
  KEY idx_user (user_id)
) ENGINE=InnoDB;

-- 每日签到（streak 为截至当日的连续签到天数）
CREATE TABLE IF NOT EXISTS check_in (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  check_date DATE NOT NULL,
  streak INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_date (user_id, check_date)
) ENGINE=InnoDB;

-- 抽奖记录（每次签到获得 1 次机会，抽奖消耗 1 次）
CREATE TABLE IF NOT EXISTS lottery_log (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  prize VARCHAR(50) NOT NULL,
  coupon_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user (user_id)
) ENGINE=InnoDB;

-- 用户钱包（余额 + 积分），每个用户一行
CREATE TABLE IF NOT EXISTS wallet (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL UNIQUE,
  balance DECIMAL(10,2) NOT NULL DEFAULT 0,
  points INT NOT NULL DEFAULT 0,
  total_recharged DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 余额流水（充值 / 消费 / 退款）
CREATE TABLE IF NOT EXISTS wallet_log (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  change_amount DECIMAL(10,2) NOT NULL COMMENT '正数收入，负数支出',
  balance_after DECIMAL(10,2) NOT NULL,
  type VARCHAR(20) NOT NULL DEFAULT '' COMMENT 'recharge/consume/refund',
  remark VARCHAR(255) NOT NULL DEFAULT '',
  ref_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user (user_id)
) ENGINE=InnoDB;

-- 积分流水（签到 / 下单 / 评价 / 兑换 / 抵扣）
CREATE TABLE IF NOT EXISTS points_log (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  change_amount INT NOT NULL COMMENT '正数获得，负数消耗',
  balance_after INT NOT NULL,
  type VARCHAR(20) NOT NULL DEFAULT '' COMMENT 'checkin/order/review/exchange/deduct/refund',
  remark VARCHAR(255) NOT NULL DEFAULT '',
  ref_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user (user_id)
) ENGINE=InnoDB;

-- 秒杀 / 限时抢购活动
CREATE TABLE IF NOT EXISTS seckill (
  id INT PRIMARY KEY AUTO_INCREMENT,
  product_id INT NOT NULL,
  seckill_price DECIMAL(10,2) NOT NULL COMMENT '秒杀价',
  original_price DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '原价快照',
  stock INT NOT NULL DEFAULT 0 COMMENT '秒杀库存',
  sold INT NOT NULL DEFAULT 0 COMMENT '已抢数量',
  limit_per_user INT NOT NULL DEFAULT 1 COMMENT '每人限购，0 不限',
  start_time DATETIME NOT NULL,
  end_time DATETIME NOT NULL,
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1启用 0停用',
  sort INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_product (product_id),
  KEY idx_status_time (status, start_time, end_time)
) ENGINE=InnoDB;

-- 资讯 / 攻略文章（内容运营）
CREATE TABLE IF NOT EXISTS article (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(150) NOT NULL,
  cover VARCHAR(255) NOT NULL DEFAULT '' COMMENT '封面图',
  summary VARCHAR(255) NOT NULL DEFAULT '' COMMENT '摘要',
  content MEDIUMTEXT NULL COMMENT '正文 HTML',
  category VARCHAR(30) NOT NULL DEFAULT '' COMMENT '分类：选购指南/使用技巧/新品资讯',
  related_product_ids VARCHAR(255) NOT NULL DEFAULT '' COMMENT '关联商品 id，逗号分隔',
  author VARCHAR(50) NOT NULL DEFAULT '微商城编辑部',
  views INT NOT NULL DEFAULT 0,
  sort INT NOT NULL DEFAULT 0,
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1发布 0草稿',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_status_sort (status, sort)
) ENGINE=InnoDB;

-- 专题 / 活动页（聚合商品 + 氛围头图 + 活动规则）
CREATE TABLE IF NOT EXISTS topic (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(100) NOT NULL,
  subtitle VARCHAR(255) NOT NULL DEFAULT '',
  cover VARCHAR(255) NOT NULL DEFAULT '' COMMENT '氛围头图',
  rule VARCHAR(500) NOT NULL DEFAULT '' COMMENT '活动规则',
  product_ids VARCHAR(500) NOT NULL DEFAULT '' COMMENT '聚合商品 id，逗号分隔',
  skin VARCHAR(30) NOT NULL DEFAULT '' COMMENT '联动皮肤标识',
  sort INT NOT NULL DEFAULT 0,
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1上线 0下线',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_status_sort (status, sort)
) ENGINE=InnoDB;

-- 商品问答（问大家）
CREATE TABLE IF NOT EXISTS product_qa (
  id INT PRIMARY KEY AUTO_INCREMENT,
  product_id INT NOT NULL,
  user_id INT NULL COMMENT '提问者',
  question VARCHAR(500) NOT NULL,
  answer VARCHAR(500) NOT NULL DEFAULT '',
  answer_by VARCHAR(20) NOT NULL DEFAULT '' COMMENT '商家 / 买家昵称',
  is_answered TINYINT NOT NULL DEFAULT 0 COMMENT '0 未答 1 已答',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  answered_at DATETIME NULL,
  KEY idx_product (product_id)
) ENGINE=InnoDB;

-- 问大家：回答下面的回复
CREATE TABLE IF NOT EXISTS product_qa_reply (
  id INT PRIMARY KEY AUTO_INCREMENT,
  qa_id INT NOT NULL,
  user_id INT NULL COMMENT '回复者',
  parent_id INT NULL COMMENT '被回复的回复ID，回复回答本身时为 NULL',
  reply_to_name VARCHAR(50) NOT NULL DEFAULT '' COMMENT '被回复人显示名',
  content VARCHAR(500) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_qa (qa_id),
  KEY idx_parent (parent_id),
  CONSTRAINT fk_qa_reply_qa FOREIGN KEY (qa_id) REFERENCES product_qa(id) ON DELETE CASCADE
) ENGINE=InnoDB;
