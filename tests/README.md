# 测试脚本

> 最后核对：2026-12-16。测试统一从项目根目录的 `tests/` 运行，产物写入 `artifacts/test-results/`。

## 目录结构

```text
tests/
├── api/      # API 28 用例（test-runner.mjs）与后端全量审计（acceptance.cjs）
├── e2e/      # C 端业务 E2E（flow-test.mjs）、后台 E2E（admin-test.mjs）与交付截图脚本（refresh-delivery-shots.mjs）
├── report/   # 报告图表、架构图、代码图与插图渲染脚本（Puppeteer）
└── README.md
```

## 安装

```bash
cd tests
npm install
```

`puppeteer-core` 只负责驱动本机已安装的 Chrome，不下载浏览器。

## 运行

```bash
# API 28 用例（会写少量测试订单/购物车数据，并自动清理测试商品）
npm run test:api

# 后端接口全量审计
npm run test:acceptance

# C 端 UI 全链路（本机需要 Google Chrome）
npm run test:e2e

# 后台商品页截图检查
npm run test:e2e:admin
```

脚本默认假设：

- 后端：`http://localhost:3000`
- 前端：`http://localhost:5173`
- Chrome：`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`

如 Chrome 不在该路径，请先修改对应脚本里的 `executablePath`，后续可以抽成环境变量。

## 当前基线（2026-12-06）

- 构建：`npm run build` 通过（12-06 22:58 产出 `dist`）
- API：28/28（`artifacts/test-results/test-results.json`，12-06 20:05）
- acceptance：57/57
- C 端 E2E：2/2，购物车 → 结算 → 支付页，无页面报错；未继续支付回调
- 后台 E2E：通过，40 个商品正常显示
- 合计：**88/88**

2026-12-04 的 F05、P05、B04 三项失败已修复：SKU 断言改为 12 个、readonly 日志权限口径统一、搜索关键词改为服饰词。

测试会写少量订单/购物车数据，但不会保留测试商品。需要回滚测试数据时，使用 `artifacts/backups/server-backup/micro-mall-before-refactor-tests-20261204-214132.sql`（前提是确认该快照之后没有需要保留的用户数据；该快照为 32 表，回滚后需执行 `server/sql/migrations/20261206-add-analytics-event.sql` 补埋点表）。详细说明见 `docs/delivery/测试用例与执行报告.md`。

## 产物

- `artifacts/test-results/test-results.json`：API 用例结果
- `artifacts/test-results/flow-*.png`：C 端链路截图
- `artifacts/test-results/admin-products.png`：后台商品页截图
- `artifacts/test-results/test-results-before-refactor.json`：重构前的基线结果
