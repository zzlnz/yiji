-- 20261205 新增专题配图 + 首页轮播
-- 1) 专题 4/5/6 换用专用编辑大片（1600×1066，3:2，人物居右、左侧留白）
-- 2) banner 表补充 4/5/6 三个专题轮播位，首页 hero 轮播共 6 张
USE micro_mall;

UPDATE topic SET cover = '/images/fashion/editorial/topic-cream-sand.jpg' WHERE id = 4;
UPDATE topic SET cover = '/images/fashion/editorial/topic-olive-weekend.jpg' WHERE id = 5;
UPDATE topic SET cover = '/images/fashion/editorial/topic-deep-silence.jpg' WHERE id = 6;

INSERT INTO banner (id, image, title, link, sort, status)
VALUES
  (4, '/images/fashion/editorial/topic-cream-sand.jpg', '奶油与沙 · 奶油白与沙色的柔软组合', '/topics/4', 6, 1),
  (5, '/images/fashion/editorial/topic-olive-weekend.jpg', '橄榄周末 · 工装与原色牛仔的松弛周末', '/topics/5', 5, 1),
  (6, '/images/fashion/editorial/topic-deep-silence.jpg', '深色留白 · 酒红与炭灰的冬季层次', '/topics/6', 4, 1)
ON DUPLICATE KEY UPDATE
  image = VALUES(image),
  title = VALUES(title),
  link = VALUES(link),
  sort = VALUES(sort),
  status = VALUES(status);
