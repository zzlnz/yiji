# 服饰站图片提示词（可直接交给其他 AI 批量生成）

> **本版已与 `FASHION-DATA-PLAN.md` 严格对齐**：商品 id 1–40、商品名、颜色码、文件名逐条一致，生成回来即可直接入库，不会出现图文不符。
> 所有图片本地托管于 `micro-mall/public/images/fashion/`，数据库字段填 `/images/fashion/...`。
> 已生成 3 张**视觉基准参考图**在 `fashion/reference/`，建议连同提示词一起交给生成方做图生图参考。

---

## 0. 三条铁律

1. **每条提示词必须以 `STYLE_ANCHOR` 开头**（§2），这是全站色调/光线/质感统一的唯一保证，不删减不改写。
2. **同一商品多图必须同款同色**：主图用文生图；细节图、颜色变体、其他角度一律**以主图为参考图做图生图**（§6）。禁止为同一商品重新文生图第二张主图。
3. **图文必须相符**：§4 映射表是唯一依据。文件名里的颜色码必须与商品名里的颜色词一致（如「· 燕麦色」→ `oat`），生成后逐张核对款式/廓形/颜色/长度，不一致就重生成，宁缺毋滥。

---

## 1. 视觉基准参考图（已生成）

| 文件 | 内容 | 用途 |
|---|---|---|
| `reference/01-banner-oat-coat.jpg` | 暖白建筑空间、燕麦色系带大衣、左侧大留白 | Banner 构图与全站色调基准 |
| `reference/02-product-oat-coat.jpg` | 燕麦色廓形大衣、暖白无缝背景、左侧柔光 | 商品主图基准（对应 p01） |
| `reference/03-product-charcoal-knit.jpg` | 炭灰高领针织 + 深灰阔腿裤 | 商品主图基准（针织类） |

要求生成方所有输出与这三张保持同一套光线方向、色调、胶片颗粒与模特气质。

---

## 2. 全局风格锚 `STYLE_ANCHOR`（每条必带，原样复制）

```
Editorial fashion photography, quiet luxury minimal aesthetic, warm off-white seamless studio backdrop, soft diffused natural window light from the left with gentle long shadows, muted earthy neutral palette (oatmeal, ivory, camel, taupe, charcoal, sage), medium format film look with subtle fine grain, crisp visible fabric texture, young East Asian female model with natural calm expression and loosely tied-back hair, minimal styling, generous negative space, high resolution fashion lookbook catalog style
```

**负面约束**（支持 negative prompt 时粘贴）：
```
text, logo, watermark, caption, distorted hands, extra fingers, deformed face, asymmetrical eyes, oversaturated colors, harsh direct flash, busy background, props, plastic skin, cartoon, illustration, low resolution, jpeg artifacts
```

**中文说明**：编辑感时装摄影 / 安静极简 / 暖白无缝背景 / 左侧柔和自然窗光带长影 / 大地中性色（燕麦、米白、驼、灰褐、炭灰、鼠尾草绿）/ 中画幅胶片微颗粒 / 面料纹理清晰 / 年轻东亚女模、淡然表情、头发松束 / 大量留白 / 高分辨率 lookbook 画册质感。

---

## 3. 尺寸、格式、命名与路径规范

| 类型 | 尺寸 | 比例 | 目标目录 | 命名 |
|---|---|---|---|---|
| 季节 Banner | 1536×1024 | 3:2 横 | `fashion/banners/` | `b1.jpg` `b2.jpg` `b3.jpg` |
| 商品主图 | 1024×1536 | 2:3 竖 | `fashion/products/` | `p{id2}-{color}-main.jpg` |
| 颜色变体主图 | 1024×1536 | 2:3 竖 | `fashion/products/` | `p{id2}-{color}-main.jpg` |
| 细节/平铺/背面/look | 1024×1024 | 1:1 方 | `fashion/details/` | `p{id2}-{color}-{role}.jpg` |
| 专题 Lookbook | 1536×1024 或 1024×1536 | 横/竖 | `fashion/editorial/` | `look-*.jpg` |
| 分类图 | 1024×1024 | 1:1 方 | `fashion/categories/` | `c{id}.jpg` |

- 统一 **JPG**、quality ≥ 85、sRGB、单张 ≤ 400KB；**画面内无任何文字/logo/水印**（文字由前端叠加，便于 7 套主题与三版风格复用）。
- `role` ∈ `main / flat / detail / back / look`。`{id2}` = 两位补零商品 id（01–40）。
- **颜色码表（封闭 13 值，与数据方案一致）**：`oat` 燕麦色 / `chr` 炭灰 / `cam` 驼色 / `ivr` 米白 / `mbl` 雾蓝 / `esp` 深棕 / `grp` 石墨灰 / `olv` 橄榄绿 / `crm` 奶油白 / `brg` 酒红 / `snd` 沙色 / `ind` 靛蓝 / `lbl` 浅蓝。
  > `lbl` 浅蓝仅用于牛仔裤规格模板 D 的变体；§4 的 40 个商品主图均未用到，**不影响你正在生成的 40 张主图**。
- **尺寸口径（已定，不再变更）**：主图继续按 **1024×1536（2:3 竖版）** 生成。服饰站卡片最终以 4:5 展示，但 2:3 原图用 `object-fit: cover` 居中裁切即可，无需重新生成、也不会变形——这正是要求「全身/四分之三身 + 四周留白」的原因。`aspect-ratio` 由 1 改 4/5 属于**样式层**，归视觉重构阶段，与图片生成无关。
- 商品主图构图：**全身或四分之三身、站立、正面微侧、人物居中偏右、四周留白**，便于 4:5 卡片裁切与详情页大图。配饰类（37–40）改半身/特写，让配饰成为主体。
- 数据库字段统一填 `/images/fashion/{子目录}/{文件名}`；分类图填 `/images/fashion/categories/c{id}.jpg`。

---

## 4. 商品 ↔ 图片映射表（40 个，图文相符的唯一依据）

> 商品名、分类 id、颜色均来自 `FASHION-DATA-PLAN.md`。「英文款式」为提示词中 `<GARMENT>` 的替换值。

### Tier A（id 1–12，主推：出全套 + 每色主图）

| id | 商品名 | cat | 色码 | 主图文件名 | `<GARMENT>` 英文款式 |
|---|---|---|---|---|---|
| 01 | 羊毛混纺廓形大衣 · 燕麦色 | 101 | `oat` | `p01-oat-main.jpg` | `an oatmeal wool-blend oversized wrap coat with a detachable belt` |
| 02 | 双面呢中长款大衣 · 炭灰 | 101 | `chr` | `p02-chr-main.jpg` | `a charcoal double-face wool mid-length coat with hand-finished edges, no lining` |
| 03 | 羊绒混纺系带大衣 · 驼色 | 101 | `cam` | `p03-cam-main.jpg` | `a camel cashmere-blend belted coat with wide notch lapels` |
| 04 | 再生羊毛短款大衣 · 米白 | 101 | `ivr` | `p04-ivr-main.jpg` | `an ivory recycled-wool short boxy coat` |
| 05 | 90 白鸭绒轻量羽绒服 · 雾蓝 | 102 | `mbl` | `p05-mbl-main.jpg` | `a haze blue lightweight 90/10 white duck down puffer jacket, packable` |
| 06 | 绗缝短款棉服 · 深棕 | 102 | `esp` | `p06-esp-main.jpg` | `a deep espresso brown diamond-quilted cropped padded jacket` |
| 07 | 单排扣羊毛西装外套 · 石墨灰 | 103 | `grp` | `p07-grp-main.jpg` | `a graphite grey single-breasted wool blazer, half-lined, gently shaped waist` |
| 08 | 棉质工装夹克 · 橄榄绿 | 103 | `olv` | `p08-olv-main.jpg` | `an olive green cotton twill utility jacket with four patch pockets` |
| 09 | 美利奴细针圆领针织衫 · 奶油白 | 201 | `crm` | `p09-crm-main.jpg` | `a cream white fine-gauge merino crew-neck sweater` |
| 10 | 羊绒混纺落肩针织衫 · 酒红 | 201 | `brg` | `p10-brg-main.jpg` | `a burgundy cashmere-blend dropped-shoulder sweater with wide sleeves` |
| 11 | 羊毛罗纹开衫 · 沙色 | 202 | `snd` | `p11-snd-main.jpg` | `a sand beige 2x2 ribbed wool cardigan with horn buttons` |
| 12 | 粗棒针短款开衫 · 米白 | 202 | `ivr` | `p12-ivr-main.jpg` | `an ivory chunky hand-knit cropped boxy cardigan` |

### Tier B（id 13–40：只出主图 + 1 张细节）

| id | 商品名 | cat | 色码 | 主图文件名 | `<GARMENT>` 英文款式 |
|---|---|---|---|---|---|
| 13 | 羊绒高领打底衫 · 米白 | 203 | `ivr` | `p13-ivr-main.jpg` | `an ivory cashmere turtleneck base-layer top` |
| 14 | 美利奴半高领打底衫 · 炭灰 | 203 | `chr` | `p14-chr-main.jpg` | `a charcoal merino mock-neck base-layer top` |
| 15 | 亚麻混纺立领衬衫 · 米白 | 301 | `ivr` | `p15-ivr-main.jpg` | `an ivory linen-blend stand-collar shirt` |
| 16 | 棉质条纹宽松衬衫 · 雾蓝 | 301 | `mbl` | `p16-mbl-main.jpg` | `a haze blue striped relaxed cotton poplin shirt` |
| 17 | 精梳棉宽松 T 恤 · 燕麦色 | 302 | `oat` | `p17-oat-main.jpg` | `an oatmeal combed-cotton relaxed crew-neck T-shirt` |
| 18 | 丝光棉罗纹背心 · 奶油白 | 302 | `crm` | `p18-crm-main.jpg` | `a cream white mercerized-cotton ribbed tank top` |
| 19 | 重磅棉连帽卫衣 · 炭灰 | 303 | `chr` | `p19-chr-main.jpg` | `a charcoal heavyweight cotton hooded sweatshirt` |
| 20 | 磨毛圆领帽衫 · 沙色 | 303 | `snd` | `p20-snd-main.jpg` | `a sand beige brushed-fleece crew-neck hoodie` |
| 21 | 美利奴针织长连衣裙 · 炭灰 | 401 | `chr` | `p21-chr-main.jpg` | `a charcoal merino fine-knit long midi dress` |
| 22 | 羊毛罗纹针织连衣裙 · 驼色 | 401 | `cam` | `p22-cam-main.jpg` | `a camel ribbed wool knit midi dress` |
| 23 | 棉质衬衫式连衣裙 · 米白 | 402 | `ivr` | `p23-ivr-main.jpg` | `an ivory cotton shirt dress with a button front and self-tie belt` |
| 24 | 亚麻混纺长款衬衫裙 · 沙色 | 402 | `snd` | `p24-snd-main.jpg` | `a sand beige linen-blend long shirt dress` |
| 25 | 醋酸缎面吊带连衣裙 · 深棕 | 403 | `esp` | `p25-esp-main.jpg` | `a deep espresso brown acetate satin slip dress with thin straps` |
| 26 | 丝绒礼服长裙 · 酒红 | 403 | `brg` | `p26-brg-main.jpg` | `a burgundy velvet evening gown, floor length` |
| 27 | 羊毛混纺阔腿长裤 · 石墨灰 | 501 | `grp` | `p27-grp-main.jpg` | `graphite grey wool-blend wide-leg tailored trousers` |
| 28 | 垂感直筒西装裤 · 炭灰 | 501 | `chr` | `p28-chr-main.jpg` | `charcoal fluid straight-leg tailored trousers` |
| 29 | 高腰直筒牛仔裤 · 靛蓝 | 502 | `ind` | `p29-ind-main.jpg` | `indigo high-rise straight-leg denim jeans` |
| 30 | 水洗宽松牛仔裤 · 靛蓝 | 502 | `ind` | `p30-ind-main.jpg` | `indigo stone-washed relaxed wide-leg denim jeans` |
| 31 | 羊毛混纺 A 字半裙 · 炭灰 | 503 | `chr` | `p31-chr-main.jpg` | `a charcoal wool-blend A-line midi skirt` |
| 32 | 醋酸缎面中长半裙 · 沙色 | 503 | `snd` | `p32-snd-main.jpg` | `a sand beige acetate satin bias-cut midi skirt` |
| 33 | 羊毛混纺西装套装 · 石墨灰 | 601 | `grp` | `p33-grp-main.jpg` | `a graphite grey wool-blend tailored suit set, blazer and wide-leg trousers` |
| 34 | 亚麻混纺短裤套装 · 米白 | 601 | `ivr` | `p34-ivr-main.jpg` | `an ivory linen-blend matching set, relaxed blazer and tailored shorts` |
| 35 | 羊绒针织套装 · 奶油白 | 602 | `crm` | `p35-crm-main.jpg` | `a cream white cashmere knit matching set, cardigan and knit trousers` |
| 36 | 棉质工装连体裤 · 橄榄绿 | 603 | `olv` | `p36-olv-main.jpg` | `an olive green cotton twill utility jumpsuit` |
| 37 | 真丝方巾 · 沙色 | 701 | `snd` | `p37-snd-main.jpg` | `a sand beige silk square scarf` （半身特写，围巾为视觉主体） |
| 38 | 羊毛贝雷帽 · 米白 | 702 | `ivr` | `p38-ivr-main.jpg` | `an ivory wool beret` （头肩特写，帽子为视觉主体） |
| 39 | 植鞣革托特包 · 深棕 | 703 | `esp` | `p39-esp-main.jpg` | `a deep espresso vegetable-tanned leather tote bag` （半身手持，包为视觉主体） |
| 40 | 牛皮细腰带 · 深棕 | 703 | `esp` | `p40-esp-main.jpg` | `a deep espresso brown slim leather belt with a brass buckle` （腰部特写，腰带为视觉主体） |

> 37–40 把通用模板中的 `full body three-quarter view, standing` 改为 `upper body portrait, waist up` 或 `close-up detail shot`，让配饰成为主体。

---

## 5. 逐张提示词（可直接复制）

### 5.1 商品主图通用模板（40 张，1024×1536 竖版）

把 `<GARMENT>` 换成 §4 表中对应英文款式，**不要额外添加颜色词以外的款式描述**：

```
Editorial fashion photography, quiet luxury minimal aesthetic, warm off-white seamless studio backdrop, soft diffused natural window light from the left with gentle long shadows, muted earthy neutral palette, medium format film look with subtle fine grain, crisp visible fabric texture, young East Asian female model with natural calm expression and loosely tied-back hair, minimal styling, generous negative space, high resolution fashion lookbook catalog style, vertical 2:3 portrait, a young East Asian woman modeling <GARMENT>, full body three-quarter view, standing straight, centered slightly to the right, front-facing with a slight turn, crisp visible fabric texture and tailoring details, hands relaxed and naturally positioned, no text, no logo, no watermark, no props
```

**示例（商品 01）**，其余 39 条只替换 `<GARMENT>`：
```
Editorial fashion photography, quiet luxury minimal aesthetic, warm off-white seamless studio backdrop, soft diffused natural window light from the left with gentle long shadows, muted earthy neutral palette, medium format film look with subtle fine grain, crisp visible fabric texture, young East Asian female model with natural calm expression and loosely tied-back hair, minimal styling, generous negative space, high resolution fashion lookbook catalog style, vertical 2:3 portrait, a young East Asian woman modeling an oatmeal wool-blend oversized wrap coat with a detachable belt, full body three-quarter view, standing straight, centered slightly to the right, front-facing with a slight turn, crisp visible fabric texture and tailoring details, hands relaxed and naturally positioned, no text, no logo, no watermark, no props
```

### 5.2 季节 Banner（3 张，1536×1024 横版，左侧留白 ≥40%）

**`b1.jpg` · 秋冬主视觉「羊毛的重量」**（构图对齐 `reference/01-banner-oat-coat.jpg`）
```
Editorial fashion photography, quiet luxury minimal aesthetic, warm off-white seamless studio backdrop, soft diffused natural window light from the left with gentle long shadows, muted earthy neutral palette, medium format film look with subtle fine grain, crisp visible fabric texture, young East Asian female model with natural calm expression and loosely tied-back hair, minimal styling, generous negative space, high resolution fashion lookbook catalog style, wide landscape 3:2 composition, a young East Asian woman wearing an oatmeal wool-blend oversized wrap coat standing in a minimal architectural interior with warm off-white plaster walls and soft greige floor, positioned on the RIGHT TWO THIRDS of the frame, large empty negative space on the LEFT for a headline, full body, calm frontal gaze, no text, no logo, no watermark, no props
```

**`b2.jpg` · 针织特辑「织物的温度」**
```
Editorial fashion photography, quiet luxury minimal aesthetic, warm off-white seamless studio backdrop, soft diffused natural window light from the left with gentle long shadows, muted earthy neutral palette, medium format film look with subtle fine grain, crisp visible fabric texture, young East Asian female model with natural calm expression and loosely tied-back hair, minimal styling, generous negative space, high resolution fashion lookbook catalog style, wide landscape 3:2 composition, a young East Asian woman wearing a cream fine-gauge merino crew-neck sweater seated on a simple low wooden stool in a warm off-white minimal room, positioned on the RIGHT HALF, large empty negative space on the LEFT for a headline, visible fine knit texture and soft wool drape, calm expression, no text, no logo, no watermark, no props
```

**`b3.jpg` · 通勤系列「城市与身体」**
```
Editorial fashion photography, quiet luxury minimal aesthetic, warm off-white seamless studio backdrop, soft diffused natural window light from the left with gentle long shadows, muted earthy neutral palette, medium format film look with subtle fine grain, crisp visible fabric texture, young East Asian female model with natural calm expression and loosely tied-back hair, minimal styling, generous negative space, high resolution fashion lookbook catalog style, wide landscape 3:2 composition, a young East Asian woman wearing a camel cashmere-blend belted coat walking past a warm off-white concrete wall with a tall narrow window, positioned on the RIGHT HALF, large empty negative space on the LEFT for a headline, mid-motion natural stride, long soft shadow, no text, no logo, no watermark, no props
```

### 5.3 细节图（Tier A 12 个主推各 4 张，1024×1024 方图，图生图派生）

统一提示词模板（以对应主图为参考图）：

```
Same garment, same color, same model, same lighting and same warm off-white backdrop as the reference image. Tight close-up detail shot of <DETAIL>, extreme crisp fabric texture visible, shallow depth of field, soft diffused window light from the left, muted earthy neutral palette, medium format film look with subtle fine grain, quiet luxury editorial aesthetic, 1:1 square composition, no text, no logo, no watermark, no props
```

`<DETAIL>` 建议按 role 轮换（每个商品 4 张：flat / detail / back / look）：

| role | `<DETAIL>` |
|---|---|
| `flat` | `the full garment laid flat on a warm off-white surface, overhead view, complete silhouette visible` |
| `detail` | `the fabric weave, seam stitching and front buttons, macro texture` |
| `back` | `the back view of the same garment, same model, rear collar and back seam` |
| `look` | `the same garment styled in a minimal warm interior, editorial lookbook mood` |

输出示例：`p01-oat-flat.jpg`、`p01-oat-detail.jpg`、`p01-oat-back.jpg`、`p01-oat-look.jpg`（Tier B 只需 1 张 `p{id2}-{color}-detail.jpg`）。

### 5.4 颜色变体（图生图，支撑颜色×尺码 SKU）

```
Same garment style, same silhouette, same model, same pose, same lighting, same warm off-white seamless backdrop and same film grain as the reference image. ONLY change the garment color to <NEW_COLOR>. Full body three-quarter view, standing, crisp fabric texture, quiet luxury editorial lookbook style, vertical 2:3 portrait, no text, no logo, no watermark, no props
```

按数据方案 §3.5 的规格组，主推商品需要这些变体（文件名即用新色码）：

| 参考主图 | 输出 | `<NEW_COLOR>` |
|---|---|---|
| `p01-oat-main.jpg` | `p01-chr-main.jpg` | `charcoal grey` |
| `p01-oat-main.jpg` | `p01-cam-main.jpg` | `warm camel brown` |
| `p02-chr-main.jpg` | `p02-oat-main.jpg` | `oatmeal beige` |
| `p03-cam-main.jpg` | `p03-chr-main.jpg` | `charcoal grey` |
| `p05-mbl-main.jpg` | `p05-ivr-main.jpg` | `soft ivory white` |
| `p09-crm-main.jpg` | `p09-snd-main.jpg` | `sand beige` |
| `p15-ivr-main.jpg` | `p15-mbl-main.jpg` | `muted haze blue` |
| `p27-grp-main.jpg` | `p27-chr-main.jpg` | `charcoal grey` |

> 次要颜色变体也可以**留空 `product_sku.image`**，前端 `matchedSku.image || product.image` 会回退到默认主图——不必强行生成，宁缺毋滥。

### 5.5 专题 Lookbook（3 张）

**`look-winter-layering.jpg`（1536×1024 横版）**
```
Editorial fashion photography, quiet luxury minimal aesthetic, warm off-white seamless studio backdrop, soft diffused natural window light from the left with gentle long shadows, muted earthy neutral palette, medium format film look with subtle fine grain, crisp visible fabric texture, young East Asian female model with natural calm expression and loosely tied-back hair, minimal styling, generous negative space, high resolution fashion lookbook catalog style, wide landscape 3:2 composition, a young East Asian woman in layered autumn winter outfit, oatmeal wool coat over a cream knit sweater and charcoal wide-leg trousers, standing in a warm off-white minimal interior, full body, editorial lookbook storytelling mood, left side negative space, no text, no logo, no watermark, no props
```

**`look-commute-capsule.jpg`（1024×1536 竖版）**
```
Editorial fashion photography, quiet luxury minimal aesthetic, warm off-white seamless studio backdrop, soft diffused natural window light from the left with gentle long shadows, muted earthy neutral palette, medium format film look with subtle fine grain, crisp visible fabric texture, young East Asian female model with natural calm expression and loosely tied-back hair, minimal styling, generous negative space, high resolution fashion lookbook catalog style, vertical 2:3 portrait, a young East Asian woman wearing a graphite grey wool tailored blazer with matching wide-leg trousers and an ivory cotton shirt, standing full body, clean architectural line in background, calm confident gaze, no text, no logo, no watermark, no props
```

**`look-fabric-flatlay.jpg`（1024×1024 方）**
```
Editorial fashion photography, quiet luxury minimal aesthetic, warm off-white seamless studio backdrop, soft diffused natural window light from the left with gentle long shadows, muted earthy neutral palette, medium format film look with subtle fine grain, crisp visible fabric texture, minimal styling, generous negative space, high resolution fashion lookbook catalog style, 1:1 square composition, overhead flat lay of neatly folded garments in oatmeal, ivory, camel and charcoal, a wool coat, a ribbed knit sweater, a cotton shirt and a cashmere scarf, subtle fabric weave detail, warm soft shadows, no text, no logo, no watermark, no props, no human figure
```

### 5.6 分类图（7 张一级即可，1024×1024 方）

```
Editorial fashion photography, quiet luxury minimal aesthetic, warm off-white seamless studio backdrop, soft diffused natural window light from the left with gentle long shadows, muted earthy neutral palette, medium format film look with subtle fine grain, crisp visible fabric texture, minimal styling, generous negative space, high resolution fashion lookbook catalog style, 1:1 square composition, a close-up still life of <CATEGORY_ITEM> neatly arranged on a warm off-white surface, soft shadow, no text, no logo, no watermark, no human figure
```

| 文件 | `<CATEGORY_ITEM>` |
|---|---|
| `c1.jpg` 外套与大衣 | `a folded oatmeal wool coat` |
| `c2.jpg` 针织与毛衣 | `a stack of folded cashmere knitwear in cream and charcoal` |
| `c3.jpg` 衬衫与上衣 | `a neatly hung ivory cotton shirt` |
| `c4.jpg` 连衣裙 | `a folded ivory linen midi dress` |
| `c5.jpg` 裤装与半裙 | `folded charcoal tailored trousers and a wool midi skirt` |
| `c6.jpg` 套装与连体 | `a folded graphite wool suit set` |
| `c7.jpg` 配饰 | `a camel cashmere scarf with an ivory wool beret and a leather belt` |

> 二级分类图（21 张 `c101.jpg`…`c703.jpg`）建议**直接复用对应一级图或商品主图裁切**，不必单独生成，避免 28 张风格漂移。

---

## 6. 「同款同色」一致性工作流（重要）

纯文生图**无法保证**同一商品多张图一致。按此顺序：

1. **先出 40 张主图**：按 §5.1 文生图，逐张按 §7 验收，不合格重生成直到通过。
2. **再派生细节/变体/其他角度**：以对应主图为**参考图做图生图**，相似度/保真度调最高，提示词用 §5.3/§5.4，强调 `Same garment, same color, same model, same lighting`。
3. **固定种子**：工具支持 seed 时，同一商品所有派生图用与主图相同 seed。
4. **禁止**为同一商品重新文生图第二张主图；禁止在派生提示词里改动款式描述词。
5. **颜色变体只改颜色词**，款式描述一字不动。

若生成工具不支持图生图：同一商品只保留 1 张主图，细节图用主图局部裁切（前端 `object-position` 实现），**不要硬生成不一致的第二张图**。宁缺毋滥。

---

## 7. 验收标准（每张图都要过）

- [ ] **放大看清晰**：100% 查看时面料纹理、缝线、纽扣可辨，无糊、无明显 JPEG 压缩块。
- [ ] **无 AI 畸形**：手指数量正确、五官对称、肢体比例正常、服装结构合理（领子/门襟/袖口不扭曲）。
- [ ] **颜色准确**：与 §4 色码一致，不偏色、不过饱和。
- [ ] **图文相符**：款式（大衣/针织/衬衫/连衣裙/裤/裙/配饰）、廓形、颜色、长度与商品名一致；**文件名色码与商品名颜色词一致**。
- [ ] **全站统一**：与 `reference/` 三张基准图并排看，光线方向、背景色、色调、颗粒感一致；不出现冷白蓝调或硬闪光。
- [ ] **Banner 左侧留白**：b1–b3 左侧 ≥40% 面积干净，可压标题不遮挡人物面部。
- [ ] **无文字水印**：画面内不含任何文字、logo、水印。
- [ ] **比例正确**：主图 2:3、Banner 3:2、细节/分类 1:1。

任一不通过 → 重生成，不将就。

---

## 8. 数量与优先级

| 优先级 | 内容 | 张数 | 用途 |
|---|---|---|---|
| **P0 必做** | 40 张商品主图 + 3 张 Banner | 43 | 首页、商品卡、分类、详情、榜单 |
| **P1** | Tier A（1–12）各 4 张细节/平铺/背面/look + 8 张颜色变体 | 56 | 详情图集、颜色选择、SKU |
| **P2** | Tier B（13–40）各 1 张细节 + 3 张 Lookbook + 7 张分类图 | 38 | 详情补充、专题楼层、分类导航 |

务实建议：**先只做 P0（43 张）**，足够支撑三版首页模板与全流程实测；P1/P2 在实施阶段按需补齐。若时间紧，Tier B 的细节与颜色变体可省略，前端会自动回退到主图。

---

## 9. 交付与归档

```
micro-mall/public/images/fashion/
├── reference/     视觉基准（已生成 3 张，非入库图）
├── banners/       b1.jpg b2.jpg b3.jpg
├── products/      p{id2}-{color}-main.jpg × 40 + 颜色变体
├── details/       p{id2}-{color}-{flat|detail|back|look}.jpg
├── editorial/     look-*.jpg
└── categories/    c1.jpg … c7.jpg（二级复用裁切）
```

数据库 `image` 字段统一填 `/images/fashion/...`（例如 `/images/fashion/products/p01-oat-main.jpg`），`product_image.url`、`product_sku.image`、`rich_detail` 内 `<img src>` 同理。**不改表结构、不改 API**。

生成完成后建议附一份「商品 id ↔ 图片文件名」清单，供数据替换脚本核对，避免图文错配。
