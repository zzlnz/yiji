# 衣集 YIJI

**服饰垂直电商 · Vue 3 + Express + MySQL 全栈课程项目**

从浏览穿搭、选款加购，到领券结算、支付下单和售后处理，一套可跑通前后台完整链路的服饰商城。

> 最后核对：2026-12-06 · 33 张表、32 张交付截图、API 28/28 与 acceptance 57/57 均对应当前运行版本

界面截图见下方[界面预览](#界面预览)，原图存放在 [`docs/delivery/交付截图/`](docs/delivery/交付截图/)。

---

## 项目简介

衣集 YIJI 是一个面向服饰零售场景的全栈垂直电商，前台采用编辑式杂志排版和低饱和服饰色系，覆盖商品浏览、SKU 选款、购物车、优惠券、结算、支付、订单与售后；后台覆盖商品、订单、营销、内容、用户与客服工作台。

项目当前包含 **40 个服饰商品、28 个分类、6 个品牌、287 个 SKU**，使用 MySQL 作为运行时数据库，Express 同时提供 API 和前端静态托管。

## 功能概览

### C 端商城

- **首页**：编辑式楼层、轮播 Banner、专题、品牌馆、秒杀与推荐商品
- **商品浏览**：分类树、关键词搜索、品牌筛选、价格区间、销量/价格/上新排序
- **商品详情**：主图与细节图、颜色/尺码 SKU 联动、库存与销量、评价、商品问答、收藏
- **购物车与结算**：勾选商品、数量修改、优惠券、收货地址、发票、运费与订单备注
- **支付与订单**：模拟收银台、订单列表/详情、取消订单、确认收货、订单跟踪
- **会员中心**：优惠券、积分、钱包、签到、收藏、浏览足迹、消息通知、在线客服
- **内容与活动**：专题文章、品牌故事、直播间、秒杀、积分商城
- **体验细节**：移动端/桌面端响应式布局、浅色/深色主题、PWA manifest 与 Service Worker

### 后台管理

- **仪表盘**：ECharts 销售趋势、访问统计、订单与商品概览
- **商品与分类**：商品 CRUD、批量操作、SKU 库存、分类树、商品图片
- **交易**：订单管理、发货/物流、退款、售后审批、发票
- **营销**：优惠券、秒杀、Banner、专题、文章
- **用户与内容**：用户管理、评价管理、客服工作台、快捷回复、操作日志
- **权限**：`admin`、`operator`、`service`、`readonly` 四类角色，按模块控制读写权限

## 界面预览

以下截图取自当前运行版本，原图存放在 [`docs/delivery/交付截图/`](docs/delivery/交付截图/)。

### 桌面端

<table>
  <tr>
    <td width="50%"><img src="docs/delivery/交付截图/桌面端/01-首页首屏.png" alt="桌面端首页" /><br /><sub>首页 · 编辑式首屏与商品入口</sub></td>
    <td width="50%"><img src="docs/delivery/交付截图/桌面端/01b-首页商品墙.png" alt="桌面端首页商品墙" /><br /><sub>首页 · 编辑精选商品墙</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/delivery/交付截图/桌面端/11-后台仪表盘.png" alt="后台仪表盘" /><br /><sub>后台 · 今日运营与交易统计</sub></td>
    <td width="50%"><img src="docs/delivery/交付截图/桌面端/13-商品管理.png" alt="后台商品管理" /><br /><sub>后台 · 商品列表与上下架</sub></td>
  </tr>
</table>

### 移动端

<table>
  <tr>
    <td width="33%"><img src="docs/delivery/交付截图/移动端/02-分类.png" alt="移动端分类" /><br /><sub>分类 · 分类树与商品分组</sub></td>
    <td width="33%"><img src="docs/delivery/交付截图/移动端/04-详情选色选码.png" alt="移动端商品详情" /><br /><sub>详情 · 颜色与尺码选择</sub></td>
    <td width="33%"><img src="docs/delivery/交付截图/移动端/05-购物车.png" alt="移动端购物车" /><br /><sub>购物车 · 勾选与数量调整</sub></td>
  </tr>
  <tr>
    <td width="33%"><img src="docs/delivery/交付截图/移动端/06-结算.png" alt="移动端结算" /><br /><sub>结算 · 地址、优惠券与抵扣</sub></td>
    <td width="33%"><img src="docs/delivery/交付截图/移动端/09-我的.png" alt="移动端个人中心" /><br /><sub>我的 · 资产、订单与服务入口</sub></td>
  </tr>
</table>

### 移动端首页整页

<p align="center">
  <img src="docs/delivery/交付截图/移动端/01b-首页整页.png" alt="移动端首页整页" width="36%" />
  <br />
  <sub>首页 · 整页楼层结构（编辑精选 / 本期单品 / 本周榜单 / 造型手记 / 猜你喜欢）</sub>
</p>

## 技术栈

| 层级 | 技术 |
|---|---|
| 前端 | Vue 3.5、Vite 6、Vue Router 4、Pinia 2、Vant 4、Element Plus 2、ECharts 5、GSAP 3、Axios |
| 后端 | Node.js 18+、Express 4、MySQL 8、mysql2、JWT、bcryptjs、multer |
| 测试 | Puppeteer Core + 本机 Google Chrome |
| 工程化 | npm、Bash 一键启动脚本、Vite 手动分包 |

## 快速开始

### 环境要求

- Node.js **18+**（推荐 Node.js 20 LTS）
- MySQL **8.0+**
- npm
- macOS / Linux（`start.sh` 为 Bash 脚本）；Windows 可手动执行下面的命令

### 1. 准备数据库

项目已随仓提供可直接导入的完整演示数据库 SQL（33 表版本，含建库语句与 `analytics_event` 埋点表）：

```bash
# 直接导入当前演示数据（内置 CREATE DATABASE IF NOT EXISTS micro_mall）
mysql --default-character-set=utf8mb4 -uroot -p123456 < server/sql/micro_mall-current.sql
```

完整说明与常见问题请参考 [`docs/delivery/启动说明.md`](docs/delivery/启动说明.md)（Windows 用户请参考 [`docs/delivery/Windows平台运行说明.md`](docs/delivery/Windows平台运行说明.md)）。

> 当前备份是完整的 **33 表**版本：32 张业务表 + 1 张 `analytics_event` 埋点表。旧 32 表备份 `micro-mall-mysql-32tables-20261204-223305.sql` 保留用于历史回滚；`server/sql/migrations/` 下的迁移可把旧库补齐到当前结构，幂等可重复执行。

默认数据库连接为 `127.0.0.1:3306 / root / 123456 / micro_mall`，可在启动前通过环境变量覆盖：

```bash
DB_HOST=127.0.0.1 \
DB_PORT=3306 \
DB_USER=root \
DB_PASSWORD=123456 \
DB_NAME=micro_mall \
./start.sh
```

### 2. 一键启动

```bash
chmod +x start.sh   # 首次执行
./start.sh
```

启动后访问：

| 服务 | 地址 |
|---|---|
| 前台商城 | <http://localhost:5173> |
| 后台管理 | <http://localhost:5173/admin/login> |
| 后端 API | <http://localhost:3000/api> |
| 健康检查 | <http://localhost:3000/api/health> |

常用命令：

```bash
./start.sh status      # 查看服务状态
./start.sh stop        # 停止服务
tail -f .runtime/server.log
tail -f .runtime/vite.log
```

### 3. 生产构建

```bash
cd micro-mall
npm run build
cd ..
./start.sh
```

构建产物位于 `micro-mall/dist/`。后端会自动托管该目录，因此构建完成后也可以只启动后端，通过 <http://localhost:3000> 访问完整系统。

### 手动开发模式

```bash
# 终端 1：后端
cd server
npm install
npm run dev

# 终端 2：前端
cd micro-mall
npm install
npm run dev
```

## 演示账号

所有账号密码均为 `123456`，仅用于课程演示。

| 角色 | 用户名 | 说明 |
|---|---|---|
| 买家 | `test` | 带完整演示数据：地址、钱包、优惠券、8 笔订单、评价、售后与发票 |
| 买家（演示数据） | `demo01`–`demo08` | 带昵称、地址、订单、评价的演示账号 |
| 超级管理员 | `admin` | 后台全部菜单 |
| 运营 | `operator` | 商品、订单、优惠券、分类、售后等 |
| 客服 | `service` | 客服工作台、评价回复、售后审批 |
| 只读运营 | `readonly` | 仪表盘、订单等只读模块 |

重新生成 `test` 的演示数据（会清空并重建该账号的订单、评价、购物车、优惠券、地址、钱包等，不影响 `demo01`–`demo08`）：

```bash
cd server
node scripts/seed/reset-test-demo.mjs
```

后台入口：<http://localhost:5173/admin/login>

## 目录结构

```text
web期末大作业/
├── micro-mall/              # Vue 3 前端应用
│   ├── src/                 # 页面、组件、路由、Pinia store、请求封装
│   ├── public/              # PWA、字体、商品图、音频等运行资源
│   ├── dist/                # 构建产物（后端静态托管）
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/                  # Express + MySQL 后端
│   ├── src/                 # 入口、路由、数据库与工具函数
│   ├── sql/                 # schema.sql（33 表）、micro_mall-current.sql（完整演示 SQL）与 migrations/
│   ├── scripts/seed/        # 当前服饰种子与演示账号脚本
│   ├── scripts/report/      # 报告分析数据导出脚本
│   ├── scripts/legacy/      # 历史 SQLite / 旧商城脚本
│   ├── legacy/sqlite/       # 历史 SQLite 数据，仅回滚参考
│   ├── uploads/             # 本地上传目录
│   └── package.json
├── tests/                   # 测试与报告渲染工程
│   ├── api/                 # API 用例与后端 acceptance 审计
│   ├── e2e/                 # Puppeteer 业务 E2E 与交付截图刷新脚本
│   ├── report/              # 报告图表、架构图与代码图渲染脚本
│   └── README.md            # 测试入口与基线
├── docs/                    # 文档与素材
│   ├── assignment/          # 课程作业原件（docx）
│   ├── delivery/            # 启动说明、Windows 运行说明、测试报告、重构说明
│   │   └── 交付截图/        # 桌面端 17 张、移动端 15 张（共 32 张）
│   ├── design/              # DESIGN.md、首页提案与设计过程
│   └── references/          # 课程要求、过程资料、服饰素材
├── ppt/                     # 9 页网页 PPT 与项目记录
├── report_work/             # 报告主构建脚本、辅助 scripts/ 与图表 HTML 源
├── 答辩提纲.md              # 3 分钟陈述、演示路线与问答
├── 账号密码清单.md          # 前后台与数据库演示账号速查
├── 占智霖202435020352web前端框架技术-期末大作业.docx   # 期末报告
├── artifacts/               # QA 截图、数据库备份、测试结果（gitignore）
├── assets/                  # 高码率音频源文件
├── .runtime/                # 运行日志与 PID（gitignore）
├── start.sh                 # 一键启停脚本
└── README.md
```

> `micro-mall/` 和 `server/` 的应用根目录保持固定：Vite 的 `@` 别名、后端静态托管和数据库图片路径都依赖当前布局，不建议整体搬迁。

## API 约定

- API 前缀：`/api`
- 认证方式：登录后获取 JWT，请求头携带 `Authorization: Bearer <token>`
- 统一响应格式：

```json
{
  "code": 0,
  "message": "ok",
  "data": {}
}
```

主要路由模块位于 `server/src/routes/`：

`auth`、`cart`、`orders`、`addresses`、`coupons`、`reviews`、`messages`、`notifications`、`wallet`、`checkin`、`seckill`、`upload`、`stats`、`media`、`admin`、`analytics`。

数据库共 33 张表（32 张业务表 + 1 张 `analytics_event` 埋点表），核心表包括：

`user`、`product`、`product_sku`、`product_image`、`category`、`cart_item`、`orders`、`order_item`、`coupon`、`review`、`after_sale`、`message_group`、`wallet`、`seckill`、`article`、`topic`、`admin_user`、`admin_log`、`analytics_event`。

## 测试

```bash
cd tests
npm install

# API 用例（会写入少量测试订单/购物车数据）
npm run test:api

# 后端接口全量审计
npm run test:acceptance

# C 端 UI 全链路（需要本机安装 Google Chrome）
npm run test:e2e

# 后台商品页 E2E
npm run test:e2e:admin
```

测试结果和截图写入 `artifacts/test-results/`，完整说明见 [`docs/delivery/测试用例与执行报告.md`](docs/delivery/测试用例与执行报告.md)。

交付版截图由 `tests/e2e/refresh-delivery-shots.mjs` 生成，需要前端 5173、后端 3000 已启动，并会临时写入再清空测试账号购物车：

```bash
cd tests
node e2e/refresh-delivery-shots.mjs
```

最近一次（2026-12-06）实测基线：

- 前端构建：通过（`vite build`）
- API 28 用例：28/28
- 后端 acceptance 57 项：57/57
- C 端 E2E：2/2，已打通到支付页，无页面报错
- 后台 E2E：通过，商品列表正常显示

合计 **88/88**（构建 1 + API 28 + acceptance 57 + E2E 2）。2026-12-04 的 F05、P05、B04 三项失败已修复：SKU 断言改为当前 12 个、readonly 权限口径统一、搜索关键词改为服饰词。

## 文档索引

| 文档 | 内容 |
|---|---|
| [`docs/README.md`](docs/README.md) | 项目文档导航与维护约定 |
| [`docs/delivery/启动说明.md`](docs/delivery/启动说明.md) | MySQL 建库、启动、备份与常见问题 |
| [`docs/delivery/Windows平台运行说明.md`](docs/delivery/Windows平台运行说明.md) | Windows 10/11 环境配置与手动启动完整指南 |
| [`账号密码清单.md`](账号密码清单.md) | 前台买家、后台四角色及数据库演示账号速查 |
| [`docs/delivery/重构说明.md`](docs/delivery/重构说明.md) | 从微商城到衣集的重构记录 |
| [`docs/delivery/测试用例与执行报告.md`](docs/delivery/测试用例与执行报告.md) | API、验收与 E2E 测试明细 |
| [`docs/delivery/交付截图/`](docs/delivery/交付截图/) | 桌面端 17 张、移动端 15 张（共 32 张）交付版截图 |
| [`tests/README.md`](tests/README.md) | 测试脚本入口、依赖与产物位置 |
| [`docs/design/DESIGN.md`](docs/design/DESIGN.md) | 设计系统与视觉规范 |
| [`docs/design/proposals/`](docs/design/proposals/) | 三套首页提案与设计过程 |
| [`docs/references/`](docs/references/) | 课程要求、过程资料与服饰素材 |
| [`docs/assignment/web前端框架技术-期末大作业.docx`](docs/assignment/web前端框架技术-期末大作业.docx) | 课程作业原件 |

## 已知限制

- 支付页为**前端模拟收银台**，不接入真实微信/支付宝支付；物流轨迹同样为演示数据。
- 演示账号、商品、订单和评价均为课程展示数据，请勿直接用于生产环境。
- `tests/` 的 E2E 依赖本机 Google Chrome；如浏览器路径不同，请修改测试脚本中的 `executablePath`。
- 历史 SQLite 文件仅作回滚参考，当前运行时只使用 MySQL。
- 数据库备份和 QA 截图位于 `artifacts/`，该目录已加入 `.gitignore`，不会随 Git 提交。

---

课程项目 · Web 前端框架技术 · 2026
