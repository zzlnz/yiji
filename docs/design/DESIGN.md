# 服饰站 C 端设计系统 · DESIGN.md

> 定稿方向：**A · 静页 Quiet Editorial**（暖纸编辑感）。用户已拍板。
> 适用：服饰垂直电商 C 端（Vue 3 + Vite + Vant 4 + Pinia），B 端 Element Plus 仅强调色呼应。
> 参考：THEBE MAGUGU / SEASE / VONDER（Awwwards 获奖服饰电商）、COS 编辑排版。
> 核心策略：**保留全部既有令牌名**（53 路由 + Vant 内联 prop 深度消费），仅重赋值；另增视觉令牌供新组件引用。零品牌红、零促销轰炸。

---

## 1. Visual Theme（视觉主题）

- **Philosophy**：像一本可以购物的时尚杂志——暖纸白底、近黑暖墨字、赤陶单点强调、细线分割、大留白，图片主导叙事。
- **Direction**：warm-paper, image-led, editorial, restrained-but-expressive（暖纸 / 图片主导 / 编辑感 / 克制但有动效表现力）。
- **Personality**：quiet, confident, tactile（安静、自信、有触感）。
- **品牌红处理**：彻底废弃 `#ee0a24`。唯一强调色为赤陶 `#A6532F`；`--brand-gradient` 改低饱和同色渐变（赤陶亮端→赤陶），仅主 CTA 使用。
- **年轻现代**：不装贵、不奢侈；衬线大标题 + mono 小标签 + 锐利小圆角，区别于上一轮 Airbnb 大圆角亲和风。

---

## 2. Color Palette（色彩令牌 · HEX + 变量双格式）

### 2.1 品牌色（C 端）
| 令牌 | HEX | 用途 |
|---|---|---|
| `--brand` / `--accent` | `#A6532F` | 唯一强调：主 CTA、激活态、价格、细线链接 hover |
| `--brand-light` | `#C06B45` | 渐变亮端 |
| `--brand-soft` / `--accent-soft` | `#E8D9CD` | 浅色底、选中态薄底、聊天气泡 |
| `--brand-gradient` | `linear-gradient(135deg,#C06B45,#A6532F)` | 仅主操作 |
| `--on-brand` | `#FFFFFF` | 强调色上的前景字（恒白，对比≈4.8:1） |

### 2.2 语义色（暖调和谐，危险色与强调色区分）
| 令牌 | HEX | 用途 |
|---|---|---|
| `--success` | `#4F7A68` | 成功（鼠尾草绿） |
| `--warning-deep` | `#A66A28` | 警示（暖琥珀） |
| `--info` | `#6B8CAE` | 信息（雾蓝） |
| `--danger` | `#B04A3A` | 危险/删除（哑光砖红，**非品牌红**） |

### 2.3 灰阶与表面（暖纸白体系）
| 令牌 | HEX | 用途 |
|---|---|---|
| `--text-1` | `#1A1815` | 主文字 / 标题（暖墨） |
| `--text-2` | `#3A362F` | 正文 |
| `--text-3` | `#6F6A62` | 次要信息 |
| `--text-4` | `#9A948A` | 辅助 / 占位 |
| `--text-5` | `#C2BCB2` | 划线价 / 极弱 |
| `--border-1` | `#E5DFD5` | 细线分割 |
| `--border-2` | `#DED8CE` | 描边 |
| `--fill-1` | `#F7F5F1` | 页面背景（纸白） |
| `--fill-2` | `#EFEBE4` | 卡片占位 / 激活底 |
| `--fill-3` | `#E5DFD5` | 骨架 |
| `--surface` | `#FFFFFF` | 卡片表面 |
| `--surface-glass` | `rgba(247,245,241,.92)` | 吸顶毛玻璃 |

### 2.4 七主题矩阵（令牌名不变，仅值变；圆角/间距/动效全主题一致）
| 主题 | 触发 | `--brand` | `--fill-1` | `--text-1` | 气质 |
|---|---|---|---|---|---|
| light | 默认 | `#A6532F` | `#F7F5F1` | `#1A1815` | 暖纸赤陶 |
| dark | `[data-theme=dark]` | `#CF8A63` | `#17150F` | `#F2EFE9` | 暖墨夜读（赤陶降亮） |
| system | JS 映射 light/dark | 随目标 | 随目标 | 随目标 | 跟随系统 |
| festival | `[data-theme=festival]` | `#C26A35` | `#FAF3E8` | `#2B2118` | 暖橙金（**绝不大红**） |
| ocean | `[data-theme=ocean]` | `#5A7D9A` | `#F2F6FA` | `#16222D` | 低饱和雾青 |
| forest | `[data-theme=forest]` | `#5C7A5E` | `#F2F8F4` | `#14241A` | 苔绿 |
| minimal | `[data-theme=minimal]` | `#1A1815` | `#F7F5F1` | `#1A1815` | 纯黑白（强调归墨） |

**不变量**：`--on-brand` 恒白；B 端 `--admin-*`/`--el-*` 不随 C 端主题切换；dark 下 `--van-gray-1..8` 同步反转。

---

## 3. Typography（排版）

- **本地字体（无 CDN，subset woff2，可变字重）**
  - `--font-display` / `--font-serif`：`'Playfair Display','Noto Serif SC','Songti SC',Georgia,serif`
    - Playfair Display（拉丁，106KB）+ 思源宋体子集（中文 1347 字，500KB），`micro-mall/src/assets/fonts/`
  - `--font-sans`：`'PingFang SC',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif`（正文）
  - `--font-mono`：`'SFMono-Regular',Consolas,'Menlo',monospace`（eyebrow / 价格 / 倒计时 / 参数）
- **字号层级**：`--fs-10/11/12/14/16/20/24/28/32`。区块大标题 28px 衬线 500；Hero 标题 clamp 至 92px（桌面）。
- **字重**：衬线标题 500（编辑感不堆粗）；正文 400；激活态 600。
- **数字**：价格/倒计时/参数统一 `font-variant-numeric: tabular-nums` + mono。
- **工具类**：`.font-display` `.eyebrow`（mono 大写 +0.12em）`.section-title` `.text-link`（细线下划线）`.price-num`。

---

## 4. Component Styles & Vant 4 覆盖

### 4.1 核心规格
- **主 CTA**：`background:var(--brand)`，`color:var(--on-brand)`，小圆角 `--radius-md`（编辑感锐利），按压 `scale(.96)`。
- **商品卡**：4:5 竖图（`.media-45`）+ 白底 + 极小圆角 `--radius-lg`(6px) + 细线/留白分层，**无重阴影**。信息层级：图片 > 名称 > 价格 > 品牌小标签。
- **搜索**：`--fill-2` 细底，小圆角，无促销红。
- **导航**：tabbar 激活态字重 600 + 赤陶色，**不用红块**；tabs 下划线 1px 细线。

### 4.2 Vant 变量覆盖（全部 `var()` 引用令牌，主题即时生效）
保留既有 17 项映射，新增：`--van-cell-background/-font-size/-border-color`、`--van-button-primary/-danger/-default-background`、`--van-switch-on-background`、`--van-field-input-text-color`、`--van-stepper-background`、`--van-action-bar-button-height`(44px)、`--van-tab-font-size`、`--van-tabbar-height`(56px)、`--van-popup-background`、`--van-skeleton-paragraph-background`。
`--van-radius-md` 由 lg 改 md（编辑感锐利）。

### 4.3 结构覆盖（base.css 全局，去促销感）
| 组件 | 处理 |
|---|---|
| `.van-action-bar-button--danger` | 大红「立即购买」→ 赤陶实底 |
| `.van-action-bar-button--warning` | → 白底描边（去双色块） |
| `.van-tag--danger` | 红角标 → 中性 `--fill-2` 底 + `--text-3` 字 |
| `.van-tabs__line` | 2px 红条 → 1px 赤陶细线 |
| `.van-swipe__indicator` | 圆点 → 5px 方点 |
| `.van-cell-group--inset` | 小圆角 + 细线 |

---

## 5. Layout（布局 · 真响应式）

- **容器**：`--container-max:1440px`，`margin-inline:auto`，`--gutter:20px`。**废弃 480px 手机列居中**。
- **移动端 <768px**：单列全屏，商品 2 列，底部 5 tabbar（首页/分类/消息/购物车/我的）。
- **桌面 ≥768px**：内容拓宽至 1440，商品墙多列（精选 4 列），hover 交互；固定栏（navbar/tabbar/submit-bar/action-bar）全宽居中至容器，底部弹层居中 640px。
- **间距**：`--space-1..8`（4/8/12/16/24/32/48/64），编辑感大留白用 5–8。
- **圆角**：`--radius-xs..xl`（2/3/4/6/8）+ round（胶囊）。编辑感锐利，区别于 Airbnb 大圆角。

---

## 6. Depth & Elevation（深度）

| 令牌 | 值 | 用途 |
|---|---|---|
| `--shadow-sm` | `0 1px 3px rgba(26,24,21,.04)` | 静态卡（极克制） |
| `--shadow-md` | `0 2px 8px rgba(26,24,21,.08)` | 吸顶 / 弹层 |
| `--shadow-lg` | `0 8px 24px rgba(26,24,21,.1)` | 浮层 |

层级优先靠留白 + 细线 + 表面色，阴影仅辅助。dark 下提高黑透明度。

---

## 7. Motion & Highlights（动效 · GSAP 3.15）

- **库**：GSAP + ScrollTrigger（已装，本地依赖，无 CDN）。共享元素转场用 GSAP Flip / View Transitions。
- **令牌**：`--duration-fast .15s / base .22s / slow .35s / slower .6s`；`--ease-out cubic-bezier(.22,1,.36,1)`、`--ease-spring`。
- **必备动效清单**（验收）：
  1. 首页入场编排（Hero 标题/副文/CTA 依次 rise，≤1.2s，可跳过）
  2. 滚动驱动（ScrollTrigger 楼层 reveal + 商品卡 stagger）
  3. 商品卡→详情共享元素转场（主图 Flip）
  4. 加购反馈（粒子/glow + 购物车图标弹跳）
  5. 页面切换转场（前进/后退方向性）
  6. 列表增删动画（auto-animate 或 GSAP）
- **验收边界**：移动端 60fps（只用 transform/opacity/filter）；入场 ≤1.2s 可跳过；动画不阻塞点击滚动；`prefers-reduced-motion` 全局弱化（base.css 已兜底）。
- **复用 base.css**：`.press` 按压、`.stagger` 列表入场、`.fade-img` 图片淡入、`cart-pop`/`heart-beat`、`::view-transition-group(product-hero)`。

---

## 8. Home IA & Product Card（首页信息架构 + 商品卡）

### 8.1 首屏分层（功能一个不砍，只降视觉音量）
1. 搜索栏 + MusicToggle（保留，细线圆钮重做）
2. 沉浸季节服饰 Banner（3 张，link 真实站内路由）
3. 高频入口 4+1：秒杀 / 热销榜单 / 新品首发 / 领券中心 + 「更多」抽屉
4. 编辑精选商品楼层（2 列移动 / 4 列桌面，4:5 竖图）
5. 安静秒杀楼层（mono 细字倒计时，**去大红/进度条/已抢xx%**，逻辑不变）
6. 拼团/砍价安静双卡（保留下移）
7. 榜单 + 猜你喜欢（榜单 mock 理由改服饰语境）
8. 季节专题插页（→ /topics）

### 8.2 「更多服务」抽屉（低频，全部真实可达）
签到 /checkin · 直播 /live · 专题 /topics · 资讯 /articles · 心得 /reviews · 充值 /wallet · 品牌馆 /brands · 积分商城 /points-mall · 拼团 /group-buy · 砍价 /bargain。「我的」页保留全部既有服务入口。

### 8.3 商品卡信息层级
图片（4:5，主导）> 名称（14px/500/2 行截断，颜色段降级小字）> 价格（16px/700/赤陶/tabular）> 品牌 small-caps 小标签 > 原价（12px/划线/最弱）。角标有则加无则省，同屏 ≤1/3 卡片，**零红角标**。

---

## 9. Cautions / Responsive / Agent Guide

### 9.1 Never Do
- 不写死 hex（一切走 `var(--token)`，否则主题失效）；不复活品牌红 `#ee0a24`。
- 不改令牌名（Vant 内联 prop 消费）；不删任何入口功能；「更多」必须可达全部低频。
- 不堆重阴影/红块/进度条/倒计时轰炸；动画不阻塞交互。
- 不动 API / store / 路由 / 表结构。

### 9.2 Prefer
- 颜色/圆角/间距/动效全走令牌；图标统一 Vant outline 线性，禁 emoji 混排。
- 亮点靠留白 + 图片 + 细线 + 克制动效；衬线标题 + mono 标签承载编辑感。
- 新组件引用视觉令牌（`--color-*`/`--accent`/`--font-display`/`--container-max`）。

### 9.3 Responsive
- <768px 单列 + 5 tabbar；≥768px 容器 1440 多列商品墙 + hover；固定栏随容器居中。
- `prefers-reduced-motion` 全局弱化所有动画与转场。

### 9.4 服饰体验承载（不动 API/表）
- 颜色×尺码：`product.specs` + `product_sku`，前端 `COLOR_HEX` 静态色卡（封闭 13 色词），缺货置灰。
- 尺码表/成分/模特试穿/洗护：`rich_detail` 纯语义标签（`<h3>/<table>/<p>/<img>`，不写内联 style），`.rich-detail :deep(...)` 排版。
- 价格带筛选改 ¥300以下/300-600/600-1000/1000以上；品牌收敛 6 个全大写拉丁名。