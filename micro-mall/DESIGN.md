# 微商城 C 端设计系统 · DESIGN.md

> 定稿方案：**A · Airbnb / Causal**（温暖亲和派）。适用 C 端移动商城，基于 Vant 4，兼容既有 7 套主题与 `--brand` 品牌红资产。
> 约束：只动样式层（CSS 变量覆盖 + 少量模板结构），不动 API / store / 路由 / 业务逻辑；保留 480px 手机列 + 5 tabbar。
> 约定：下表 `已有` = tokens.css 已存在变量；`建议新增` = 需在 tokens.css 补一行（本文档不改源码，仅给出可直接抄入的值）。

---

## 1. Visual Theme（视觉主题）

- **Philosophy**：像 Airbnb 的房东卡片一样——用温暖的色调、清晰的图片主导和恰到好处的留白，让每一次浏览都安心、有分寸。
- **Direction**：soft-warm, image-led, approachable, restrained（柔和温暖 / 图片主导 / 亲和 / 克制）。
- **Personality**：warm, trustworthy, refined-but-not-flashy（温暖、可信、精致不炫技）。
- **Reference**：Airbnb Causal（珊瑚红 + 大圆角卡片 + 线性图标 + 微动效克制）。
- **品牌红处理**：沿用 `#ee0a24` 作为唯一强强调色；仅把 `--brand-light` 由 `#ff6034` 向珊瑚粉 `#ff5a6e` 微调，使渐变更柔。主色值不变，7 套主题零破坏。

---

## 2. Color Palette（色彩令牌）

### 2.1 品牌色（C 端）

| 令牌 | HEX | OKLCh(近似) | 来源 | 用途 |
|------|-----|-------------|------|------|
| `--brand` | `#ee0a24` | `oklch(55% 0.22 25)` | 已有 | 主 CTA、价格、激活态（保持不变） |
| `--brand-light` | `#ff5a6e` | `oklch(68% 0.20 18)` | 已有·**改值** | 渐变亮端、珊瑚粉强调（原 `#ff6034`） |
| `--brand-soft` | `#fff1f0` | `oklch(96% 0.02 20)` | 已有 | 浅色底、角标背景、秒杀楼层底 |
| `--brand-gradient` | `linear-gradient(135deg, #ff5a6e, #ee0a24)` | — | 已有·**改值** | 主 CTA / 秒杀进度条，仅主操作使用 |
| `--on-brand` | `#ffffff` | `oklch(100% 0 0)` | 已有 | 品牌色背景上的前景字（任何主题恒为白） |

> WCAG：`#ee0a24` + 白字约 4.5:1，满足 AA 正文最低要求；禁止在品牌色上再叠半透明文字。

### 2.2 语义色

| 令牌 | HEX | OKLCh(近似) | 用途 |
|------|-----|-------------|------|
| `--success` | `#07c160` | `oklch(68% 0.17 150)` | 成功、正向 |
| `--success-light` | `#2bb673` | `oklch(72% 0.14 150)` | 成功渐变亮端 |
| `--warning` | `#ff976a` | `oklch(72% 0.14 45)` | 提醒 |
| `--warning-deep` | `#ed6a0c` | `oklch(65% 0.18 45)` | 警示文字 / Vant warning |
| `--info` | `#1989fa` | `oklch(60% 0.15 250)` | 信息提示 |
| `--danger` | `#ee0a24` | `oklch(55% 0.22 25)` | 危险（与品牌红同值） |
| `--neutral-gradient` | `linear-gradient(135deg, #969799, #646566)` | — | 置灰 / 禁用态 |

### 2.3 灰阶与表面

| 令牌 | HEX | 用途 |
|------|-----|------|
| `--text-1` | `#171717` | 主文字 / 标题 |
| `--text-2` | `#323233` | 正文 |
| `--text-3` | `#646566` | 次要信息 |
| `--text-4` | `#969799` | 辅助 / 占位 |
| `--text-5` | `#c8c9cc` | 划线价 / 极弱信息 |
| `--border-1` | `#ebedf0` | 分割线 |
| `--border-2` | `#e5e6eb` | 描边 |
| `--fill-1` | `#f7f8fa` | 页面背景 |
| `--fill-2` | `#f2f3f5` | 卡片占位 / 激活底 |
| `--fill-3` | `#ededed` | 骨架 / 深一档填充 |
| `--surface` | `#ffffff` | 卡片表面 |
| `--surface-glass` | `rgba(255,255,255,0.92)` | 吸顶 / 毛玻璃 |
| `--chat-user-bubble` | `#95ec69` | 聊天气泡 |

### 2.4 主题兼容规则（7 套）

| 主题 | 触发方式 | 改值的变量组 | 保持不变 |
|------|---------|-------------|---------|
| `light` | 默认 `:root` | 全部基准值 | — |
| `dark` | `[data-theme='dark']` | 品牌色组、语义色组、灰阶/表面组、`--shadow-*`、`--chat-user-bubble`、`--van-gray-1..8` 反转 | `--radius-*`、`--space-*`、`--duration-*/--ease-*`、全部 `--admin-*`/`--el-*` |
| `system` | JS 依据 `prefers-color-scheme` 映射到 `light`/`dark`（逻辑主题，无独立 CSS 块） | 随目标主题 | 同上 |
| `festival` | `[data-theme='festival']` | `--brand:#c8102e`、`--brand-light:#e6b422`（金）、`--brand-soft:#fdf0d5`、`--brand-gradient`、`--neutral-gradient`、暖色 text/border/fill/surface、`--chat-user-bubble` | 圆角/间距/动效/B 端不变 |
| `ocean` | `[data-theme='ocean']` | `--brand:#1989fa` 系列 + 蓝调 text/border/fill/surface | 同上 |
| `forest` | `[data-theme='forest']` | `--brand:#07c160` 系列 + 绿调 text/border/fill/surface | 同上 |
| `minimal` | `[data-theme='minimal']` | `--brand:#323233` 系列（灰调） | 同上 |

**覆盖策略要点**
1. **dark**：组件样式只引用 `var(--token)`，不写死浅色 hex；`--shadow-*` 改用更高透明度黑（已在 tokens.css 定义）；Element Plus 弹层保持浅色。
2. **festival**：品牌亮端变金色，凡用 `--brand-gradient` 的 CTA 自动获得红金氛围；`--brand-soft` 变米黄，角标/秒杀底色自动适配。禁止硬编码 `#fff1f0`。
3. **system**：不新增 CSS 分支，跟随 JS 切换结果，避免与 `prefers-color-scheme` 双源冲突。
4. **不变量**：`--on-brand` 恒为白；B 端 `--admin-*` / `--el-*` 不随 C 端主题切换；圆角、间距、动效令牌全主题一致。

---

## 3. Typography（排版）

- **字体栈（沿用 body 硬编码，建议提升为变量）**
  - `--font-sans`（建议新增）：`'PingFang SC', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`
  - 中文场景不引入外部字体，避免加载抖动；数字价格统一 `font-variant-numeric: tabular-nums`。

### 字号层级（Airbnb 移动端尺度）

| Level | Size | Weight | Line-height | 令牌 | 用途 |
|-------|------|--------|-------------|------|------|
| Price-LG | 20px | 700 | 1.2 | `--fs-20`（建议新增） | 详情页主价格 |
| Section | 16px | 600 | 1.3 | `--fs-16`（建议新增） | 区块标题 / 秒杀标题 |
| Price-MD | 16px | 700 | 1.2 | `--fs-16` | 商品卡价格 |
| Body | 14px | 400 | 1.5 | `--fs-14`（建议新增） | 正文 / 商品名 / 榜单名 |
| Meta | 12px | 400 | 1.4 | `--fs-12`（建议新增） | 描述 / 原价 / 辅助 |
| Badge | 11px | 500 | 1.3 | `--fs-11`（建议新增） | 角标 / 销量 / 倒计时 |

- **字重策略**：只用 400 / 500 / 600 / 700 四档；标题靠字号 + 600 拉开，不靠字重堆砌；正文维持 400 保证呼吸感。
- **行高**：标题 1.2–1.3，正文 1.5，商品名两行截断固定 `line-height:1.4`。

---

## 4. Component Styles & Vant 4 覆盖（组件样式）

### 4.1 核心组件规格

- **Button（主 CTA）**：`background: var(--brand-gradient)`；`color: var(--on-brand)`；`border-radius: var(--radius-round)`；`height: 40px`；按压 `transform: scale(0.96)`（base.css 已实现）。
- **Card（商品卡 / 区块）**：`background: var(--surface)`；`border-radius: var(--radius-lg)`（12px）；`box-shadow: var(--shadow-sm)`；无需边框。
- **Input / Search**：`background: var(--surface)`；`border-radius: var(--radius-md)`；placeholder `var(--text-4)`；focus 不加外发光，仅底色切 `var(--fill-1)`。
- **Navigation**：顶部 `van-nav-bar` / 底部 `van-tabbar`，激活色 `var(--brand)`；PC 宽屏固定栏按 `var(--shop-max-width)` 收窄居中（base.css 已实现）。

### 4.2 Vant 4 变量覆盖清单

> 原则：全部用 `var()` 引用既有令牌，禁止写死色值，保证主题切换即时生效。已有映射保留，仅补充 Airbnb 风格项。

**已有映射（保留）**

```css
:root {
  --van-primary-color: var(--brand);
  --van-danger-color:  var(--brand);
  --van-success-color: var(--success);
  --van-warning-color: var(--warning-deep);
  --van-text-color:    var(--text-1);
  --van-text-color-2:  var(--text-3);
  --van-text-color-3:  var(--text-4);
  --van-border-color:  var(--border-1);
  --van-background:    var(--fill-1);
  --van-background-2:  var(--surface);
  --van-active-color:  var(--fill-2);
}
```

**建议新增（Airbnb 圆角 / 宫格透明底 / 激活态统一）**

```css
:root {
  --van-radius-sm: var(--radius-sm);          /* 6px */
  --van-radius-md: var(--radius-lg);          /* 12px：Vant 卡片跟随大圆角 */
  --van-radius-lg: var(--radius-xl);          /* 16px */
  --van-grid-item-content-background: transparent;  /* 宫格去白底，融于页面 */
  --van-search-background: var(--surface);
  --van-nav-bar-background: var(--surface);
  --van-tabbar-item-active-color: var(--brand);
  --van-tabs-bottom-bar-color: var(--brand);
}
```

> dark/festival 下无需重写以上变量——它们均指向令牌，随主题自动换值；`--van-gray-1..8` 在 dark 下 tokens.css 已反转。

---

## 5. Layout（布局）

### 5.1 栅格

- 容器最大宽度 `--shop-max-width: 480px`，PC 居中预览，两侧 `var(--fill-2)` 背景。
- 宫格 4 列、商品瀑布流 2 列；页面左右安全边距 `12px`（`var(--space-3)`）。

### 5.2 间距体系（已有）

| 令牌 | 值 | 用途 |
|------|-----|------|
| `--space-1` | 4px | 图标与微标签 |
| `--space-2` | 8px | 卡片内元素间距 |
| `--space-3` | 12px | 页面边距 / 宫格间距 |
| `--space-4` | 16px | 卡片内边距（Airbnb 主留白） |
| `--space-5` | 24px | 区块间隔 |
| `--space-6` | 32px | 大区块分隔 |

### 5.3 圆角体系（已有）

| 令牌 | 值 | 用途 |
|------|-----|------|
| `--radius-xs` | 4px | 角标 / 倒计时 |
| `--radius-sm` | 6px | 小图 / 榜单序号 |
| `--radius-md` | 8px | 轮播 / 搜索框 |
| `--radius-lg` | 12px | **商品卡 / 区块卡主圆角** |
| `--radius-xl` | 16px | 大图 / 底部弹层顶角 |
| `--radius-round` | 999px | 按钮 / 胶囊 / 头像 |

---

## 6. Depth & Elevation（深度与层级）

| 令牌 | 值 | 用途 |
|------|-----|------|
| `--shadow-sm` | `0 1px 4px rgba(0,0,0,0.06)` | 商品卡 / 静态卡（默认） |
| `--shadow-md` | `0 2px 8px rgba(0,0,0,0.15)` | 吸顶栏 / 弹层 |
| `--shadow-lg` | `0 8px 24px rgba(0,0,0,0.12)` | 浮层 / Popup |

- dark 主题下 tokens.css 已提高透明度黑，禁止在组件里另写阴影。
- 层级优先用留白 + 表面色区分，阴影仅作辅助；Airbnb 气质忌重阴影堆叠。

---

## 7. Motion & Highlights（动效与亮点）

### 7.1 令牌（已有，全主题一致）

| 令牌 | 值 | 用途 |
|------|-----|------|
| `--duration-fast` | `0.15s` | 按压反馈 |
| `--duration-base` | `0.22s` | 通用过渡 |
| `--duration-slow` | `0.35s` | 入场 / 共享元素 |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | 常规缓出 |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | 轻微弹跳（加购 / 收藏） |

### 7.2 复用 base.css 已有能力（亮点清单）

| 能力 | 触发方式 | 「不过度」边界 |
|------|---------|--------------|
| `press` 按压回弹 | 可点卡片/图标加 `.press` | `scale` 下限 0.92，不叠加多层弹性 |
| `stagger` 列表入场 | 容器加 `.stagger`，子项 `--i` | `--i` 封顶 8，单条延迟 ≤45ms，总入场 ≤400ms |
| `page` / `page-forward` / `page-back` 转场 | 路由 `<Transition>` | 时长 0.22–0.24s，位移 ≤28px |
| View Transition `product-hero` | 商品卡→详情共享主图 | 0.35s，仅主图一个共享元素 |
| `cart-pop` / `heart-beat` | 加购、收藏成功 | 单次触发，不循环 |
| `shimmer` | 骨架屏 | 仅加载态，数据到位即停 |

### 7.3 新增项（克制）

- **图片淡入**：首屏商品图 / 轮播图加载完成后 `opacity 0→1` + `scale(1.02→1)`，`0.3s var(--ease-out)`；仅触发一次，不随滚动重放。
- **禁止**：循环动画、大面积视差、自动闪烁、多动画叠加、超过 0.4s 的入场。

---

## 8. Home Grid & Product Card（首页宫格 + 商品卡规范）

### 8.1 首页宫格：精简入口 +「更多」

**策略**：功能一个不删。首屏只留高频，低频收进「更多」Popup（点击第 8 格展开，所有低频入口可进入）。

**首屏分组（8 格 = 4 列 × 2 行，整齐）**

| 高频主入口（7） | 目标路由 |
|----------------|---------|
| 签到领券 | `/checkin` |
| 优惠券 | `/coupons` |
| 热销榜单 | `/search?filter=hot` |
| 新品首发 | `/search?filter=new` |
| 直播 | `/live` |
| 我的订单 | `/orders` |
| 专题活动 | `/topics` |
| **更多**（第 8 格） | 打开 Popup |

**更多抽屉（低频 4，全部保留入口）**

| 低频入口 | 目标路由 |
|---------|---------|
| 资讯攻略 | `/articles` |
| 购物心得 | `/reviews` |
| 充值中心 | `/wallet` |
| 品牌馆 | `/brands` |

**卡片尺寸分级**

- 高频主入口：图标 24px、文字 `12px / 400 / var(--text-2)`、图标色 `var(--brand)` 或 `var(--text-2)`、格子间距 `var(--space-3)`。
- 「更多」入口：图标 20px、文字 12px、底色 `var(--fill-1)`、`border-radius: var(--radius-lg)`，视觉弱于主入口。

**图标语言统一（线性图标替换 emoji）**

- 全站统一 Vant outline 线性图标（`xxx-o` 后缀），等效 1.5px 描边；禁止 emoji 与线性图标混排。
- 拼团/砍价入口 emoji → 线性图标映射：

| 位置 | 现 emoji | 替换为（Vant icon） | 说明 |
|------|---------|-------------------|------|
| 拼团专区 | 👥 | `friends-o` | 多人成团语义 |
| 好友砍价 | ⚔️ | `balance-o` | 议价 / 天平语义（或 `gift-o`） |

- 宫格原有 11 个图标已是 Vant 线性图标，保持不动；仅上述两处 emoji 需替换。

### 8.2 商品卡信息层级

**视觉权重**：价格 > 图片 > 名称 > 角标 > 原价

| 元素 | 令牌 / 具体值 | 说明 |
|------|--------------|------|
| 图片 | `aspect-ratio:1`、`width:100%`、`border-radius: var(--radius-lg)`、`object-fit:cover`、占位 `var(--fill-2)` | 占卡片视觉约 60%，主导 |
| 名称 | `font-size:14px`、`font-weight:500`、`color:var(--text-1)`、`line-height:1.4`、2 行截断 | 次要但清晰 |
| 价格 | `font-size:16px`、`font-weight:700`、`color:var(--brand)`、`tabular-nums` | 最强强调 |
| 原价 | `font-size:12px`、`color:var(--text-5)`、`text-decoration:line-through` | 最弱 |
| 角标 | `font-size:11px`、`font-weight:500`、`color:var(--brand)`、底 `var(--brand-soft)`、`border-radius:var(--radius-xs)`、左上角浮层 | 有则加，无则省 |
| 卡片容器 | `background:var(--surface)`、`border-radius:var(--radius-lg)`、`box-shadow:var(--shadow-sm)`、按压 `scale(0.97)` | 图片上方圆角、下方留白 |

**去模板感**：卡内文字左对齐 + 上下留白 `var(--space-2)`；低价促销可启用角标但同屏不超过 1/3 卡片，避免满屏标签。

---

## 9. Cautions / Responsive / Agent Guide

### 9.1 Never Do
- 不改主色 `--brand` 色值，不写死任何 hex（主题会失效）。
- 不在品牌色上叠半透明文字；不堆重阴影 / 循环动画。
- 不删除任何入口功能；「更多」必须可进入全部低频入口。
- 不引入新 UI 库 / 外部字体 / 新动效库。

### 9.2 Prefer
- 一切颜色走 `var(--token)`；圆角/间距/动效复用既有令牌。
- 图标统一 Vant outline 线性图标，emoji 仅替换不新增。
- 亮点靠留白 + 图片 + 微动效承载，不靠装饰。

### 9.3 Responsive（480px 手机列 + 5 tabbar 保持）
- `<768px`：单列全屏，宫格 4 列，商品 2 列；底部 tabbar 5 项固定。
- `≥768px`：商城内容居中 480px，固定栏（tabbar/nav-bar/submit-bar/popup-bottom）按 `--shop-max-width` 收窄（base.css 已实现），不动其布局。
- `prefers-reduced-motion: reduce`：已弱化所有动画，新增图片淡入须遵守该媒体查询。

### 9.4 Agent 生成指南
- 所有 CSS 改动仅写在 `<style scoped>` 或令牌覆盖层；不碰 `<script setup>` 业务逻辑。
- 商品卡复用 `pushWithSharedElement` 与 `.stagger`；宫格改动仅涉及模板 icon/text 与 Popup 结构。
- 新增变量（排版字号/字体栈）集中在 `:root`，命名 `--fs-*`/`--font-*`，便于后续归一。
