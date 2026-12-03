# 服饰站分类树与数据替换方案（待拍板）

> 产出：需求发现分析师许明需｜逐字段核对真实源码，未修改任何文件、未执行任何 SQL。
> 依据：`server/sql/schema.sql`、`server/scripts/init-db.js`、`server/scripts/export-seed.mjs`、`server/src/db.js`、`server/src/utils/sku.js`、`server/src/utils/category.js`、`ProductDetail.vue`、`Category.vue`、`Search.vue`、`ProductFilter.vue`、`sanitize.js`，并参考 COS / Miu Miu / Everlane / UNIQLO / Awwwards 编辑电商的真实做法。

---

## 0. 三条最重要的结论

1. **表结构零改动、API 零改动**。`product.specs` / `product_sku.specs` 原生存 JSON 规格组，`ProductDetail.vue` 已完整实现颜色×尺码选择、缺货置灰、SKU 联动价格库存图片。`product_sku` 当前是空表，服饰化只需**填数据**，不需要动表。
2. **id 必须复用**：`product.id 1–40` 被订单/购物车/评价/秒杀/专题等按 id 引用；`category` 复用 23/24 个现有 id（7 个一级全部保留只改名，16 个二级保留只改名），新增 5 个。换 id 会大面积失联。
3. **替换前必须先停 server**。运行时是 sql.js 内存库，每 5 秒及退出时会用内存副本整文件覆盖落盘，不停服会让替换白做、备份失效。

---

## 1. 服饰站体验补齐清单（全部落在现有字段/组件，不动 API）

| 体验 | 参考做法 | 承载位置 |
|---|---|---|
| 颜色 × 尺码选择 | COS / UNIQLO 先选色再选码、无货置灰 | `product.specs` 规格组 JSON + `product_sku` 行；`ProductDetail.vue` 的 `specGroups` / `isValueDisabled` / `matchedSku` 现成 |
| 尺码表 | COS「尺码指南」、Miu Miu PDP 给成衣尺寸 | `product.rich_detail` 的 `<table>`（「宝贝详情」已 `v-html="safeRich"` 渲染） |
| 模特身高 + 试穿尺码 | Miu Miu：`model is 178 cm and wears size 38` | `rich_detail` 模特信息块；`product_qa` 提问框已是「身高 165 穿什么码？」 |
| 面料成分 + 洗护 | Miu Miu `materials and care`、COS 强调触感 | `rich_detail` 成分表 + 洗护段；`product.name` 带材质词 |
| 来源 / 工艺故事 | Everlane「Radical Transparency」 | `rich_detail`「关于这件」+ `article`（面料科普）+ `topic`（系列叙事） |
| 上身/平铺/细节/lookbook 图 | COS 大图讲面料、Marrisa Wilson NY lookbook | `product.image`、`product_image.url+sort`（0 上身 / 1 平铺 / 2 细节 / 3 背面 / 4 lookbook）、`product_sku.image` 颜色变体；PDP 图集现成 |
| 分类筛选维度 | UNIQLO 品类导航 + 季节系列 | 品类/品牌/价格/有货 → `Search.vue`+`ProductFilter.vue` 现成；颜色 → `specs` 颜色值；版型/季节 → 写进 `name`+`rich_detail`+`topic`，**不新增字段** |
| 首页讲季节故事 | UNIQLO 季节系列、Sézane 暖调叙事 | `banner` 季节主视觉、`topic` lookbook、`article` 编辑精选、`Home.vue` 楼层（沿用已确认 IA） |
| 版型语言 | COS 商品名带「廓形/修身版型」 | 命名规范 `[材质/工艺]+[版型]+[品类] · [颜色]` |
| 整套购买 | lookbook shop the look | `topic.product_ids` / `article.related_product_ids`（字段已存在且前端已消费） |

**两个前端同步项（视觉重构阶段做，不动 API/表）**
- `ProductFilter.vue:47-52` 价格带硬编码 `¥50以下/50-100/100-300/300以上`，服饰客单价 ¥159–1590 会让前三档全空 → 改文案为 `¥300以下 / 300-600 / 600-1000 / 1000以上`。
- `product.brand` 收敛为 6 个一致字符串，否则品牌筛选 chip 会重复。
- 品类券 `category_id` 指向一级 id 1–7，`getDescendantIds()` 可自动覆盖全部二级。

---

## 2. 分类树方案（拍板项之一）

**编码策略**：一级 id 1–7、二级 `百位(父级id)+序号`、`code = id`、图片 `/images/categories/c{id}.jpg`。7 个一级全部保留只改名，16 个二级保留只改名与归属，弃用 1 个（`104 休闲服饰`），新增 5 个（`303/402/403/602/603`）。合计 **7 一级 + 21 二级 = 28 行**。`level` 与 `parent_id` 必须填对（筛选分组与品类券依赖），`code` 是冗余列。

### 一级（7）

| id | name | 首页对应 |
|---|---|---|
| 1 | 外套与大衣 | Hero 季节主题；本季外套精选墙 |
| 2 | 针织与毛衣 | 面料手记楼层；秋冬系列 |
| 3 | 衬衫与上衣 | 基础款常销墙 |
| 4 | 连衣裙 | 系列 lookbook |
| 5 | 裤装与半裙 | 搭配 / 整套购买 |
| 6 | 套装与连体 | 编辑精选 |
| 7 | 配饰 | 品类券（现 id 7 已被券引用，改名合理） |

### 二级（21）

| id | name | 父 | id | name | 父 |
|---|---|---|---|---|---|
| 101 | 毛呢大衣 | 1 | 102 | 羽绒与棉服 | 1 |
| 103 | 西装外套与夹克 | 1 | 201 | 羊毛针织衫 | 2 |
| 202 | 针织开衫 | 2 | 203 | 高领与打底 | 2 |
| 301 | 衬衫 | 3 | 302 | T恤与背心 | 3 |
| **303** | **卫衣与帽衫** | 3 | 401 | 针织连衣裙 | 4 |
| **402** | **衬衫式连衣裙** | 4 | **403** | **吊带与礼服裙** | 4 |
| 501 | 直筒与阔腿裤 | 5 | 502 | 牛仔裤 | 5 |
| 503 | 半裙 | 5 | 601 | 西装套装 | 6 |
| **602** | **针织套装** | 6 | **603** | **连体裤** | 6 |
| 701 | 围巾与披肩 | 7 | 702 | 帽子 | 7 |
| 703 | 包袋与腰带 | 7 | | | |

> 加粗为新增。分类图沿用现有 `c{id}.jpg` 路径（只换图片内容），补齐新增 5 个 + 原本 `image=''` 的若干张即可，`category.image` 值几乎不用改。

---

## 3. 商品主数据方案（拍板项之一）

### 硬规则
- 复用 `product.id 1–40`，只换内容不换 id。
- `specs` JSON 建议 ≤3 色 × ≤4 码，保持短小（`VARCHAR(255)`）。
- 虚构品牌（避免真实商标）收敛为 6 个：`ATELIER NORD`（外套/大衣/西装）、`MAISON LIN`（针织/天然材质）、`FORME STUDIO`（廓形/套装）、`LIGNE`（衬衫/上衣）、`SERIE`（连衣裙/半裙）、`OBJET`（配饰）。
- 命名规范 `[材质/工艺]+[版型/廓形]+[品类] · [颜色]`；**穿帮词黑名单**：手机/数码/耳机/音箱/充电/零食/香蕉/苹果/车厘子/果蔬/面膜/口红/护肤/沙发/餐具/蜡烛/健身/手表/蓝牙/5G。
- **`product.stock` 必须 = `Σ product_sku.stock`**：PDP 用 `product.stock===0` 禁用按钮，用 `matchedSku.stock` 显示库存，两者不一致会出 bug。

### 规格组模板（`product.specs`）
```json
A 外套/大衣/西装/连衣裙: [{"name":"颜色","values":["燕麦色","炭灰","驼色"]},{"name":"尺码","values":["S","M","L"]}]
B 针织/衬衫/上衣/裤装/套装: [{"name":"颜色","values":["米白","雾蓝"]},{"name":"尺码","values":["S","M","L","XL"]}]
C 配饰（单维颜色）: [{"name":"颜色","values":["米白","炭灰"]}]
D 牛仔裤（裤码）: [{"name":"颜色","values":["靛蓝","浅蓝"]},{"name":"尺码","values":["25","26","27","28"]}]
```

### 前 12 个商品完整示例

| id | name | cat | brand | price/原价 | 模板 | stock | sales | image | new/hot |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 羊毛混纺廓形大衣 · 燕麦色 | 101 | ATELIER NORD | 1290/1590 | A | 96 | 320 | `p01-oat-main.jpg` | 1/1 |
| 2 | 双面呢中长款大衣 · 炭灰 | 101 | ATELIER NORD | 1190/1490 | A | 84 | 268 | `p02-chr-main.jpg` | 1/1 |
| 3 | 羊绒混纺系带大衣 · 驼色 | 101 | ATELIER NORD | 1590/1890 | A | 60 | 190 | `p03-cam-main.jpg` | 0/1 |
| 4 | 再生羊毛短款大衣 · 米白 | 101 | MAISON LIN | 890/1090 | B | 72 | 156 | `p04-ivr-main.jpg` | 1/0 |
| 5 | 90 白鸭绒轻量羽绒服 · 雾蓝 | 102 | ATELIER NORD | 1190/1390 | B | 110 | 302 | `p05-mbl-main.jpg` | 1/1 |
| 6 | 绗缝短款棉服 · 深棕 | 102 | FORME STUDIO | 690/890 | B | 90 | 148 | `p06-esp-main.jpg` | 0/1 |
| 7 | 单排扣羊毛西装外套 · 石墨灰 | 103 | FORME STUDIO | 990/1190 | B | 66 | 214 | `p07-grp-main.jpg` | 1/0 |
| 8 | 棉质工装夹克 · 橄榄绿 | 103 | FORME STUDIO | 590/790 | B | 88 | 132 | `p08-olv-main.jpg` | 1/0 |
| 9 | 美利奴细针圆领针织衫 · 奶油白 | 201 | MAISON LIN | 390/490 | B | 140 | 386 | `p09-crm-main.jpg` | 1/1 |
| 10 | 羊绒混纺落肩针织衫 · 酒红 | 201 | MAISON LIN | 590/690 | B | 96 | 244 | `p10-brg-main.jpg` | 0/1 |
| 11 | 羊毛罗纹开衫 · 沙色 | 202 | MAISON LIN | 490/590 | B | 104 | 178 | `p11-snd-main.jpg` | 1/0 |
| 12 | 粗棒针短款开衫 · 米白 | 202 | MAISON LIN | 459/559 | C | 86 | 162 | `p12-ivr-main.jpg` | 1/0 |

### 剩余 28 个分配（每二级至少 1 个，避免分类页空块）

| 一级 | 二级 → 商品 id | 数 |
|---|---|---|
| 1 外套与大衣 | 101→1-4、102→5-6、103→7-8 | 8 |
| 2 针织与毛衣 | 201→9-10、202→11-12、203→13-14 | 6 |
| 3 衬衫与上衣 | 301→15-16、302→17-18、303→19-20 | 6 |
| 4 连衣裙 | 401→21-22、402→23-24、403→25-26 | 6 |
| 5 裤装与半裙 | 501→27-28、502→29-30、503→31-32 | 6 |
| 6 套装与连体 | 601→33-34、602→35、603→36 | 4 |
| 7 配饰 | 701→37、702→38、703→39-40 | 4 |

命名延续：「羊绒高领打底衫 · 米白」「亚麻混纺立领衬衫 · 雾蓝」「精梳棉宽松 T 恤 · 燕麦色」「重磅棉连帽卫衣 · 炭灰」…「羊毛混纺西装套装 · 石墨灰」「真丝方巾 · 沙色」「羊毛贝雷帽 · 米白」「植鞣革托特包 · 深棕」。

### 颜色×尺码 SKU 矩阵（不改表）

`product_sku.specs` 填**规格快照** `[{"name":"颜色","value":"燕麦色"},{"name":"尺码","value":"M"}]`（是 `value` 不是 `values`），与 `skuSpecText` / PDP 的 `skuSpecMap` 对齐。`sku_code` 规则 `{品牌缩写}-{商品id两位}-{颜色码}-{尺码}`，如 `AN-01-OAT-M`。

**颜色词表为封闭 13 值**（`product.specs.values` 与 `product_sku.specs.value` 都只能用这 13 个字符串），对应色码与 HEX 字典：`OAT` 燕麦色 / `CHR` 炭灰 / `CAM` 驼色 / `IVR` 米白 / `MBL` 雾蓝 / `ESP` 深棕 / `GRP` 石墨灰 / `OLV` 橄榄绿 / `CRM` 奶油白 / `BRG` 酒红 / `SND` 沙色 / `IND` 靛蓝 / `LBL` 浅蓝。

> **硬约束（实现规范必须保留）**：`product.specs.values[i]` 与 `product_sku.specs` 里同名 `value` 必须**逐字完全一致**。`ProductDetail.vue:52` 的 `matchedSku` 用 `m[g.name] === selectedSpecs[g.name]` 严格相等，一个「色」字、一个空格或全半角差异即匹配失败。§5.4 校验脚本已含此项。
>
> **明确否决「在 `specs.values` 里塞 `hex` 字段」**：`sku.js:5-20` 的 `parseSpecGroups` 只校验 `values` 是数组、不校验元素类型（会静默放过），而 `ProductDetail.vue:487-492` 的 `{{ v }}` / `:key="v"` / `=== v` / `isValueDisabled(g.name,v)` 全把 `v` 当字符串 → 改格式会击穿渲染、置灰与 SKU 匹配，`matchedSku` 恒 null。颜色 swatch 一律走**前端 `COLOR_HEX` 静态常量**（按颜色词查表），不新增字段、不用 SKU `image` 裁色块（`-main` 是模特上身图非色卡，且 Tier B 回退默认色会显示错色）。

**示例一：商品 1 = 3 色×3 码 = 9 行**（演示价格差异化：驼色升级羊绒混纺 +¥100）
`AN-01-OAT-S/M/L` 各 1290 / stock 12/18/10；`AN-01-CHR-S/M/L` 各 1290 / 8/15/9；`AN-01-CAM-S/M/L` 各 **1390** / 6/10/8。Σ=**96** → `product.stock=96`。默认色 image `p01-oat-main.jpg`。

**示例二：商品 15 = 2 色×4 码 = 8 行**（统一价 + 缺货置灰）
`LG-15-IVR-S/M/L/XL` 359 / 20/25/18/12；`LG-15-MBL-S/M/L/XL` 359 / 14/16/**0**/8。Σ=**123**。`stock=0` 行被 `isValueDisabled()` 自动置灰——现有代码已实现，填数据即得。

**建议 40 个商品全部填 SKU**：PDP 的 `hasSku = specGroups.length && skus.length`，缺一就退回纯文本「规格：M/L/XL」，服饰体验直接缺失。配饰用模板 C 即可。

### 图文一致性约束

**命名**：`p{id2}-{color}-{role}.jpg`，`role ∈ main/flat/detail/back/look`。例 `p01-oat-main.jpg`、`p01-chr-main.jpg`、`p01-oat-flat.jpg`、`p15-ivr-detail.jpg`。
- `product.image` = 默认色 `-main`，**颜色必须与商品名一致**（「· 燕麦色」→ `oat`）。
- `product_sku.image` = 该行颜色对应 `-main`；留空也可，PDP `matchedSku.image || product.image` 会回退。
- `product_image` sort：0 上身 → 1 平铺 → 2 细节 → 3 背面 → 4 lookbook。
- 校验脚本：① 商品名颜色词 ↔ 默认色码比对；② 所有 image 路径真实存在；③ `product_sku.image` 非空时色码与 `specs` 颜色值一致。

**图片工作量分级**：Tier A（主推 id 1–12）出全套 + 每色 main；Tier B（id 13–40）只出 `-main` + 1 张 `-detail`，次要色共用主图或回退。200 张全套不现实，宁缺毋滥。

### `rich_detail` 四段式（不动表，**纯语义标签、不写内联 `style`**）

1. **面料与成分** `<table>`：面料 羊毛70%/聚酯30%（意大利 Biella 纺纱）、里衬 铜氨丝100%、克重 420 g/m² 适合 5–15℃。
2. **尺码表** `<table>`：S/M/L 的胸围 108/112/116、衣长 102/104/106、肩宽 46/47.5/49。
3. **模特与试穿**：「模特身高 178 cm，穿着 M 码；落肩廓形，可按常规选」+ 细节图/lookbook 图。
4. **洗护与来源**（Everlane 式安静叙述）：「建议专业干洗…这批羊毛来自可追溯牧场，由合作 12 年的家族工坊裁剪缝制——我们相信一件外套应该被穿很多年。」

用 `<h3>/<table>/<p>/<img>` 加可选 `border` / `cellpadding` 属性即可，排版交给 `.rich-detail :deep(...)` 作用域 CSS。`ProductDetail.vue:549-550` 已有 `:deep(img){max-width:100%}` 与 `:deep(table){width:100%;font-size:13px}`，数据不写内联 style 就直接生效。

> **口径：不改 `sanitizeHtml`，改数据源头。** 硬清 `style` 属性会与 `init-db.js:228-231` 现有 4 条富文本种子冲突（重跑种子即复活），且 `sanitize.js` 是全站共用工具函数，超出「只换数据」范围。这样既不用改前端工具函数，也不用 `!important` 兜底。

`description` 保留一句 30 字内摘要；`video_url` 可指向 lookbook 短片。

### 命名规范补充

`product.name` **纯中文、不混排英文、不带型号/货号/促销词**，固定 `[材质+版型+品类] · [颜色]`，分隔符 ` · `；实测 8–13 中文字，卡片建议 `line-clamp:2`、颜色段降级为次要小字。6 个品牌名（`ATELIER NORD` 等）**只在 PDP「参数」tab 与筛选 chip 出现，不进商品名**。

### 图片规格分层

- **资源层（本方案可定）**：4:5 竖幅、建议 1600×2000、统一背景与光线、每色主图同机位 → 详见 `IMAGE-PROMPTS.md`。
- **样式层（需用户授权，归视觉重构）**：CSS `aspect-ratio` 由 1 改 4/5。不混进「只换数据」。
- 生成侧仍按 1024×1536（2:3）出图，前端 `object-fit:cover` 裁成 4:5，无需重生成。

---

## 4. 其他内容数据替换范围

**只换内容不动结构**：`banner`（季节主题叙事文案、link 保持真实站内路由）、`article`（穿搭指南/面料科普/系列手记，`related_product_ids` 必须落在 1–40）、`topic`（系列 lookbook，`rule` 去掉「全场满199减30」叫卖）、`seckill`（只换参与商品为新服饰 id 并对齐价格，**时间窗/限购/stock/sold/status 一律不动**，否则倒计时逻辑回归）、`coupon`（克制文案，`category_id` 重映射指向一级 1–7）、`review`、`message_group`（穿搭顾问/面料洗护咨询）、`chat_record`（清「生鲜满39减5」）、`quick_reply`、`notification`、`product_qa`（「165cm 穿 M 会太长吗？」）、`product_image`（按 sort 重建）。

**运行时业务数据语义不改**：`admin_user`（`admin/123456` 必须保留，评分必查）、`user`、`cart_item`（按 product_id 实时读，id 复用后自动显示新服饰名）、`orders`、`order_item`、`invoice`、`after_sale`、`user_coupon`、`check_in`、`lottery_log`、`wallet`、`wallet_log`、`points_log`、`address`、`visit_log`。

### ⚠️ 需拍板的边界：历史订单快照

`init-db.js:160-164` 写死了「进口香蕉」「智利车厘子」「简约一字夹发夹」，会让「我的订单/订单详情/售后」三页暴露穿帮数据。两个选项：

- **选项 A（推荐，最小改动）**：只改 `order_item.product_name` 与 `image` 两列展示文案；`price`、`quantity`、所有状态时间、后台成交额图表**全部保持原值**。理由：下单时价格快照与现价不同是正常电商语义。代价：历史订单会出现「羊毛大衣 ¥5.9」这类低单价快照（可解释为历史演示数据）。
- **选项 B（全一致）**：连 `order_item.price` 与 `orders.total_amount`、`after_sale.refund_amount`、`invoice.amount` 一起重算。视觉最一致，但改动真实业务数据、后台统计数值变化、回归面显著变大。

另顺手改 `after_sale.reason`「收到时已有压伤」→「尺码偏大，申请换货」（status/金额不动）。

---

## 5. 备份与回滚

### 先停服（关键）
运行时是 sql.js 内存库：启动读 `micro-mall.db` 进内存，之后每 5 秒 `export()` 整文件覆盖落盘，且退出前再写一次。**替换前必须停 server，替换后重启**，否则内存副本会覆盖回旧内容。

### 备份
```
server/data/backup/micro-mall.db.<ts>.pre-fashion.bak
server/data/backup/micro-mall.db.<ts>.pre-fashion.bak.sha256
server/data/backup/manifest.<ts>.json          ← 各表行数 + 哈希 + 穿帮词扫描基线
server/data/backup/init-db.js.pre-fashion.bak
server/data/backup/schema-sqlite.sql.pre-fashion.bak
```
校验：`sha256sum` 一致、size>0、用 sql.js 打开跑 `PRAGMA integrity_check` 返回 `ok`、记录 17 张表行数。同时 `git commit` 或快照 `public/images/products/`、`banners/`、`categories/`。

### 替换脚本（实施阶段创建）
```
server/scripts/replace-fashion-data.mjs
server/scripts/verify-fashion-data.mjs
server/scripts/data/fashion-seed.json     ← 单一数据源
```
**单一数据源是必须的**：否则有人重跑 `init-db.js` 或 `export-seed.mjs`（该脚本从 MySQL 导出整库覆盖 `.db`），食品数据会全部复活。

**原子性做法**：停服 → 备份 → 复制 `micro-mall.db` 为 `.staging` → 用 `better-sqlite3` 打开（`journal_mode=DELETE` 避免 WAL 边车文件），在 `db.transaction(() => {...})()` 内一次性完成所有内容表写入 → staging 上跑校验（完整性/行数/穿帮词/图片路径存在/`Σsku.stock=product.stock`/`category_id ∈ category.id`）→ 通过后 `fs.renameSync(staging, target)`（同分区原子）→ 重启 server。脚本内**禁止 `DROP TABLE` / `ALTER TABLE`**，只做内容行 DELETE/UPDATE/INSERT。

**回滚**：停服 → `cp` 备份回 `micro-mall.db` → 删 `-wal/-shm` → sha256 + integrity_check + 按 manifest 核对行数 → 恢复图片目录 → 重启验证。备份保留到验收结束，每次替换用新时间戳。

---

## 6. 零回归核对结论

**不变项**：路由零删除（C 36 + B 17）、API 零变更、表结构零变更、Vant4/Element Plus 保留、7 套主题与 MusicToggle、≥768px 响应式商品墙、评分五大后台页齐全、业务表语义/状态机/金额/关联全部保持。

**需回归验证 14 项**：① 分类筛选（7+21 无空块）② 品类券递归 ③ 搜索（服饰词命中、品牌 chip 恰好 6 个、价格带文案）④ 首页楼层有数据 ⑤ 秒杀时间窗/限购/进度逻辑 ⑥ PDP SKU 联动与 `stock` 一致 ⑦ 图文详情与图片路径 ⑧ 订单快照无穿帮词 ⑨ 消息/客服文案 ⑩ 内容页关联 id ⑪ 后台管理页显示服饰数据、月度图表仍按 `orders.created_at` 出 12 个月 ⑫ 前后台各 10 条测试用例重跑 ⑬ 种子一致性（重跑 init-db 不带回食品）⑭ 主题/音乐/响应式/动效。

**风险集中三处**：订单快照文案（需拍板 A/B）、停服要求、价格带硬编码——均已有可执行处置。
