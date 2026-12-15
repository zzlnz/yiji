# 衣集 YIJI · Windows 平台运行说明

> 适用系统：Windows 10 / 11（64 位）
> 对应代码：2026-12-06 基线（33 张表 / 40 个在售商品 / 287 个 SKU）
> 通用事实（端口、账号、环境变量）以 [`启动说明.md`](启动说明.md) 为准；本文只写 Windows 上的操作方式与差异。

本文所有命令以项目位于 `D:\yiji` 为例；你的实际目录不同时，把命令中的盘符和路径一并替换。

## 一、最短路径

机器上已经装好 Node.js 18.11+ 和 MySQL 8 时，只需五步。

1. 把项目放到 `D:\yiji`（路径尽量不含中文和空格，原因见 2.1）。
2. 在项目根目录导入数据库：

```bat
cd /d D:\yiji
mysql --default-character-set=utf8mb4 -uroot -p123456 < server\sql\micro_mall-current.sql
```

3. 安装前后端依赖：

```bat
cd /d D:\yiji\server
npm install

cd /d D:\yiji\micro-mall
npm install
```

4. 开两个命令提示符窗口，分别启动后端和前端。

窗口 1（后端）：

```bat
cd /d D:\yiji\server
npm run dev
```

窗口 2（前端）：

```bat
cd /d D:\yiji\micro-mall
npm run dev
```

5. 浏览器打开 <http://localhost:5173>，后台入口 <http://localhost:5173/admin/login>。

下面是每一步的完整说明、验证方法和常见故障处理。

## 二、环境要求

| 组件 | 最低要求 | 推荐 | 检查命令 |
|---|---|---|---|
| 操作系统 | Windows 10 64 位 | Windows 11 | `winver` |
| Node.js | 18.11 | 20 LTS / 22 LTS | `node -v` |
| npm | 随 Node 安装 | 9 以上 | `npm -v` |
| MySQL | 8.0 | 8.4 LTS | `mysql --version` |
| 浏览器 | 近两年的 Edge / Chrome | Chrome | — |
| 空闲端口 | 3000、5173、3306 | — | `netstat -ano`（配合 `findstr`） |

说明：

- 项目依赖中没有需要本地编译的 C++ 模块，**不需要安装 Visual Studio Build Tools**。
- 后端监听 `3000`，Vite 开发服务器监听 `5173`，MySQL 默认 `3306`。三个端口都不能被其他程序占用。
- 如果只在 Windows 上答辩演示，安装 Node.js + MySQL 两项运行时即可。

## 三、准备项目

### 3.1 放置路径

- 拿到的是压缩包时，解压到 `D:\yiji` 这类短路径；拿到的是 Git 仓库时，`git clone` 到同样位置。
- 不要放在 `C:\Program Files`、`C:\Windows` 等受保护目录，否则上传文件和写日志可能因权限失败。
- 尽量避开含中文、空格、`&` 的路径。Node 和 npm 通常能处理，但 MySQL 客户端的 `source` 命令对中文路径兼容性较差，排错成本高。
- 如果保留中文目录名，`cd` 时给路径加双引号，例如 `cd /d "E:\web期末大作业"`；能改成英文短路径时优先改。

解压后确认以下三个位置存在：

```text
D:\yiji\
├── server\src\index.js
├── server\sql\micro_mall-current.sql
└── micro-mall\package.json
```

### 3.2 数据库文件用哪一份

| 文件 | 是否随 Git 交付 | 用途 |
|---|---|---|
| `server\sql\micro_mall-current.sql` | 是 | **Windows 首选**。33 张表、40 个商品、287 个 SKU，含演示账号与订单数据 |
| `artifacts\backups\server-backup\micro_mall-before-seed-time-20261206-231729.sql` | 否（`artifacts\` 已被 gitignore） | 本机完整备份，内容与上一份同一基线；只有拿到含 `artifacts\` 的完整压缩包时才存在 |
| `server\sql\schema.sql` | 是 | 只有表结构，没有商品和账号数据，不能直接用于演示登录 |

`micro_mall-current.sql` 约 1.5 MB，是当前可直接重建演示环境的完整 SQL。

### 3.3 不要直接运行 start.sh

根目录的 `start.sh` 是 Bash 脚本，内部使用 `nohup`、`pkill`、`kill -0` 等命令，Windows 的 cmd 和 PowerShell 都不能执行。双击它通常只会被编辑器打开，或者窗口一闪而过，这不是脚本损坏。

Windows 请按本文的“两个终端”方式手动启动；确有需要时可在 WSL2 中运行 `start.sh`，但那需要把 Node 和 MySQL 也装进 WSL，课程演示没有必要。

## 四、安装 Node.js

1. 打开 <https://nodejs.org>，下载 LTS 版本的 Windows Installer（`.msi`）。
2. 安装时保持默认选项，确认勾选 `Add to PATH`。
3. 安装完成后**新开**一个命令提示符，执行：

```bat
node -v
npm -v
```

应分别输出版本号，Node 不低于 `v18.11`（`npm run dev` 使用的 `node --watch` 从该版本开始支持）。

如果使用 nvm-windows 管理版本，先执行：

```bat
nvm install 20
nvm use 20
```

国内网络下 npm 安装较慢时，可切换镜像：

```bat
npm config set registry https://registry.npmmirror.com
npm config get registry
```

## 五、安装并启动 MySQL

### 5.1 安装 MySQL Server

1. 从 MySQL 官网下载 **MySQL Installer for Windows**（Community 版）。
2. 选择 `Server only` 或自定义安装中的 `MySQL Server 8.0 / 8.4`。
3. 配置向导中保持以下设置：
   - Config Type：`Development Computer`
   - TCP Port：`3306`
   - Authentication Method：默认的强密码加密即可
   - Root Password：课程演示建议设为 `123456`，与项目默认配置一致；设为其他密码时，后面必须通过 `DB_PASSWORD` 传入
   - Windows Service：勾选开机自启，服务名通常为 `MySQL80`（8.0）或 `MySQL84`（8.4）
4. 一路执行到 `Apply Configuration` 完成。

如果机器上已有 phpStudy、XAMPP、Laragon 自带的 MySQL，只要版本是 **8.0 及以上**、端口为 `3306`、知道 root 密码，可以直接复用，不必重复安装。MySQL 5.7 未在本项目验证，不建议使用。

### 5.2 启动服务并验证

安装完成后 MySQL 通常已自动启动。以管理员身份打开 cmd 验证：

```bat
net start MySQL80
```

服务名以 `services.msc` 中显示的为准；提示“服务名无效”时不要反复重试，先在服务列表里确认名称。

连接测试：

```bat
mysql -uroot -p123456 -e "SELECT VERSION();"
```

能输出 `8.x` 版本号即正常。

### 5.3 把 mysql 加入 PATH

如果提示 `'mysql' 不是内部或外部命令`，说明 MySQL 的 `bin` 目录不在 PATH 中。MySQL Installer 默认不一定勾选加入 PATH。

1. `Win + R` 输入 `sysdm.cpl`，打开“系统属性 → 高级 → 环境变量”。
2. 在“系统变量”中选中 `Path`，点击“编辑 → 新建”。
3. 填入实际安装目录，例如：

```text
C:\Program Files\MySQL\MySQL Server 8.0\bin
```

8.4 版本则是：

```text
C:\Program Files\MySQL\MySQL Server 8.4\bin
```

4. 逐级确定后，**关闭并重新打开** cmd，再执行 `mysql --version`。

不想改 PATH 时，也可以在命令中写完整路径：

```bat
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" --version
```

## 六、导入数据库

### 6.1 用 cmd 一条命令导入（推荐）

打开 cmd，进入项目根目录后执行：

```bat
cd /d D:\yiji
mysql --default-character-set=utf8mb4 -uroot -p123456 < server\sql\micro_mall-current.sql
```

说明：

- 该 SQL 文件内部已经包含 `CREATE DATABASE IF NOT EXISTS micro_mall` 和 `USE micro_mall`，**不需要提前手动建库**。
- `--default-character-set=utf8mb4` 用于避免中文商品名、分类名导入后乱码。
- 导入过程没有进度条，1.5 MB 的文件通常几秒到十几秒完成；命令返回即表示结束。
- 如果出现 `Using a password on the command line interface can be insecure`，这只是密码明文写在命令里的安全提示，不影响导入。
- root 密码不是 `123456` 时，把 `-p123456` 改成 `-p`，按提示输入密码；后续启动时还要设置 `DB_PASSWORD`（见第九节）。

如果 mysql 不在 PATH 中，用完整路径：

```bat
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" --default-character-set=utf8mb4 -uroot -p123456 < server\sql\micro_mall-current.sql
```

### 6.2 PowerShell 中的写法

PowerShell 不支持 cmd 的 `<` 输入重定向，直接粘贴上面的命令会报语法错误。两种可行写法：

```powershell
cmd /c "mysql --default-character-set=utf8mb4 -uroot -p123456 < server\sql\micro_mall-current.sql"
```

或进入 MySQL 命令行客户端后执行 `source`（路径用正斜杠）：

```text
mysql -uroot -p123456
source D:/yiji/server/sql/micro_mall-current.sql
```

不要使用 `Get-Content ... | mysql`：Windows PowerShell 5.1 的管道会按 UTF-16 转码，中文数据容易损坏。

### 6.3 图形化工具导入

使用 MySQL Workbench、Navicat、DBeaver 等工具时，选择“运行 SQL 文件 / Execute SQL Script”，字符集选 `utf8mb4`，执行 `server\sql\micro_mall-current.sql` 即可。文件较大时不要用“逐条执行”模式。

### 6.4 验证导入结果

```bat
mysql -uroot -p123456 -e "USE micro_mall; SHOW TABLES;"
mysql -uroot -p123456 -e "USE micro_mall; SELECT COUNT(*) AS products FROM product; SELECT COUNT(*) AS skus FROM product_sku;"
```

预期结果：

- `SHOW TABLES` 返回 **33 张表**（32 张业务表 + 1 张 `analytics_event` 埋点表）
- `products` = **40**
- `skus` = **287**

数量对不上时，先确认导入的是 `server\sql\micro_mall-current.sql`，而不是只有结构的 `schema.sql` 或旧版 31/32 表备份。

### 6.5 注意事项

- SQL 文件包含 `DROP TABLE IF EXISTS`，**重复导入会覆盖 `micro_mall` 库中的现有数据**。库里有需要保留的数据时，先备份（见第十五节）。
- 如果使用旧的 32 表备份恢复，需要补执行埋点表迁移：

```bat
mysql -uroot -p123456 micro_mall < server\sql\migrations\20261206-add-analytics-event.sql
```

- 旧 31 表备份还要先执行 `20261204-add-admin-log.sql`。当前 `micro_mall-current.sql` 已是 33 表，不需要迁移。

## 七、安装项目依赖

在项目根目录分别进入两个子项目安装：

```bat
cd /d D:\yiji\server
npm install

cd /d D:\yiji\micro-mall
npm install
```

说明：

- `cd /d` 用于跨盘符切换目录；如果项目就在当前盘，可省略 `/d`。
- 首次安装通常需要 1–5 分钟，取决于网络。
- `node_modules` 已被 gitignore，不会随项目交付；**每台新机器都要执行一次**。
- 不要在项目根目录执行 `npm install`，根目录没有 `package.json`。
- 安装完成后，`server\node_modules` 和 `micro-mall\node_modules` 两个目录都应存在。

## 八、启动项目

### 8.1 开发模式（推荐用于调试和演示）

需要两个独立的命令提示符窗口，且都要保持在打开状态；关闭窗口等于停止服务。

**窗口 1：启动后端**

```bat
cd /d D:\yiji\server
npm run dev
```

启动成功后输出：

```text
[server] http://0.0.0.0:3000
```

`npm run dev` 实际执行 `node --watch src/index.js`，修改后端代码会自动重启。

验证后端：浏览器打开 <http://localhost:3000/api/health>，应返回：

```json
{"code":0,"message":"ok","data":{"service":"micro-mall-server","time":"..."}}
```

注意：健康检查不查数据库，即使 MySQL 没连上它也会返回成功；真正的数据库问题会在商品、登录等接口上报错。

**窗口 2：启动前端**

```bat
cd /d D:\yiji\micro-mall
npm run dev
```

启动成功后输出类似：

```text
VITE v6.x  ready in xxx ms
➜  Local:   http://localhost:5173/
```

首次启动时 Windows Defender 防火墙可能弹窗，勾选“专用网络”并允许访问即可；只在本机用 `localhost` 访问时拒绝也不影响，但手机或局域网访问会被拦截。

如果 5173 已被其他程序占用，Vite 会自动改用 5174 并在终端打印实际地址，以窗口输出为准。

**访问地址：**

| 服务 | 地址 |
|---|---|
| 前台商城 | <http://localhost:5173> |
| 后台管理 | <http://localhost:5173/admin/login> |
| 后端 API | <http://localhost:3000/api> |
| 健康检查 | <http://localhost:3000/api/health> |

如果之前执行过 `npm run build`，后端也会在 3000 端口托管一份 `micro-mall\dist`，这不影响 5173 的开发模式，两边可以同时访问。

### 8.2 生产模式（单进程，适合答辩演示）

只启动一个后端进程，由 Express 同时提供 API 和构建后的前端，桌面更干净，也不受 Vite 热更新影响。

```bat
cd /d D:\yiji\micro-mall
npm run build
```

构建成功后产物在 `micro-mall\dist`。接着启动后端：

```bat
cd /d D:\yiji\server
node src\index.js
```

访问 <http://localhost:3000>，后台为 <http://localhost:3000/admin/login>。

说明：

- 后端启动日志中会出现 `[server] 前端静态托管: ...\micro-mall\dist`；没有这一行且提示“未找到前端 dist”，说明构建没成功或目录不对。
- `dist` 已被 gitignore，**从 Git 克隆的代码不包含构建产物**，必须在当前 Windows 机器上先执行 `npm run build`。
- 生产模式启动前先停掉开发模式的后端，否则 3000 端口会被占用。

## 九、环境变量

数据库密码、端口与本机默认值不一致时，用环境变量覆盖，不要直接修改 `server\src\config.js`。

| 变量 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `3000` | 后端端口 |
| `DB_HOST` | `127.0.0.1` | MySQL 主机 |
| `DB_PORT` | `3306` | MySQL 端口 |
| `DB_USER` | `root` | MySQL 用户 |
| `DB_PASSWORD` | `123456` | MySQL 密码 |
| `DB_NAME` | `micro_mall` | 数据库名 |
| `DB_SSL` | 空 | 云数据库需要 TLS 时设为 `1` |
| `JWT_SECRET` | 开发默认值 | 正式演示环境建议显式设置 |
| `UPLOAD_ROOT` | `server\uploads` | 上传文件目录；`NODE_ENV=production` 时默认落到系统临时目录 |

**cmd 写法（只对当前窗口生效）：**

```bat
set DB_PASSWORD=你的密码
set DB_NAME=micro_mall
set PORT=3000
npm run dev
```

**PowerShell 写法：**

```powershell
$env:DB_PASSWORD="你的密码"
$env:DB_NAME="micro_mall"
$env:PORT="3000"
npm run dev
```

说明：

- 环境变量只在当前窗口有效，关闭窗口或新开终端后恢复默认。
- 密码含空格、`&`、`%` 等特殊字符时，cmd 的 `set` 写法容易出错，建议改用 PowerShell，或临时把 root 密码改成简单密码用于课程演示。
- 如果 3000 被占用，可改 `PORT=3001`，但 Vite 的代理仍指向 3000，需要同时修改 `micro-mall\vite.config.js` 中的 proxy 目标，**不推荐**；优先释放 3000。

## 十、演示账号

所有账号密码均为 `123456`。

| 角色 | 用户名 | 说明 |
|---|---|---|
| 买家 | `test` | 完整演示数据：地址、钱包、优惠券、8 笔订单、评价、售后与发票 |
| 演示买家 | `demo01`–`demo08` | 带昵称、地址、订单、评价的演示账号 |
| 超级管理员 | `admin` | 后台全部菜单 |
| 运营 | `operator` | 商品、订单、优惠券、分类、售后等 |
| 客服 | `service` | 客服工作台、评价回复、售后审批 |
| 只读运营 | `readonly` | 仪表盘、订单等只读模块 |

## 十一、停止与重启

- 开发模式：在每个终端窗口按 `Ctrl + C`，前端问 `Terminate batch job (Y/N)?` 时输入 `Y`。
- 直接关闭窗口也可以停止对应进程，但偶尔会残留 `node.exe`，表现为端口仍被占用。

按端口查 PID 并结束进程：

```bat
netstat -ano | findstr :3000
taskkill /PID 12345 /F
```

把 `12345` 换成 `netstat` 输出最后一列的 PID；5173 同理：

```bat
netstat -ano | findstr :5173
taskkill /PID 12345 /F
```

查看所有 Node 进程：

```bat
tasklist | findstr node.exe
```

机器上可能同时运行其他 Node 项目，**不要不加区分地结束全部 `node.exe`**，优先按端口定位 PID。

## 十二、常见问题

**1. 提示 `'node' 不是内部或外部命令`**

Node 没装好，或安装时没勾选 `Add to PATH`。重新运行安装程序勾选 PATH，或手动把 `C:\Program Files\nodejs` 加入系统 Path，然后新开 cmd 执行 `node -v`。

**2. 提示 `'npm' 不是内部或外部命令`**

通常与上一条同时出现。确认 Node 安装目录下有 `npm.cmd`；不要只把 `node.exe` 单独复制到其他目录。

**3. PowerShell 报 `npm.ps1 cannot be loaded because running scripts is disabled`**

PowerShell 默认执行策略禁止运行脚本。任选一种：

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

按提示输入 `Y`，然后重试；或者直接改用 **cmd** 窗口执行 npm 命令，最省事。

**4. 后端报 `ECONNREFUSED 127.0.0.1:3306`**

MySQL 服务没启动。管理员 cmd 执行：

```bat
net start MySQL80
```

服务名以 `services.msc` 为准（8.4 可能是 `MySQL84`）。仍失败时检查 `netstat -ano | findstr :3306` 是否有监听。

**5. 后端报 `Access denied for user 'root'@'localhost'`**

密码不对。先用 `mysql -uroot -p` 手动登录确认密码；能登录但项目连不上时，启动前设置：

```bat
set DB_PASSWORD=你的真实密码
npm run dev
```

**6. 端口 3000 或 5173 被占用**

```bat
netstat -ano | findstr :3000
taskkill /PID 12345 /F
```

常见原因是上一次的 `node.exe` 没退干净，或另一个项目占用了同一端口。

**7. 导入后中文显示为 `???` 或乱码**

- 导入时必须带 `--default-character-set=utf8mb4`。
- 不要用 PowerShell 的 `Get-Content | mysql` 管道导入。
- 检查库字符集：

```bat
mysql -uroot -p123456 -e "USE micro_mall; SHOW VARIABLES LIKE 'character_set_database';"
```

应为 `utf8mb4`。已经乱码的库建议删库后重新导入，而不是逐条修改。

**8. `npm install` 很慢或卡住**

切换镜像后重试：

```bat
npm config set registry https://registry.npmmirror.com
npm cache clean --force
npm install
```

如果开了代理或 VPN，先关闭再试；公司/学校网络拦截 npm 时，用手机热点验证是否为网络问题。

**9. 5173 页面能打开，但商品、登录接口全部失败**

后端没启动或启动失败。先访问 <http://localhost:3000/api/health>：

- 打不开：后端窗口已退出，回到窗口 1 查看报错。
- 能打开但接口 500：多半是数据库未导入或密码错误，查看后端窗口的 SQL 报错。

**10. 访问 3000 端口是 404 或页面没有样式**

生产模式没有构建前端。执行：

```bat
cd /d D:\yiji\micro-mall
npm run build
```

确认 `micro-mall\dist\index.html` 存在后，重启 `node src\index.js`。

**11. 上传商品图片失败**

- 项目不要放在 `C:\Program Files` 等只读目录。
- 确认 `server\uploads` 目录存在且当前用户有写权限。
- 后端窗口会打印 multer 相关错误，按提示定位。

**12. MySQL 安装最后一步卡住或服务启动失败**

多数是 3306 已被旧 MySQL 占用。处理方式：

- 在 `services.msc` 停止旧服务，或卸载旧版本；或
- 安装时把端口改成 `3307`，启动项目前设置 `set DB_PORT=3307`。

**13. 双击 `start.sh` 没反应**

这是 macOS/Linux 的 Bash 脚本，Windows 不能直接运行。按本文第八节手动启动即可。

## 十三、Windows 与 macOS 命令对照

| 操作 | macOS / Linux | Windows cmd |
|---|---|---|
| 一键启动 | `./start.sh` | 无，按第八节手动启动 |
| 查看端口占用 | `lsof -i :3000` | `netstat -ano` + `findstr :3000` |
| 结束进程 | `kill -9 <PID>` | `taskkill /PID <PID> /F` |
| 实时看日志 | `tail -f server.log` | `Get-Content .\server.log -Wait`（需先把输出重定向到文件） |
| 加执行权限 | `chmod +x start.sh` | 不需要 |
| 跨盘切换目录 | `cd /path` | `cd /d D:\path` |

## 十四、可选：运行测试

先确保后端已在 3000 端口运行、数据库已导入，然后：

```bat
cd /d D:\yiji\tests
npm install

npm run test:api
npm run test:acceptance
```

说明：

- `test:api` 和 `test:acceptance` 都直接请求 `http://localhost:3000`，不需要启动前端。
- 测试会写入少量订单、购物车数据，但会清理测试商品；不要在生产库上跑。
- E2E 还需要前端运行在 5173，并且本机安装 Google Chrome。
- 当前 E2E 脚本里的 `executablePath` 写的是 macOS 路径，Windows 上直接运行会报“找不到浏览器”。需要先把 `tests\e2e\flow-test.mjs` 和 `tests\e2e\admin-test.mjs` 中的路径改为：

```js
executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
```

`puppeteer-core` 只驱动本机 Chrome，不会自动下载浏览器。

## 十五、数据维护

**重置 `test` 演示账号**（清空并重建该账号的订单、评价、购物车、优惠券、地址、钱包，不影响 `demo01`–`demo08`）：

```bat
cd /d D:\yiji\server
node scripts\seed\reset-test-demo.mjs
```

只查看计划、不写库：

```bat
node scripts\seed\reset-test-demo.mjs --dry-run
```

**备份数据库**（用 `--result-file`，避免 PowerShell 的 `>` 生成 UTF-16 文件）：

```bat
mysqldump -uroot -p123456 --default-character-set=utf8mb4 --result-file=D:\yiji\backup-20261207.sql micro_mall
```

**恢复备份**：

```bat
mysql --default-character-set=utf8mb4 -uroot -p123456 micro_mall < D:\yiji\backup-20261207.sql
```

## 十六、答辩前检查清单

- [ ] `node -v` ≥ 18.11，`npm -v` 正常
- [ ] `mysql --version` 为 8.x，MySQL 服务已启动
- [ ] `micro_mall` 库有 33 张表，`product` 表 40 条、`product_sku` 表 287 条
- [ ] <http://localhost:3000/api/health> 返回 `code: 0`
- [ ] 前台 <http://localhost:5173> 能打开并显示商品图片
- [ ] 后台 <http://localhost:5173/admin/login> 能用 `admin / 123456` 登录
- [ ] `test / 123456` 能完成“加购 → 结算 → 支付页”链路
- [ ] 演示用的两个终端窗口已提前启动，浏览器标签已准备好

---

维护说明：本文按 2026-12-06 的代码与数据库基线编写。数据库结构、端口、依赖版本发生变化时，请同步更新本文与 [`启动说明.md`](启动说明.md)。
