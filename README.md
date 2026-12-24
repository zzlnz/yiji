<div align="center">

# 衣集 · YIJI

**服饰垂直领域全栈电商 Web 应用（Vue 3 + Express + MySQL）**

[简体中文](README.md) | [English](README.en.md)

</div>

---

## 项目简介

**衣集（YIJI）** 是一套面向服饰垂直领域的全栈电商系统，采用「A · 静页 Quiet Editorial」暖纸编辑感视觉体系，完整涵盖 **C 端响应式商城（移动端 + 桌面端自适应）** 与 **B 端多角色管理后台**。

### 核心功能（已实现）

- **C 端商城（`frontend/` · Vant 4 + 自定义编辑感设计系统）**
  - **浏览与检索**：首页编辑感橱窗、分类树导航、多维筛选（分类、品牌、价格区间、库存、排序）、关键词搜索、专题与文章浏览。
  - **商品与 SKU**：商品多图画廊、色卡与尺码联动 SKU 选择、商品问答、用户评价、收藏夹与浏览足迹、Canvas 分享海报。
  - **交易与履约**：购物车、收货地址管理、优惠券领取与核销、限时秒杀、积分/钱包余额、下单结算、模拟支付、订单状态机（待付款 / 待发货 / 待收货 / 待评价 / 已完成 / 已取消 / 售后中）与售后服务。
  - **互动与体验**：每日签到、站内消息通知、在线客服聊天、7 套主题皮肤切换（含深色模式）、移动端/桌面端全响应式布局。
- **B 端管理后台（`frontend/` · Element Plus 2 + ECharts 5）**
  - **多角色 RBAC 鉴权**：支持 `admin`（超级管理员）、`operator`（运营）、`service`（客服）、`readonly`（只读）四类角色细粒度接口与菜单控制。
  - **核心业务管理**：经营数据看板（ECharts 可视化 + CSV 导出）、商品与 SKU 管理、分类管理、订单发货与关闭、售后审批、发票管理、优惠券与秒杀配置、评价审核、轮播/专题/文章管理、站内媒体素材库、客服工作台、用户管理与操作日志审计。
- **后端服务（`backend/` · Express 4 + MySQL 8）**
  - RESTful API、双端 JWT 认证（访问令牌 + 刷新令牌）、`bcryptjs` 密码哈希、参数化 SQL 查询防注入、基于 `multer` 的图片上传（扩展名白名单与大小限制）、访问埋点统计，以及前端 `dist/` 单进程静态托管能力。

---

## 技术栈

| 层级 | 技术选型 |
| --- | --- |
| **前端** | Vue 3.5、Vite 6、Vue Router 4、Pinia、Axios、Vant 4、Element Plus 2、ECharts 5、GSAP |
| **后端** | Node.js（ESM）、Express 4、`mysql2`、`jsonwebtoken`、`bcryptjs`、`multer`、`cors` |
| **数据库** | MySQL 8.0+（33 张表，UTF8MB4） |
| **测试与工程化** | Node API 验收套件、Puppeteer E2E、GitHub Actions CI、Gitleaks、Dependabot |

---

## 目录结构

```text
yiji/
├── frontend/                   # Vue 3 + Vite 6 前端（C 端商城 + B 端后台）
│   ├── public/images/fashion/  # 服饰商品、Banner 与专题示例图片
│   ├── src/
│   │   ├── api/                # Axios 封装与接口定义
│   │   ├── components/         # 通用组件与后台组件
│   │   ├── router/             # 路由与双端权限守卫
│   │   ├── stores/             # Pinia 状态管理
│   │   ├── styles/             # Quiet Editorial 视觉令牌与主题样式
│   │   ├── utils/              # DOMParser 白名单 XSS 清洗、海报、CSV 导出等
│   │   └── views/              # shop/（C 端页面）与 admin/（B 端页面）
│   ├── .env.example            # 前端可选环境变量示例
│   ├── vite.config.js          # 端口 6100，代理 /api 与 /uploads 到 3030
│   └── package.json
├── backend/                    # Express 4 + MySQL 8 后端服务
│   ├── sql/
│   │   ├── schema.sql          # 纯建表结构（33 张表）
│   │   ├── seed.example.sql    # 彻底脱敏的虚构演示数据库初始化脚本
│   │   └── migrations/         # 增量幂等 SQL 迁移脚本
│   ├── scripts/seed/           # 服饰内容与演示用户种子脚本
│   ├── src/
│   │   ├── middleware/         # JWT 认证与角色权限中间件
│   │   ├── routes/             # 业务路由模块
│   │   ├── utils/              # SKU、钱包、时区与敏感词工具
│   │   ├── config.js           # 环境变量加载与生产强校验
│   │   ├── db.js               # MySQL 连接池（东八区 / 可选 TLS）
│   │   └── index.js            # Express 入口与前端静态托管
│   ├── uploads/.gitkeep        # 用户上传目录（运行时上传文件不入库）
│   ├── .env.example            # 后端环境变量模板
│   └── package.json
├── tests/                      # API 验收与 Puppeteer E2E 测试套件
├── docs/                       # 文档中心（SETUP.md、DESIGN.md）
├── .github/                    # GitHub Actions CI、Dependabot 与 Issue/PR 模板
├── start.sh                    # macOS / Linux 一键启停脚本
├── SECURITY.md                 # 安全策略与生产部署加固指南
├── CONTRIBUTING.md             # 贡献指南
├── CHANGELOG.md                # 版本变更记录
└── LICENSE                     # MIT License
```

---

## 快速开始

详细跨平台（含 Windows 10/11）步骤与故障排查请参阅 [docs/SETUP.md](docs/SETUP.md)。

### 1. 环境要求

- **Node.js** >= 18.11（推荐 20 LTS / 22 LTS）
- **MySQL** >= 8.0（推荐 8.4 LTS）

### 2. 配置后端环境变量

```bash
cp backend/.env.example backend/.env
```

按本机实际 MySQL 账号修改 `backend/.env` 中的 `DB_HOST`、`DB_USER`、`DB_PASSWORD` 与 `JWT_SECRET`。

### 3. 初始化数据库

```bash
# 导入建表结构 + 脱敏演示数据（默认创建 micro_mall 库）
mysql --default-character-set=utf8mb4 -u root -p < backend/sql/seed.example.sql
```

### 4. 启动前后端服务

- **方式一：macOS / Linux 一键启动**
  ```bash
  chmod +x start.sh
  ./start.sh
  ```
- **方式二：手动双终端启动（跨平台 / Windows 推荐）**
  ```bash
  # 终端 1：后端（http://localhost:3030）
  cd backend && npm install && npm run dev

  # 终端 2：前端（http://localhost:6100）
  cd frontend && npm install && npm run dev
  ```

启动后访问：
- C 端商城：`http://localhost:6100`
- 管理后台：`http://localhost:6100/admin/login`
- 健康检查：`http://localhost:3030/api/health`

---

## 构建与测试

```bash
# 前端生产构建（产物位于 frontend/dist，已被 .gitignore 忽略）
cd frontend && npm run build

# 后端语法校验
cd backend && npm run check

# API 与 E2E 测试（需先启动本地前后端与 MySQL，详见 tests/README.md）
cd tests && npm install
npm run test:api
npm run test:acceptance
```

---

## 数据、素材与安全声明

- **无真实隐私数据**：本仓库不包含任何真实用户、手机号、收货地址、真实订单或真实凭证；`backend/sql/seed.example.sql` 中的所有账号与订单均为虚构测试数据。
- **第三方与素材许可边界**：本项目原创源码基于 **MIT License** 开源。第三方 npm 依赖遵循其各自原有开源协议；`frontend/public/images/fashion/` 中的示例服饰图片仅用于项目功能演示；仓库已移除受版权保护的音频文件（如需本地体验背景音乐，请自行将合法音频放入 `frontend/public/audio/cloud-dance.mp3`）。
- **安全提醒**：本项目支付流程为本地模拟支付，未接入真实资金通道。如需部署到公网环境，请务必阅读 [SECURITY.md](SECURITY.md)，替换所有默认演示口令、配置高强度 `JWT_SECRET` 与 `CORS_ORIGIN` 白名单。

## 已知限制与后续计划

- 支付与物流轨迹当前为本地模拟状态流转，未对接真实微信/支付宝商户网关。
- 后台图表依赖 `echarts@5.x`（升级至 v6 属于破坏性大版本变更，已通过 Dependabot 持续跟踪）。
- 后续计划补充 Docker Compose 一键编排与单元测试覆盖率。

## 开源协议

本项目原创代码采用 [MIT License](LICENSE) 开源。
