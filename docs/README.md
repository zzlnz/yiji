# 衣集 YIJI · 文档中心

> 最后同步：2026-12-25（已与当前 `frontend/` + `backend/` 代码库全面对齐，无文档漂移）

## 文档导航

| 顺序 | 文档 | 适用场景 |
| --- | --- | --- |
| 1 | [README.md](../README.md) / [README.en.md](../README.en.md) | 项目总览、核心功能、技术栈、目录结构与快速开始 |
| 2 | [SETUP.md](SETUP.md) | macOS / Linux / Windows 全平台环境搭建、MySQL 导入与启停排查 |
| 3 | [DESIGN.md](DESIGN.md) | 「A · 静页 Quiet Editorial」视觉设计系统、色彩令牌、排版与响应式规范 |
| 4 | [tests/README.md](../tests/README.md) | API 验收与 Puppeteer E2E 测试运行方式 |
| 5 | [SECURITY.md](../SECURITY.md) | 安全策略、环境变量红线与生产部署加固清单 |

## 当前事实卡（Single Source of Truth）

| 项目 | 当前值 |
| --- | --- |
| 目录布局 | `frontend/`（Vue 3 前端）、`backend/`（Express 后端）、`tests/`（测试）、`docs/`（文档） |
| 前端技术栈 | Vue 3.5 + Vite 6 + Pinia + Vue Router 4 + Vant 4（C 端）+ Element Plus 2（B 端）+ ECharts 5 + GSAP |
| 后端技术栈 | Express 4 + MySQL 8 (`mysql2`) + JWT + `bcryptjs` + `multer` + `cors` |
| 开发端口 | 前端 `6100`（Vite 代理 `/api`、`/uploads`）、后端 `3030`、MySQL `3306` |
| 前台 / 后台入口 | `http://localhost:6100` / `http://localhost:6100/admin/login` |
| API 健康检查 | `http://localhost:3030/api/health` |
| 数据库脚本 | 纯结构：`backend/sql/schema.sql`；脱敏演示数据：`backend/sql/seed.example.sql`（33 张表） |
| 环境变量模板 | `backend/.env.example`（复制到 `backend/.env`）；`frontend/.env.example`（可选） |
