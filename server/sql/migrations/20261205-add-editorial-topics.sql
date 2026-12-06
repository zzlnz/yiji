-- 20261205 首页专题扩充：在原有 3 个专题后补充 3 个编辑企划
-- 说明：topic 表无唯一键冲突风险，用主键 + ON DUPLICATE KEY UPDATE 保证可重复执行
USE micro_mall;

-- 1. 既有专题顺延排序，保持原有先后：冬日静物诗 → 织物的温度 → 城市与身体
UPDATE topic SET sort = 6 WHERE id = 1;
UPDATE topic SET sort = 5 WHERE id = 2;
UPDATE topic SET sort = 4 WHERE id = 3;

-- 2. 新增专题（id 4-6）
INSERT INTO topic (id, title, subtitle, cover, rule, product_ids, skin, sort, status)
VALUES
  (4, '奶油与沙', '奶油白针织 · 米白大衣 · 沙色半裙', '/images/fashion/details/p09-crm-look.jpg',
   '奶油白与沙色单品组合，满 800 减 80；支持 7 天无理由。', '9,13,35,4,32,38', '', 3, 1),
  (5, '橄榄周末', '工装夹克 · 连体裤 · 原色牛仔', '/images/fashion/details/p08-olv-look.jpg',
   '工装系列两件 9 折，赠品牌帆布袋；全场顺丰包邮。', '8,36,30,40,19,37', '', 2, 1),
  (6, '深色留白', '酒红针织 · 丝绒长裙 · 炭灰阔腿裤', '/images/fashion/details/p10-brg-look.jpg',
   '酒红与炭灰单品，满 1200 减 150；会员可叠加券。', '10,26,21,27,25,39', '', 1, 1)
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  subtitle = VALUES(subtitle),
  cover = VALUES(cover),
  rule = VALUES(rule),
  product_ids = VALUES(product_ids),
  skin = VALUES(skin),
  sort = VALUES(sort),
  status = VALUES(status);
