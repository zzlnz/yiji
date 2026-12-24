# 贡献指南 · Contributing

感谢你对 **衣集（YIJI）** 的关注与贡献！

## 本地开发流程

1. Fork 本仓库并克隆到本地：
   ```bash
   git clone https://github.com/zzlnz/yiji.git
   cd yiji
   ```
2. 按 [docs/SETUP.md](docs/SETUP.md) 配置 `backend/.env` 并初始化 MySQL 数据库。
3. 安装依赖并启动前后端开发服务：
   ```bash
   cd backend && npm install && npm run dev
   cd ../frontend && npm install && npm run dev
   ```

## 提交规范

请使用清晰的 [Conventional Commits](https://www.conventionalcommits.org/) 格式：

- `feat:` 新增功能
- `fix:` 修复缺陷
- `docs:` 文档更新
- `refactor:` 代码重构（不改变外部行为）
- `security:` 安全修复与加固
- `chore:` 构建、脚本、依赖或工程配置调整
- `ci:` CI/CD 流水线调整

## 提交前自查

- [ ] 前端构建通过：`cd frontend && npm run build`
- [ ] 后端语法校验通过：`cd backend && npm run check`
- [ ] 确认未提交 `.env`、数据库密码、真实个人数据、大文件或 `node_modules/`
- [ ] 如有端口、目录或接口变动，已同步更新 `README.md`、`README.en.md` 与 `docs/` 防止文档漂移
