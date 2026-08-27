# 工作区项目规则

本文件位于 `study-dev/`（小程序接口联调开发目录），工作区根目录为其上一级 `../`，即 `emba.code-workspace` 所管理的多项目工作区，包含三端代码。下文中所有项目路径均相对于工作区根目录：

| 目录 | 说明 | 技术栈 |
| --- | --- | --- |
| `../back/` | 管理后台（同研人-后台管理系统） | Vue 3.5 + Vite 5 + TypeScript + Element Plus + Pinia + Tailwind CSS + axios |
| `../weapp/` | 微信小程序 | Taro 4 + React 18 + TypeScript + Sass + zustand + echarts@5（按需引入） |
| `../study/` | 后端服务 | Java 21 + Spring Boot 3.2 + Maven 多模块（`study-api` / `study-biz` / `study-common`） |

另外两个目录是文档/资料，不是应用工程：

- `../front/`：前端相关文档（如 `PLAN.md`）
- `../backend/`：后端相关文档与笔记

本目录（`study-dev/`）：小程序接口联调的开发工作区，存放联调文档（如 `小程序联调差距分析.md`）、产品业务规则文档（`产品业务逻辑与规则.md`）与工作区配置。

- `sql-backup/`：study 后端数据库备份产物（MySQL dump + Milvus 题库导出），备份/恢复方法见 skill `.agents/skills/study-db-backup/`

### 联调文档维护规则（`小程序联调差距分析.md`）

- 联调按文档中的 TODO 清单推进，完成一项勾一项，勾选时附完成备注（日期、改动点、验证方式）。
- 联调中发现后端缺接口/缺字段/有 bug：**不直接改后端代码**，先登记到文档「D. 待补后端接口」。
- 前端未做的功能（mock 页面/面板、未做交互等）登记到文档「E. 前端待做功能」。
- **功能未做完时前后端两侧缺口都要写明**：前端缺什么页面/交互、后端缺什么接口/字段，互相引用编号（如 Ex 依赖 Dx），不能只记一侧。

### 产品业务规则文档维护规则（`产品业务逻辑与规则.md`）

- `产品业务逻辑与规则.md` 是用户流程、页面状态变化、统计口径、发布规则和前后端联动行为的统一记录。
- 产品逻辑新增、修改或废弃时，必须在同一项工作中同步更新该文档，并记录日期、变更背景、最终规则、影响范围和验证方式。
- 文档必须明确区分「当前实现」与「待确认/待开发」；讨论中的方案不能直接写成已生效规则。
- 若产品逻辑变化同时造成接口、字段、权限或页面缺口，继续在 `小程序接口联调差距分析.md` 登记 TODO，并在两份文档之间互相引用。
- 代码、接口文档和产品规则不一致时，完成联调前必须修正文档或登记明确的暂时偏差，不能静默忽略。

### 后端接口变更后的前端联动规则

后端（`study/`）接口有新增、修改、删除时，必须按顺序完成以下联动，不能只改后端：

1. 重启后端，保证 `http://localhost:2097/v3/api-docs` 可访问。
2. 在 `weapp/` 执行 `pnpm gen:api`：它会先直连后端 `/v3/api-docs` 拉取最新文档并覆盖本地 `api-docs.json` 快照（后端不在线时才回退用旧快照），无需手动导出；随后根据变更的接口调整受影响的页面/调用处，改完跑 `pnpm lint` / `pnpm typecheck` 验证。
3. 检查 `back/`（管理后台）是否用到该接口（搜 `back/src/api/` 及页面引用）：back 的接口层是手写 axios，不会自动生成，**需要手动调整** `back/src/api/` 的接口定义和受影响的页面，改完跑 `npm run check` 验证。
4. 若某端本次确实不涉及（如纯 C 端新接口 back 不用），在完成备注中说明原因，不要静默跳过。

## 通用约定

- 各子项目是独立 git 仓库（`back/`、`weapp/`、`study/` 各自有 `.git`），提交、分支操作要进入对应目录，不要在根目录执行 git 操作。
- 各项目包管理器不同，不要混用：
  - `back/`：npm（`package-lock.json`，Node >= 18）
  - `weapp/`：pnpm（`pnpm-lock.yaml`）
  - `study/`：Maven（Java 21）
- 密码、密钥、环境配置只写进各项目的本地环境文件（如 `back/.env`），禁止提交真实密钥到仓库。**例外**：`study/` 的微信小程序 AppSecret 经用户确认直接写在 `application-dev.yml` / `application-prod.yml` 并随仓库提交（团队私有 GitLab）。
- 接口联调时先确认后端环境：`study/` 默认激活 `dev` profile（Maven profile `-Pdev` / `-Pprod`）。

## back/（管理后台）

常用命令（在 `back/` 下执行）：

- 开发：`npm run dev`
- 构建：`npm run build`
- 检查：`npm run check`（ESLint --fix + Prettier）

目录结构（`back/src/`）：

- `api/` 接口请求层；`views/` 页面；`components/` 通用组件
- `router/`、`stores/`（Pinia）、`layout/`、`hooks/`、`directive/`、`utils/`
- `auto-imports.d.ts`、`components.d.ts` 由 unplugin 自动生成，不要手工编辑

## weapp/（微信小程序）

详细约定见 `weapp/AGENTS.md`，修改该目录前必须先阅读。要点：

- 开发 `pnpm dev:weapp`，构建 `pnpm build:weapp`，检查 `pnpm lint` / `pnpm typecheck` / `pnpm test`（新增或修改纯逻辑时必须同步新增/更新 `tests/` 下的测试用例，详见 `weapp/AGENTS.md`「测试要求」）
- 提交前 husky 自动跑 lint-staged + commitlint（Conventional Commits）
- 图表走 `src/components/EChart/` 封装，禁止全量 import echarts

## study/（后端）

项目内部约定（缓存/SQL 直改注意事项等）见 `study/AGENTS.md`，修改该目录前必须先阅读。

模块划分：

- `study-api/`：对外接口层
- `study-biz/`：业务逻辑层
- `study-common/`：公共模块（`study-common-core`、`study-common-security`、`study-common-mybatis`、`study-common-ai` 等，版本统一由 `study-common-bom` 管理）

约定：

- 统一使用 Lombok + MapStruct（注解处理已在父 POM 配置）；版本号用 `${revision}`（CI Friendly Versions），不要手改各模块 version
- 数据库脚本在 `study/sql/`，部署相关在 `study/docker/` 和 `study/docker-compose.yml`
- 环境搭建与项目结构说明见 `study/docs/`
- **题目数据存在 Milvus**（库 `question`、集合 `question_info`），**不在 MySQL**（MySQL 没有题目表）；建库建集合、Excel 导入题目的详细方法见 `study/docs/环境搭建.md` 的「初始化 Milvus 题库」和「导入题目（Excel → Milvus）」两节
- 接口文档由 springdoc-openapi 自动生成（`study-biz` 引入 `springdoc-openapi-starter-webmvc-ui`），启动后访问 `/v3/api-docs`（JSON）和 `/swagger-ui.html`（可视化）。文档端点**仅 dev 环境可用**：`application.yml` 默认 `springdoc.api-docs.enabled=false` / `springdoc.swagger-ui.enabled=false`，由 `application-dev.yml` 开启；白名单放行在 `OpenApiConfiguration`（`@Profile("dev")`）中注入，生产环境无文档端点
- `study/docs/api-docs.json` 是 `/v3/api-docs` 的导出快照，供 weapp 的 `pnpm gen:api` 生成接口使用；接口变更后需重启后端、重新导出覆盖该文件（weapp 侧的 `pnpm gen:api` 会优先尝试直连后端 `/v3/api-docs` 自动拉取，拉不到才回退其本地快照）

## 变更要求

修改本文档涉及的目录职责、技术栈、命令或约定时，必须同步更新本文档；修改 `weapp/` 内部约定时同步更新 `weapp/AGENTS.md`。
