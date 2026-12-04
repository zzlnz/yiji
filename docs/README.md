# 衣集 YIJI · 文档中心

> 最后核对：2026-12-04  
> 适用代码：当前工作区（`micro-mall/` + `server/`，MySQL `micro_mall`）  
> 本页只负责文档导航、当前事实和阅读顺序；具体操作以对应文档为准。

## 先看哪几份

| 顺序 | 文档 | 什么时候看 |
|---|---|---|
| 1 | [`../README.md`](../README.md) | 第一次接触项目：定位、功能、技术栈、快速开始 |
| 2 | [`delivery/启动说明.md`](delivery/启动说明.md) | 要启动服务、导入数据、处理端口/数据库问题 |
| 3 | [`delivery/测试用例与执行报告.md`](delivery/测试用例与执行报告.md) | 要跑验收、核对当前测试基线 |
| 4 | [`design/DESIGN.md`](design/DESIGN.md) | 要改界面：色彩、字体、布局、动效规范 |
| 5 | [`../tests/README.md`](../tests/README.md) | 要跑 API / acceptance / E2E |
| 6 | [`delivery/PPT生成说明.md`](delivery/PPT生成说明.md) | 要生成答辩 PPT 或准备讲稿 |

## 当前事实卡

| 项目 | 当前值 |
|---|---|
| 项目名 | 衣集 YIJI |
| 前端 | Vue 3 + Vite 6 + Vant 4 + Element Plus 2 + Pinia + ECharts + GSAP |
| 后端 | Express 4 + MySQL 8 + JWT + bcryptjs + multer |
| 数据库 | `micro_mall`，32 张表 |
| 数据规模 | 40 个在售商品 / 28 个分类（7 + 21）/ 6 个品牌 / 287 个 SKU |
| 端口 | 前端 `5173`，后端 `3000`，MySQL `3306` |
| 前端入口 | <http://localhost:5173> |
| 后台入口 | <http://localhost:5173/admin/login> |
| API | <http://localhost:3000/api> |
| 最近构建 | `npm run build` 通过，约 6.78s |
| 最近测试 | API 27/28；acceptance 55/57；C 端 E2E 到支付页；后台 E2E 通过 |
| 文档状态 | 2026-12-04 全面核对 |

## 文档状态

### 当前文档

| 文档 | 用途 |
|---|---|
| [`../README.md`](../README.md) | 项目总览、快速开始、账号、目录、API、测试入口 |
| [`delivery/启动说明.md`](delivery/启动说明.md) | MySQL 建库/导入、启停、生产模式、FAQ |
| [`delivery/测试用例与执行报告.md`](delivery/测试用例与执行报告.md) | 2026-12-04 当前基线 + 2026-12-03 历史用例明细 |
| [`design/DESIGN.md`](design/DESIGN.md) | A · 静页 Quiet Editorial 设计系统 |
| [`delivery/PPT生成说明.md`](delivery/PPT生成说明.md) | 答辩 PPT 内容稿、版式规范、讲稿与 Q&A |
| [`../tests/README.md`](../tests/README.md) | 测试脚本入口、依赖、产物位置 |

### 历史记录

这些文档保留当时的决策和过程，**不要把它们当作当前环境说明**。

| 文档 | 状态说明 |
|---|---|
| [`delivery/重构说明.md`](delivery/重构说明.md) | 2026-12-03 从通用微商城到衣集的阶段记录；保留当时的 273 SKU / 28 项测试结果 |
| [`design/UI美化交付说明.md`](design/UI美化交付说明.md) | 早期 Airbnb 温暖亲和方向的交付说明，已被 A 静页 Quiet Editorial 取代 |
| [`design/proposals/`](design/proposals/) | 首页 A/B/C 提案、数据替换方案、图片生成方案等设计过程档案 |
| [`references/参考资料/项目需求与实施参考.md`](references/参考资料/项目需求与实施参考.md) | 含早期 SQLite 迁移决策，当前运行已恢复 MySQL |
| [`references/参考资料/微商城优化与扩展方案.md`](references/参考资料/微商城优化与扩展方案.md) | 旧「微商城」阶段的优化提案 |
| [`references/参考资料/测试执行报告.md`](references/参考资料/测试执行报告.md) | 旧 SQLite / 微商城阶段的集成测试报告 |
| [`references/参考资料/后台巡检修复任务单.md`](references/参考资料/后台巡检修复任务单.md) | 旧阶段的后台修复任务单 |
| [`references/参考资料/接替项目的提示词.md`](references/参考资料/接替项目的提示词.md) | 项目重构前的交接提示词 |

### 原始资料

| 文档 | 说明 |
|---|---|
| [`references/参考资料/初版要求.md`](references/参考资料/初版要求.md) | 课程原始要求，保留原文 |
| [`assignment/web前端框架技术-期末大作业.docx`](assignment/web前端框架技术-期末大作业.docx) | Word 作业原件 |
| [`references/参考资料/服饰站图片素材/`](references/参考资料/服饰站图片素材/) | 服饰图片素材与清单，部分仍可复用 |

## 当前测试口径

最近一次目录整理后的复测结果：

- 构建：通过（约 6.78s）
- API 28 用例：27/28
- 后端 acceptance 57 项：55/57
- C 端 E2E：购物车 → 结算 → 支付页，无页面报错
- 后台 E2E：通过，40 个商品正常显示

失败项说明：

| 编号 | 现象 | 性质 |
|---|---|---|
| F05 | 测试仍按商品 1 的 9 个 SKU 断言，当前为 12 个 | 测试基线过期 |
| P05 | `readonly` 访问 `/api/admin/logs` 返回 403，文档曾写“日志只读” | 权限与文档口径冲突 |
| B04 | acceptance 搜索旧商城关键词「苹果」，当前为服饰库 | 测试关键词过期 |

这些不是目录重构或构建路径导致的运行时回归。处理计划见 `delivery/测试用例与执行报告.md` 末尾和项目 README 的「尚未解决」说明。

## 数据库迁移与备份

- 2026-12-04 已补 `admin_log` 幂等迁移：`server/sql/migrations/20261204-add-admin-log.sql`，并同步到 `server/sql/schema.sql`。
- 新备份：`artifacts/backups/server-backup/micro-mall-mysql-32tables-20261204-223305.sql`，已导入临时库验证为 **32 张表 / 40 商品 / admin_log 可用**。
- 旧 31 表备份 `micro-mall-mysql-20261203-180942.sql` 保留用于历史回滚，不再作为完整重建入口；该文件内部含 `USE micro_mall`，不要直接导入临时库。

## 文档检查结果（2026-12-04）

- 本次检查范围内 Markdown 文件：30 个。
- 相对链接与图片检查：**0 个缺失**。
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
5. **测试结果带日期**：不要把 2026-12-03 的 28/28、273 SKU、31 张表当成当前值。

## 快速链接

- 启动与数据库：[`delivery/启动说明.md`](delivery/启动说明.md)
- 测试报告：[`delivery/测试用例与执行报告.md`](delivery/测试用例与执行报告.md)
- 设计系统：[`design/DESIGN.md`](design/DESIGN.md)
- 目录重构记录：[`delivery/重构说明.md`](delivery/重构说明.md)
- PPT 生成说明：[`delivery/PPT生成说明.md`](delivery/PPT生成说明.md)
- 课程要求：[`references/参考资料/初版要求.md`](references/参考资料/初版要求.md)
- 作业原件：[`assignment/web前端框架技术-期末大作业.docx`](assignment/web前端框架技术-期末大作业.docx)
