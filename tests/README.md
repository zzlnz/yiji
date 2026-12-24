# 测试套件 · Tests

> 测试脚本位于项目根目录 `tests/`，默认面向本地运行的后端（`http://localhost:3030`）与前端（`http://localhost:6100`），测试产物输出至 `.runtime/test-results/`（已被 `.gitignore` 忽略）。

## 目录结构

```text
tests/
├── api/
│   ├── test-runner.mjs   # 28 项前台 + 后台核心 API 用例
│   └── acceptance.cjs    # 后端全量接口与权限矩阵验收脚本
├── e2e/
│   ├── flow-test.mjs     # C 端浏览 → 加购 → 结算 E2E 链路（Puppeteer）
│   └── admin-test.mjs    # 管理后台商品页渲染检查（Puppeteer）
├── package.json
└── README.md
```

## 安装依赖

```bash
cd tests
npm install
```

`puppeteer-core` 仅驱动本机已安装的 Chrome/Chromium，不额外下载浏览器二进制包。

## 运行测试

运行前请先按 [docs/SETUP.md](../docs/SETUP.md) 导入演示数据并启动前后端服务。

```bash
# 1. 核心 API 28 项用例
npm run test:api

# 2. 后端全量接口审计
npm run test:acceptance

# 3. C 端 E2E 链路（需本机安装 Chrome）
npm run test:e2e

# 4. 后台商品页 E2E 检查
npm run test:e2e:admin
```

## 环境变量覆盖

如端口或本机 Chrome 路径与默认值不同，可通过环境变量覆盖而无需修改脚本：

```bash
API_BASE=http://localhost:3030 \
WEB_BASE=http://localhost:6100 \
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
npm run test:e2e
```

> 提示：API 与 E2E 测试会写入少量测试订单或购物车记录，建议仅在本地演示库运行，切勿指向生产数据库。
