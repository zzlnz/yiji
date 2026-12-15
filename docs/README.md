# 衣集 YIJI · 文档中心

> 最后核对：2026-12-06
> 适用代码：当前工作区（`micro-mall/` + `server/`，MySQL `micro_mall`）  
> 本页只负责文档导航、当前事实和阅读顺序；具体操作以对应文档为准。

## 先看哪几份

| 顺序 | 文档 | 什么时候看 |
|---|---|---|
| 1 | [`../README.md`](../README.md) | 第一次接触项目：定位、功能、技术栈、快速开始 |
| 2 | [`delivery/启动说明.md`](delivery/启动说明.md) | 要启动服务、导入数据、处理端口/数据库问题（macOS/Linux） |
| 2b | [`delivery/Windows平台运行说明.md`](delivery/Windows平台运行说明.md) | 在 Windows 10/11 上安装环境、导入 SQL 与启动服务 |
| 3 | [`delivery/测试用例与执行报告.md`](delivery/测试用例与执行报告.md) | 要跑验收、核对当前测试基线 |
| 4 | [`design/DESIGN.md`](design/DESIGN.md) | 要改界面：色彩、字体、布局、动效规范 |
| 5 | [`../tests/README.md`](../tests/README.md) | 要跑 API / acceptance / E2E |

## 当前事实卡

| 项目 | 当前值 |
|---|---|
| 项目名 | 衣集 YIJI |
| 前端 | Vue 3 + Vite 6 + Vant 4 + Element Plus 2 + Pinia + ECharts + GSAP |
| 后端 | Express 4 + MySQL 8 + JWT + bcryptjs + multer |
| 数据库 | `micro_mall`，33 张表（32 业务 + 1 `analytics_event` 埋点） |
| 数据规模 | 40 个在售商品 / 28 个分类（7 + 21）/ 6 个品牌 / 287 个 SKU |
| 端口 | 前端 `5173`，后端 `3000`，MySQL `3306` |
| 前端入口 | <http://localhost:5173> |
| 后台入口 | <http://localhost:5173/admin/login> |
| API | <http://localhost:3000/api> |
| 最近构建 | `npm run build` 通过（12-06 22:58 产出 `dist`） |
| 最近测试 | API 28/28；acceptance 57/57；E2E 2/2；合计 88/88（12-06 复测） |
| 文档状态 | 2026-12-06 全面核对 |

## 文档状态

### 当前文档

| 文档 | 用途 |
|---|---|
| [`../README.md`](../README.md) | 项目总览、快速开始、账号、目录、API、测试入口 |
| [`delivery/启动说明.md`](delivery/启动说明.md) | MySQL 建库/导入、启停、生产模式、FAQ |
| [`delivery/Windows平台运行说明.md`](delivery/Windows平台运行说明.md) | Windows 10/11 平台环境准备、数据库导入与启停指南 |
| [`../账号密码清单.md`](../账号密码清单.md) | 前台买家、后台四角色与数据库演示账号速查 |
| [`delivery/测试用例与执行报告.md`](delivery/测试用例与执行报告.md) | 2026-12-06 当前基线 + 2026-12-03 历史用例明细 |
| [`design/DESIGN.md`](design/DESIGN.md) | A · 静页 Quiet Editorial 设计系统 |
| [`../tests/README.md`](../tests/README.md) | 测试脚本入口、依赖、产物位置 |
| [`MD文档总览与漂移审计.md`](MD文档总览与漂移审计.md) | 全部 md 的留存判定与漂移清单（12-06） |

### 历史记录

这些文档保留当时的决策和过程，**不要把它们当作当前环境说明**。

| 文档 | 状态说明 |
|---|---|
| [`delivery/重构说明.md`](delivery/重构说明.md) | 2026-12-03 从通用微商城到衣集的阶段记录；保留当时的 273 SKU / 28 项测试结果 |
| [`design/UI美化交付说明.md`](design/UI美化交付说明.md) | 早期 Airbnb 温暖亲和方向的交付说明，已被 A 静页 Quiet Editorial 取代 |
| [`design/proposals/`](design/proposals/) | 首页 A/B/C 提案、数据替换方案、图片生成方案等设计过程档案 |
| [`references/项目需求与实施参考.md`](references/项目需求与实施参考.md) | 含早期 SQLite 迁移决策，当前运行已恢复 MySQL |
| [`references/微商城优化与扩展方案.md`](references/微商城优化与扩展方案.md) | 旧「微商城」阶段的优化提案 |
| [`references/测试执行报告.md`](references/测试执行报告.md) | 旧 SQLite / 微商城阶段的集成测试报告 |
| [`references/后台巡检修复任务单.md`](references/后台巡检修复任务单.md) | 旧阶段的后台修复任务单 |
| [`references/接替项目的提示词.md`](references/接替项目的提示词.md) | 项目重构前的交接提示词 |

### 原始资料

| 文档 | 说明 |
|---|---|
| [`references/初版要求.md`](references/初版要求.md) | 课程原始要求，保留原文 |
| [`assignment/web前端框架技术-期末大作业.docx`](assignment/web前端框架技术-期末大作业.docx) | Word 作业原件 |
| [`references/服饰站图片素材/`](references/服饰站图片素材/) | 服饰图片素材与清单，部分仍可复用 |

## 当前测试口径

2026-12-06 复测结果：

- 构建：通过（`vite build`，12-06 22:58 产出 `dist`）
- API 28 用例：28/28
- 后端 acceptance 57 项：57/57
- C 端 E2E：2/2，购物车 → 结算 → 支付页，无页面报错
- 后台 E2E：通过，40 个商品正常显示
- 合计：**88/88**（构建 1 + API 28 + acceptance 57 + E2E 2）

2026-12-04 的三项失败已修复，仅作为历史记录保留：

| 编号 | 当时现象 | 处理 |
|---|---|---|
| F05 | 仍按商品 1 的 9 个 SKU 断言，当前为 12 个 | 断言改为 12 个 SKU |
| P05 | `readonly` 访问 `/api/admin/logs` 返回 403，文档曾写“日志只读” | 统一权限口径：日志不向只读角色开放 |
| B04 | acceptance 搜索旧商城关键词「苹果」，当前为服饰库 | 关键词改为服饰词 |

## 数据库迁移与备份

- 2026-12-06 新增 `analytics_event` 幂等迁移：`server/sql/migrations/20261206-add-analytics-event.sql`，`schema.sql` 已含该表。
- 当前备份：`artifacts/backups/server-backup/micro_mall-before-seed-time-20261206-231729.sql`，**33 表**（32 业务 + 1 埋点）/ 40 商品 / 含数据，作为完整重建入口。
- 2026-12-04 的 32 表备份 `micro-mall-mysql-32tables-20261204-223305.sql` 保留用于历史回滚；`admin_log` 迁移可把旧库补齐到 32 表。
- 旧 31 表备份 `micro-mall-mysql-20261203-180942.sql` 保留用于历史回滚，不再作为完整重建入口；该文件内部含 `USE micro_mall`，不要直接导入临时库。

## 文档检查结果（2026-12-06）

- 本次检查范围内 Markdown 文件：**36 个**（含本页与审计文档）。
- 相对链接与图片检查：**0 个缺失**（README 的 8 张旧截图名已换为 12-06 文件名）。
- 旧路径/旧数字命中：仅存在于已标注的历史文档或迁移说明中，不再作为当前操作依据。
- 当前事实卡与 MySQL 实际值、构建结果、测试基线一致。

## 文档维护规则

1. **当前事实只写在三个地方**：根 `README.md`、`delivery/启动说明.md`、本页的事实卡；其他文档引用它们，不重复维护。
2. **历史文档不改正文**：需要修正时在文首加「历史记录」提示，指向当前文档，避免把过程记录改造成伪当前说明。
3. **路径以当前目录为准**：
   - 运行日志/PID：`.runtime/`
   - QA 截图：`artifacts/qa-shots/`
   - 数据库备份：`artifacts/backups/server-backup/`
   - 测试脚本：`tests/`
   - 历史 SQLite：`server/legacy/sqlite/`
4. **应用根不动**：`micro-mall/`、`server/` 保持当前布局；移动文件前先检查 Vite `@` 别名、静态托管和数据库图片路径。
5. **测试结果带日期**：不要把 2026-12-03 的 273 SKU、31 张表当成当前值；当前 2026-12-06 基线为 API 28/28、acceptance 57/57。

## 快速链接

- 启动与数据库：[`delivery/启动说明.md`](delivery/启动说明.md)
- 测试报告：[`delivery/测试用例与执行报告.md`](delivery/测试用例与执行报告.md)
- 设计系统：[`design/DESIGN.md`](design/DESIGN.md)
- 目录重构记录：[`delivery/重构说明.md`](delivery/重构说明.md)
- 课程要求：[`references/初版要求.md`](references/初版要求.md)
- 作业原件：[`assignment/web前端框架技术-期末大作业.docx`](assignment/web前端框架技术-期末大作业.docx)
