# 实施阶段技术约束存档（暂停期间归档，未改任何代码）

> 来源：设计系统专家彩格调实查源码后的组件级规范增补。本文件仅**存档**，供恢复实施时使用。
> 状态：用户已暂停，等待自行生成服饰图片。**本轮未修改 `src/`、未生成图片、未推进实施。**

---

## 0. 两条必须修正的 Phase 2 结论（重要）

### 修正①「重建语义令牌层」→ 改为「保留令牌名、重赋值」
`tokens.css` 已有一套被 53 路由深度消费的完整令牌层。关键证据：多个 Vant 组件**用内联 prop 写死变量名**——
- `ProductDetail.vue:319` `indicator-color="var(--brand)"`
- `ProductDetail.vue:378/387` `van-rate color="var(--brand)"`
- `ProductDetail.vue:454` `van-loading color="var(--brand)"`
- `ProductFilter.vue:146` `.chip.on { color:var(--brand); background:var(--brand-soft); border-color:var(--brand) }`

这些点**改 class 覆盖不到**，只有保留 `--brand` 等变量名并重赋值才会自动跟随新风格。若改名重建令牌层，全部漏网。

→ 正确策略：**保留全部现有令牌名作为兼容层**，只重赋值 `:root` + 5 个 `[data-theme]` 块里的值；另增一组视觉令牌（`--color-bg/surface/text/border`、`--accent`、`--font-display`、`--container-max`）供新组件使用。`--brand-gradient`（`tokens.css:11` 红→粉）三方向都应改低饱和同色渐变或纯色。

### 修正②「现有实物图无需重生成」→ 已作废
服饰 pivot 后图片全部换成生成的服饰大片，见 `IMAGE-PROMPTS.md`。三方向图片策略需统一按 **4:5 竖裁**（现 `ProductDetail.vue:519/526` 相册是 `aspect-ratio:1`）。

---

## 1. 桌面 480px 手机列的真正根因（两处联动）

- `tokens.css:85` `--shop-max-width: 480px`
- `base.css:70-84` `@media (min-width:768px)` 把 `body .van-tabbar / .van-nav-bar--fixed / .van-submit-bar / .van-action-bar / .van-popup--bottom` 强制 `left:50%; width:var(--shop-max-width); margin-left:calc(var(--shop-max-width)/-2)`
- `ShopLayout.vue:74` `max-width: var(--shop-max-width)`
- `MusicToggle.vue:147` `right: calc(50% - var(--shop-max-width)/2 + 12px)`

→ 真响应式必须：引入 `--container-max`（A 1440 / B 1600 / C 1280）；**删除 base.css 那段居中 hack**，改 `max-width + margin-inline:auto`；同步改 `ShopLayout.vue` 与 `MusicToggle.vue` 定位（建议 `right: max(12px, calc((100vw - var(--container-max))/2 + 12px))`）。**MusicToggle 入口必须保留**，只重定位 + 按风格重做外观。

---

## 2. Vant4 深度覆盖清单

**变量层**（`tokens.css:98-119` 现有 17 个全部重赋值）：`--van-primary-color`、`--van-danger-color`（= `--brand` 红，促销感主要来源）、`--van-success/warning-color`、`--van-text-color/-2/-3`、`--van-border-color`、`--van-background/-2`、`--van-active-color`、`--van-radius-sm/md/lg`、`--van-grid-item-content-background`、`--van-search-background`、`--van-nav-bar-background`、`--van-tabbar-item-active-color`、`--van-tabs-bottom-bar-color`；深色块 `--van-gray-1..8` 同步反转。
建议新增：`--van-cell-background`、`--van-cell-font-size`、`--van-button-primary-background`、`--van-button-danger-background`、`--van-switch-on-background`、`--van-field-input-text-color`、`--van-stepper-background`、`--van-action-bar-button-height`、`--van-tab-font-size`、`--van-tabbar-height`。

**结构层（必须 `:deep()`）**

| 组件 | 去促销感要点 |
|---|---|
| `.van-search__content` | A 细底无圆角 / B 玻璃发光 / C 药丸暖底 |
| `.van-tabbar` + `__text` | 保留 5 项；激活态改细线/微光/圆点，不用红块 |
| `.van-action-bar-button[type=danger]` | `ProductDetail.vue:470` 大红「立即购买」= **最大促销感热点**，改主色实底/描边，去掉 warning+danger 双色块 |
| `.van-tag--danger` | `:386`「精华」角标改中性 small-caps 标签 |
| `.van-tabs__line` / `__wrap` | 1px 细线，去默认 2px 红条 |
| `.van-swipe__indicator` | `:319` 圆点改细线/方点 |
| `.van-popup--bottom` | SKU/筛选弹层按方向定圆角 + 细线分隔 |
| `.van-cell-group--inset` / `.van-cell` | 参数表细线、13px、留白 |
| `.van-button/switch/stepper/field/skeleton/rate` | 全套重做圆角/描边/字重 |

---

## 3. Element Plus 后台：只呼应，不改逻辑
`tokens.css:49` 明确注释「后台表面色不随 C 端主题切换」，`--admin-surface/fill/border` 独立、dark 也刻意不反转后台 — **这个取舍正确，保留**。只做三件：① `--admin-primary`/`--el-color-primary` 换所选方向强调色（A `#A6532F` / B `#C6F24E` / C `#D97A56`）；② `--admin-sidebar` 与选中态呼应；③ 表格细线/圆角/标题字体与 C 端同族。后台继续浅色高密度。

---

## 4. 服饰站组件级规范

### 4.1 SKU（颜色 swatch + 尺码 chip + 禁用态）
真实 DOM 已具备（`ProductDetail.vue:483-494` `.spec-group/.spec-label/.spec-values/.spec-tag`，`.active/.disabled` 由 `isValueDisabled` 驱动）— **只重做样式，不改逻辑**。
- 颜色 swatch 走**前端 `COLOR_HEX` 静态常量**（按封闭 13 值颜色词查表）。**已否决**用 SKU `image` 裁 32×32：`-main` 是模特上身图非色卡，且 Tier B 会 `matchedSku.image || product.image` 回退默认色 → 会显示错颜色。**也否决在 `specs.values` 里加 `hex`**：`parseSpecGroups` 只校验数组不校验元素类型，而 PDP `{{ v }}` / `:key="v"` / `=== v` / `isValueDisabled(g.name,v)` 全把 v 当字符串，改格式会击穿渲染、置灰与 SKU 匹配，`matchedSku` 恒 null。
- **硬约束**：`product.specs.values[i]` 与 `product_sku.specs.value` 必须逐字完全一致（`:52` 严格相等匹配），一个「色」字/空格/全半角差异即失败。校验脚本必须保留此项。
- 选中态 2px 外环（`--accent`）+ 内描边；换主图/价/库存用 **opacity 交叉淡入 ≤0.25s**，不重排。
- 禁用态：现 `:725-730` 是 `opacity:.6 + line-through` → 改 `filter:grayscale(1) + opacity:.45 + ::after 45° 斜线`（纯 transform），不靠颜色单独表意（WCAG），`cursor:not-allowed`。
- 尺码 chip：tabular 数字，三方向都给足 **44px 触控高度**。
- 禁止：红色、角标数字、「仅剩 x 件」文案。

### 4.2 `rich_detail` 富文本排版
`sanitize.js` 只清 `<script>/<style>` 标签、`on*` 事件、`javascript:` 协议，**内联 `style` 属性完整保留**。**口径已定（不再待拍板）：不改 `sanitizeHtml`，改数据源头** — `rich_detail` 一律纯语义标签（`<h3>/<table>/<p>/<img>` + 可选 `border`/`cellpadding`），不写内联 `style`。理由：硬清 `style` 属性会与 `init-db.js:228-231` 现有 4 条富文本种子冲突（重跑种子即复活），且 `sanitize.js` 是全站共用工具函数，超出「只换数据」范围。现有 `.rich-detail :deep(img){max-width:100%}` / `:deep(table){width:100%;font-size:13px}`（`:549-550`）直接生效，无需 `!important`。
`v-html` 在 scoped 下必须 `:deep()`；沿用现有写法扩展。

四类编辑组件（容器 `13px / 1.7 / --color-text-secondary`，标题 15px 走 `--font-display`）：
| 类型 | 规范 |
|---|---|
| 成分表 | 2 列定义表，无外框仅行细线，标签列 small-caps +0.1em，数值 tabular 右对齐 |
| 尺码表 | 表头 small-caps、`th` 细底纹非色块、`td` 8px 12px、移动端横向滚动不挤压 |
| 模特信息 | 身高/体重/试穿尺码三行细线列表 + 4:5 小图，数字放大 |
| 洗护说明 | 线性图标 + 短说明，细线分隔 |

禁止斑马纹底色、粗边框、合并单元格花式排版。A 衬线细线表格最出彩，B mono 表格天然契合尺码表，C 圆角卡。

### 4.3 筛选
- **价格带**：`ProductFilter.vue:47-52` `PRICE_BANDS` 是纯模板常量、无 API/表依赖 → 改为 `¥300 以下 / 300-600 / 600-1000 / 1000 以上`（`bandActive` 的 min/max 字符串结构不变）。零风险。
- **品牌 chip**：6 个全大写拉丁名 `ATELIER NORD / MAISON LIN / FORME STUDIO / LIGNE / SERIE / OBJET`。`.chip` 加 `white-space:nowrap` + 12px 水平内边距。这 6 个名字天生适合 A 的 small-caps 衬线 / B 的 mono uppercase / C 的圆润字距，建议样张作为品牌楼层露出。
- **分类树**：7 一级 / 21 二级，`groups`（`:32-39`）已按 `parent_id` 分组；21 个 chip 太长 → 一级名改 small-caps 组标题、二级默认折叠「每组 +N」展开，或 `.filter-scroll` 加分组吸顶。`Category.vue` 左侧导航保持同结构同语言。
- 选中态一律 `--accent` 细描边 + 文字加粗，**不用 `--brand-soft` 色块高亮**（现 `:146` 是色块）。
- 品类券 `category_id` 指向一级 1–7，`getDescendantIds()` 自动覆盖二级。

---

## 5. 7 主题 + MusicToggle（落地版）
- 7 套主题名与切换逻辑**完全不动**（`utils/theme.js` + `Mine.vue:28`）；`system` 自动解析 light/dark，无需改。
- 只把 `:root` + 5 个 `[data-theme]` 覆盖块的 C 端令牌值重写成同气质皮肤。以主推 A 为例：`light` `#F7F5F1` + `#A6532F`；`dark` `#17150F` + 米白字 + 赤陶降亮；`ocean` 低饱和雾青；`forest` 苔绿；`minimal` 纯黑白 accent 归零为墨；`festival` 提亮暖橙但**绝不大红**、不做角标轰炸。B/C 同理各出 6 套值。
- **MusicToggle 保留**，只重定位 + 按风格重做外观（A 右上细线图标 / B 玻璃圆钮+微光 / C 柔和毛玻璃圆钮）。

---

## 6. 服饰 pivot 对三方向的影响
A 的参考对象 THEBE MAGUGU / Atticus Finch Clothing / SEASE / VONDER **本身就是 Awwwards 获奖服饰电商**，编辑感 + 服饰 + 全大写品牌名 + 4:5 竖版是最天然组合；6 个虚构品牌名与成分表/尺码表/模特信息/洗护说明更是纯正时尚编辑排版素材。
- **A 静页**：设计感上限坐实 5、评分友好度 5；编辑感 80% 靠统一 4:5 竖裁 + 统一背景/光线；细线尺码表最出彩。
- **B 夜航**：服饰图偏亮与深底冲突，需统一暗角或 `filter:brightness(.85)`；机能/参数叙事仍成立；维持中偏高难度。
- **C 暖屿**：暖调买手店与服饰天然契合，维持最易落地。
- 三方向共同：商品卡改 4:5 竖图、价格用 tabular 承载 ¥159–¥1590、品牌名以 small-caps/mono 露出。

**推荐结论不变且更强：主推 A 静页 Quiet Editorial，C 暖屿稳妥备选，B 夜航差异化备选。**

---

## 7. 恢复实施时的待确认清单
1. 风格方向（A/B/C）— 用户未拍板。
2. 服饰分类树与数据方案 — 用户未拍板，含历史订单快照选 A（只改展示文案，推荐）/ B（连金额一起重算）。
3. ~~`sanitizeHtml` 是否清理内联 `style`~~ — **已定：不改**，改数据源头（`rich_detail` 用纯语义标签）。
4. ~~颜色 HEX 字典是否需要~~ — **已定：必做**，前端 `COLOR_HEX` 静态常量，按封闭 13 值颜色词查表。
5. **Phase 3 样张口径（主理人决策）**：服饰化属用户明确指令、方向已定，但分类树/数据方案细节仍待拍板 → 三版首页样张只做**视觉/排版/设计语言示意**，文案与图片放在**可替换数据槽**（如页面顶部一个 JS 数据对象 + 注释「视觉示意，数据以拍板后替换脚本注入为准」），**不预先硬编码服饰商品名/色名/品牌名**，避免用户否决或改词表时返工。待拍板通过后由替换脚本一次性统一注入。
6. 先前用旧杂货图做的三版样张**已因服饰 pivot 作废**，恢复后须用新服饰图重做（按上条口径）。
7. 图片生成侧已定：1024×1536（2:3）出图，前端 `object-fit:cover` 裁 4:5，`aspect-ratio` 改动归样式层、需单独授权。
8. 选定方向后由设计系统专家出完整 `DESIGN.md`（9 段结构、HEX + CSS 变量双格式）+ 7 主题色值矩阵 + Vant/EP 覆盖表。
