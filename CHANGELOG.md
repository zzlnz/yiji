# 更新日志 · Changelog

本项目版本号遵循 [Semantic Versioning](https://semver.org/) 规范。

## [0.1.0] - 2026-12-25

### 新增 (Added)
- 规范化全栈工程目录：`frontend/`（Vue 3 + Vite 6）、`backend/`（Express 4 + MySQL 8）、`tests/`、`docs/`。
- 新增 `backend/.env.example` 与 `frontend/.env.example` 环境变量配置模板，支持自动加载 `backend/.env`。
- 新增彻底脱敏的演示数据库初始化脚本 `backend/sql/seed.example.sql`，配合纯建表脚本 `backend/sql/schema.sql` 与幂等迁移脚本 `backend/sql/migrations/`。
- 新增中英双语文档（`README.md` / `README.en.md`）、统一跨平台启动指南（`docs/SETUP.md`）、`LICENSE`（MIT）、`SECURITY.md` 与 `CONTRIBUTING.md`。
- 新增 GitHub Actions CI 流水线（前端构建、后端语法全量校验、依赖安全审计、Gitleaks 密钥扫描）、Dependabot 依赖更新配置及 Issue/PR 模板。

### 安全与加固 (Security)
- 生产环境（`NODE_ENV=production`）强制校验 `JWT_SECRET` 与 `DB_PASSWORD`，杜绝静默回退到弱默认值。
- 后端支持 `CORS_ORIGIN` 环境变量白名单与 `DEFAULT_RESET_PASSWORD` 环境变量配置。
- 鉴权中间件拒绝将 refresh token 用作访问令牌，并实时校验用户启用状态与后台角色。
- 前端富文本清洗升级为基于 `DOMParser` 的白名单过滤（防御 XSS 绕过）。
- 清理历史提交中的个人隐私数据、非开源文档、版权受限音频及大体积产物，统一使用无隐私泄露 Git 提交邮箱。

### 变更 (Changed)
- 前后端开发端口统一对齐为：前端 `6100`、后端 `3030`。
- `start.sh` 与测试套件全面同步至 `frontend/`、`backend/` 及环境变量驱动配置。
- 精简 `docs/` 目录，消除旧端口、旧路径与旧数据口径导致的文档漂移。
