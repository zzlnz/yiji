# 衣集 YIJI · 安装与启动指南（macOS / Linux / Windows）

> 本文档已与当前代码库同步：目录为 `frontend/` + `backend/`，默认开发端口为前端 `6100`、后端 `3030`、MySQL `3306`。

## 一、环境要求

| 组件 | 最低版本 | 推荐版本 | 检查命令 |
| --- | --- | --- | --- |
| Node.js | 18.11+（支持 `node --watch`） | 20 LTS / 22 LTS | `node -v` |
| npm | 9+ | 10+ | `npm -v` |
| MySQL | 8.0+ | 8.4 LTS | `mysql --version` |

项目全部依赖为纯 JavaScript/ESM，Windows 平台**无需**安装 Visual Studio Build Tools。

## 二、配置环境变量

在项目根目录复制后端环境变量模板，并按本机 MySQL 实际情况填写：

```bash
# macOS / Linux
cp backend/.env.example backend/.env

# Windows (cmd)
copy backend\.env.example backend\.env
```

编辑 `backend/.env`：

```ini
NODE_ENV=development
PORT=3030
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=micro_mall
DB_SSL=0
JWT_SECRET=replace_with_a_strong_random_secret
CORS_ORIGIN=
```

> **安全提醒**：`backend/.env` 已被 `.gitignore` 忽略，切勿将其提交到 Git 仓库。生产环境（`NODE_ENV=production`）下，`JWT_SECRET` 与 `DB_PASSWORD` 为必填项。

## 三、初始化 MySQL 数据库

1. 确保本地 MySQL 服务已启动：
   - macOS（Homebrew）：`brew services start mysql@8.4`
   - Windows：在「服务」中确认 `MySQL80` / `MySQL84` 为正在运行
2. 导入脱敏演示数据库（内置建库语句、33 张表、40 个服饰商品及虚构演示数据）：

```bash
# macOS / Linux
mysql --default-character-set=utf8mb4 -u root -p < backend/sql/seed.example.sql

# Windows (cmd)
mysql --default-character-set=utf8mb4 -u root -p < backend\sql\seed.example.sql
```

如果你只需要空表结构（不含演示数据），请先手工建库再导入纯建表脚本：

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS micro_mall DEFAULT CHARSET utf8mb4;"
mysql --default-character-set=utf8mb4 -u root -p micro_mall < backend/sql/schema.sql
```

## 四、安装依赖与启动服务

### 方式 A：macOS / Linux 一键启动

```bash
chmod +x start.sh
./start.sh          # 自动读取 backend/.env → 安装依赖 → 后台启动前后端
./start.sh status   # 查看服务状态与 /api/health
./start.sh logs     # 查看前后端运行日志
./start.sh stop     # 停止服务
```

### 方式 B：跨平台双终端启动（推荐 Windows 使用）

终端 1（启动后端，端口 `3030`）：

```bash
cd backend
npm install
npm run dev
```

终端 2（启动前端，端口 `6100`）：

```bash
cd frontend
npm install
npm run dev
```

启动完成后访问：
- 前台商城：<http://localhost:6100>
- 管理后台：<http://localhost:6100/admin/login>
- 后端健康检查：<http://localhost:3030/api/health>

### 方式 C：生产构建与单进程托管

后端 `backend/src/index.js` 会自动探测并静态托管 `frontend/dist`。执行前端打包后，只需运行后端即可同时提供前端页面与 API：

```bash
cd frontend && npm run build
cd ../backend && NODE_ENV=production npm start
```

访问地址为 `http://localhost:3030`（或你配置的 `PORT`）。

## 五、演示说明与常见问题

1. **演示数据说明**：`backend/sql/seed.example.sql` 中的全部用户、地址与订单均为虚构测试数据，演示账号可在登录页提示中查看（切勿在公网生产环境保留默认演示账号）。
2. **背景音乐说明**：为遵守开源版权合规要求，仓库不包含受版权保护的音频文件。如需体验前台音乐开关，可自行将合法音频放置到 `frontend/public/audio/cloud-dance.mp3`。
3. **端口占用排查**：
   - macOS / Linux：`lsof -i :3030` / `lsof -i :6100`
   - Windows：`netstat -ano | findstr :3030`
4. **Windows 中文路径问题**：建议将项目放置在不含中文与空格的路径（如 `D:\yiji`），避免 MySQL 命令行解析路径异常。
