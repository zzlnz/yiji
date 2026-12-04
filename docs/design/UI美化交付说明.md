# 微商城 C 端 UI 美化 · 交付说明（历史版本）

> 文档状态：**历史版本（2026-12-03）**。本文记录的是早期 Airbnb / 温暖亲和方向，已被 **A · 静页 Quiet Editorial** 取代。  
> 当前设计请以 [`DESIGN.md`](DESIGN.md)、[`../delivery/重构说明.md`](../delivery/重构说明.md) 为准；本文中的品牌红 `#ee0a24`、480px 手机列、珊瑚粉渐变等均不是当前实现。

> 交付日期：2026-12-03　|　交付人：交付达（export-specialist）　|　适用工程：`micro-mall`（Vue 3 + Vite + Vant 4）
> 本轮只做 C 端（用户端）视觉层美化，**不改动任何 API、store、路由、业务逻辑与后台（B 端）界面**。
> 本文档位于 `docs/design/`；文中的 `src/...` 路径均相对 `micro-mall/`。

---

## 1. 改造概览

| 项目 | 内容 |
|------|------|
| 风格方向 | **Airbnb / Causal 温暖亲和派**——柔和温暖、图片主导、亲和、克制 |
| 适用范围 | C 端 7 个源码文件（2 个样式层 + 5 个页面/组件），新增 `DESIGN.md` 设计系统定稿 |
| 核心决策 | ① 品牌主色 `#ee0a24` 保持不变；② 一切颜色走 `var(--token)`，不写死 hex；③ 图标统一 Vant outline 线性图标，不新增 emoji；④ 功能入口一个不删；⑤ 动效克制，只做一次性淡入与微反馈 |
| 约束 | 保留 480px 手机列 + 5 项 tabbar；7 套主题零破坏；业务逻辑零回归 |

---

## 2. 改动文件清单（每个文件做了什么）

| 文件 | 改动说明 |
|------|----------|
| `src/assets/styles/tokens.css` | 品牌亮端从偏橙的 `#ff6034` 微调为珊瑚粉 `#ff5a6e`（渐变亮端更柔）；补齐排版令牌（`--font-sans`、`--fs-11/12/14/16/20`）；补充 Vant 4 的圆角、宫格透底、搜索框/导航栏底色与激活态映射。**5 套 `data-theme` 主题块（dark / festival / ocean / forest / minimal）原样未动**，`--brand` 主色值未动。 |
| `src/assets/styles/base.css` | 字体声明由硬编码字体栈改为引用 `var(--font-sans)`；新增一次性图片淡入动画 `img-fade`（透明度 0→1 + 轻微缩放），遵守已有的 `prefers-reduced-motion` 减弱动画兜底。 |
| `src/views/shop/Home.vue` | 首页宫格从 11 个拆成 **7 个高频主入口 + 第 8 格「更多」**，4 个低频入口收进底部抽屉（点击「更多」展开，全部可进入）；拼团/砍价两处 emoji 换成 Vant 线性图标；宫格图标色、文字字号、角标底色等硬编码值改用设计令牌。 |
| `src/components/ProductCard.vue` | 商品卡放大圆角、加轻微阴影，图片上方圆角；名称/价格字号与字重按令牌重排（价格 16px/700，名称 14px/500），价格数字等宽对齐；商品图加一次性淡入。 |
| `src/views/shop/ProductDetail.vue` | 主图与价格字号令牌化（价格 20px、等宽数字）；优惠标签、角标、原价等硬编码红/白色改用品牌令牌；给共享元素主图加 `animation:none` 避免与 View Transition 打架；主图淡入 + 大圆角。 |
| `src/views/shop/Cart.vue` | 购物车卡片圆角放大、补轻阴影和令牌化底部间距。**结算栏偏移逻辑未动**。 |
| `src/views/shop/Mine.vue` | 个人中心头图硬编码渐变改为 `var(--brand-soft)`，卡片补令牌化阴影。 |
| `DESIGN.md`（新增） | 设计系统定稿文档：视觉主题、色彩/排版/圆角/间距/阴影/动效令牌、Vant 4 覆盖清单、7 套主题兼容规则、首页宫格与商品卡规范、Never Do / Agent 生成指南。 |

> 合计：**172 行新增、81 行删除**，改动集中在样式与模板结构，无 `<script setup>` 业务逻辑变更（ProductDetail 仅动 `:style` 展示属性）。

---

## 3. 用户可感知的变化

- **首页更好找**：宫格由 11 个改为 8 格（7 个高频 + 第 8 格「更多」），4 列 × 2 行整齐排布；低频的资讯攻略、购物心得、充值中心、品牌馆收进「更多」抽屉，功能一个没删。
- **图标统一**：拼团 👥 → 线性 `friends-o`，砍价 ⚔️ → 线性 `balance-o`；全站统一线性图标语言，不再 emoji 混排。
- **商品卡更有层级**：图片更大更主导、圆角更柔；价格最醒目，名称次之，原价最弱；价格数字等宽对齐，不再跳动。
- **配色更温暖**：品牌亮端从橙改为珊瑚粉，渐变更柔；浅色底统一用令牌化品牌浅色，深色/节日等主题自动适配。
- **动效更克制**：只有一次性图片淡入和按压微反馈，无循环动画、无大面积视差、无闪烁；系统开启“减弱动态效果”时自动降级。

---

## 4. 功能与业务逻辑零回归的证明要点

| 证明项 | 结论 |
|--------|------|
| 生产构建 | `npm run build` **退出码 0**，2754 个模块转换成功，无 error / warning / deprecation 提示 |
| 主题块 | `tokens.css` 中 5 套 `data-theme` 块（dark/festival/ocean/forest/minimal）逐字未动；`--brand` 主色值未动；全仓 `brand-rgb` 零残留 |
| 事件绑定 | 首页宫格 `onGrid(g)` 跳转逻辑原样保留，「更多」抽屉入口复用同一跳转；ProductDetail 规格选择等事件绑定未动 |
| 共享元素 | 商品卡 → 详情的 `product-hero` View Transition 与 `pushWithSharedElement` 未改（仅给图片补 `animation:none` 防冲突） |
| 结算栏 | Cart 结算栏偏移/吸底逻辑未动 |
| 入口保留 | 7 个高频入口 + 4 个低频入口（更多抽屉）全部保留且路由不变；5 项 tabbar（首页/分类/消息/购物车/我的）不变 |
| 范围外 | 后台（B 端）界面、数据库文件、API / store / 路由配置均未改动 |

---

## 5. 如何预览

> 前端 dev server 端口 `5173`，`/api` 与 `/uploads` 代理到后端 `http://localhost:3000`——**要看到真实商品数据需先启动后端**。

```bash
cd /Users/zhanshuihua/Desktop/web期末大作业/micro-mall

# 方式一：开发模式（热更新，推荐调试）
npm run dev
# 浏览器打开 http://localhost:5173/

# 方式二：生产构建 + 本地预览（验证最终产物）
npm run build && npm run preview
# 浏览器打开 http://localhost:4173/
```

**C 端入口路由**

| 路由 | 页面 | 说明 |
|------|------|------|
| `/` | 首页 | **C 端主入口**，ShopLayout + 5 项 tabbar |
| `/category` | 分类 | tabbar |
| `/message` | 消息 | tabbar（需登录） |
| `/cart` | 购物车 | tabbar |
| `/mine` | 我的 | tabbar |
| `/product/:id` | 商品详情 | 从商品卡进入 |
| `/search`、`/seckill`、`/group-buy`、`/bargain` 等 | 活动/频道页 | 首页宫格与「更多」抽屉跳转目标 |
| `/admin/login`、`/admin` | 后台 | **本次未改动**，仅作对照 |

> 预览提示：PC 上商城内容固定在 480px 手机列居中显示，可用浏览器设备模拟（如 iPhone 尺寸）查看完整效果；主题切换入口见「我的」页主题设置，可逐一验证 7 套主题。

---

## 6. 设计系统决策

- **为什么选 Airbnb / Causal**：C 端是移动商城，需要“温暖可信、图片主导”的气质来降低决策压力。Airbnb 的大圆角卡片、克制留白、线性图标与柔和强调色，天然适合商品浏览场景；且能在不引入新 UI 库、不改动 Vant 4 的前提下，靠令牌覆盖就能落地。
- **品牌红为何保持不变**：`--brand: #ee0a24` 是既有品牌资产，也是 WCAG AA 正文对比度（对白字约 4.5:1）的保证。改主色会波及 7 套主题与所有强调态，风险高、收益低。因此只微调渐变亮端 `--brand-light` 为珊瑚粉，让渐变更柔，同时不破坏主题体系。
- **7 套主题如何兼容**：所有新增颜色/字号/圆角/阴影一律以 `var(--token)` 引用，不写死 hex；`--on-brand` 恒为白；Vant 变量全部指向既有令牌，随主题自动换值；`system` 主题由 JS 跟随 `prefers-color-scheme` 映射，无独立 CSS 分支。改造后 5 套 `data-theme` 块原样未动，light/system 走 `:root` 与 JS 映射，因此 7 套主题零破坏。

---

## 7. 质量审查结论

- **5 维综合评分：18 / 25**（通过门控）。
- **Anti-Slop 门控全 PASS**：无循环动画、无重阴影堆叠、无 emoji 与线性图标混排、无外部字体/CDN 依赖、无硬编码色值残留。
- **P0 问题：0**；审查提出的 **3 条 P1 + 1 条可选修正已全部落地并复核**：
  1. 首页宫格 11 → 7 + 更多抽屉，入口全保留；
  2. emoji → 线性图标统一；
  3. 商品卡/详情页硬编码色值与字号令牌化、图片淡入与共享元素冲突修复；
  4. （可选）品牌亮端珊瑚粉微调与阴影令牌统一。
- 主理人已复核：改造范围内硬编码色值零残留、`brand-rgb` 零残留、7 套主题块完整、结算栏偏移/共享元素/规格事件全部未动、数据库文件与基线哈希一致。

---

## 8. 构建与产物记录（Phase 5）

```
构建命令：npm run build
构建工具：Vite 6.4.6
转换模块：2754
构建结果：✓ 成功（exit 0），无 error / warning
构建耗时：约 6.5s（Vite 报告 6.02s）
产物目录：dist/   共 210 个文件，约 21 MB
```

**关键产物（本次改动相关）**

| 产物 | 大小（gzip） | 说明 |
|------|-------------|------|
| `dist/index.html` | 1.01 kB (0.46 kB) | 入口 HTML |
| `dist/assets/Home-*.js/.css` | 8.92 kB / 6.09 kB | 首页（宫格 + 更多抽屉） |
| `dist/assets/ProductCard-*.js/.css` | 0.81 kB / 0.99 kB | 商品卡 |
| `dist/assets/ProductDetail-*.js/.css` | 20.80 kB / 7.57 kB | 商品详情 |
| `dist/assets/Cart-*.js/.css` | 3.78 kB / 1.83 kB | 购物车 |
| `dist/assets/Mine-*.js/.css` | 6.14 kB / 2.82 kB | 我的 |
| `dist/assets/vant-*.js/.css` | 102.22 kB / 199.03 kB | Vant 4 运行时 + 样式（令牌覆盖生效） |
| `dist/assets/index-*.css` | 15.39 kB | 全局令牌与 base 样式 |
| 第三方分包 | element-plus / echarts / vue-vendor | 按 `vite.config.js` manualChunks 拆分，未改动 |

> 产物已按第三方库分包，浏览器缓存友好；`dist/` 为构建输出，未纳入 git 提交范围。

---

*本说明对应交付物：`DESIGN.md`（设计系统）+ 7 个源码文件改动。`dist/` 可由 `npm run build` 随时复现。*
