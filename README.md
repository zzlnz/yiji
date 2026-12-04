# 衣集 YIJI

**服饰垂直电商 · Vue 3 + Express + MySQL 全栈课程项目**

从浏览穿搭、选款加购，到领券结算、支付下单和售后处理，一套可跑通前后台完整链路的服饰商城。

<p align="center">
  <img src="docs/delivery/交付截图/桌面端/01-首页.png" alt="衣集桌面端首页" width="68%" />
  <img src="docs/delivery/交付截图/移动端/01-首页-整页.png" alt="衣集移动端首页" width="25%" />
</p>

> 当前版本截图。更多桌面端、移动端和后台截图见 [`docs/delivery/交付截图/`](docs/delivery/交付截图/)。

---

## 项目简介

衣集 YIJI 是一个面向服饰零售场景的全栈微商城，前台采用编辑式杂志排版和低饱和服饰色系，覆盖商品浏览、SKU 选款、购物车、优惠券、结算、支付、订单与售后；后台覆盖商品、订单、营销、内容、用户与客服工作台。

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

当前工作区带有 MySQL 备份，可直接导入：

```bash
# 建库（如尚未创建）
mysql -uroot -p123456 -e "CREATE DATABASE IF NOT EXISTS micro_mall DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 导入当前演示数据（32 表版本）
mysql -uroot -p123456 micro_mall < artifacts/backups/server-backup/micro-mall-mysql-32tables-20261204-223305.sql
```

如果备份文件不存在，请参考 [`docs/delivery/启动说明.md`](docs/delivery/启动说明.md) 完成建库和数据导入。

> 当前备份已包含 `admin_log`，是完整的 32 表版本。`server/sql/migrations/20261204-add-admin-log.sql` 用于把旧 31 表库补齐到当前结构，幂等可重复执行。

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
| 买家 | `test` | 前台下单、收藏、购物车 |
| 买家（演示数据） | `demo01`–`demo08` | 带昵称、地址、订单、评价的演示账号 |
| 超级管理员 | `admin` | 后台全部菜单 |
| 运营 | `operator` | 商品、订单、优惠券、分类、售后等 |
| 客服 | `service` | 客服工作台、评价回复、售后审批 |
| 只读运营 | `readonly` | 仪表盘、订单等只读模块 |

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
│   ├── sql/schema.sql       # MySQL 表结构（32 张表）
│   ├── sql/migrations/      # 幂等增量迁移（admin_log 等）
│   ├── scripts/seed/        # 当前服饰种子与演示账号脚本
│   ├── scripts/legacy/      # 历史 SQLite / 旧商城脚本
│   ├── legacy/sqlite/       # 历史 SQLite 数据，仅回滚参考
│   ├── uploads/             # 本地上传目录
│   └── package.json
├── tests/                   # API、后端审计与 E2E 测试
├── docs/                    # 设计、交付、参考资料、作业原件
├── artifacts/               # 截图、备份、测试结果（gitignore）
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

`auth`、`cart`、`orders`、`addresses`、`coupons`、`reviews`、`messages`、`notifications`、`wallet`、`checkin`、`seckill`、`upload`、`stats`、`media`、`admin`。

数据库共 32 张表，核心表包括：

`user`、`product`、`product_sku`、`product_image`、`category`、`cart_item`、`orders`、`order_item`、`coupon`、`review`、`after_sale`、`message_group`、`wallet`、`seckill`、`article`、`topic`、`admin_user`、`admin_log`。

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

最近一次目录整理后的实测基线：

- 前端构建：通过
- API 28 用例：27/28
- 后端 acceptance 57 项：55/57
- C 端 E2E：已打通到支付页，无页面报错
- 后台 E2E：通过，商品列表正常显示

F05、P05、B04 属于测试断言或权限口径与当前数据不一致，不是目录移动或构建路径导致的回归，详见测试报告。

## 文档索引

| 文档 | 内容 |
|---|---|
| [`docs/README.md`](docs/README.md) | 项目文档导航与维护约定 |
| [`docs/delivery/启动说明.md`](docs/delivery/启动说明.md) | MySQL 建库、启动、备份与常见问题 |
| [`docs/delivery/重构说明.md`](docs/delivery/重构说明.md) | 从微商城到衣集的重构记录 |
| [`docs/delivery/测试用例与执行报告.md`](docs/delivery/测试用例与执行报告.md) | API、验收与 E2E 测试明细 |
| [`docs/design/DESIGN.md`](docs/design/DESIGN.md) | 设计系统与视觉规范 |
| [`docs/design/proposals/`](docs/design/proposals/) | 三套首页提案与设计过程 |
| [`docs/references/参考资料/`](docs/references/参考资料/) | 课程要求、过程资料与服饰素材 |
| [`docs/assignment/web前端框架技术-期末大作业.docx`](docs/assignment/web前端框架技术-期末大作业.docx) | 课程作业原件 |

## 已知限制

- 支付页为**前端模拟收银台**，不接入真实微信/支付宝支付；物流轨迹同样为演示数据。
- 演示账号、商品、订单和评价均为课程展示数据，请勿直接用于生产环境。
- `tests/` 的 E2E 依赖本机 Google Chrome；如浏览器路径不同，请修改测试脚本中的 `executablePath`。
- 历史 SQLite 文件仅作回滚参考，当前运行时只使用 MySQL。
- 数据库备份和 QA 截图位于 `artifacts/`，该目录已加入 `.gitignore`，不会随 Git 提交。

---

课程项目 · Web 前端框架技术 · 2026
