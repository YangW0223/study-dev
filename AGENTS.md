# 工作区项目规则

本文件位于 `study-dev/`（小程序接口联调开发目录），工作区根目录为其上一级 `../`，即 `emba.code-workspace` 所管理的多项目工作区，学习业务包含PC学员端、微信小程序、管理后台三个客户端，以及共享后端。下表路径相对于本文件所在的 `study-dev/`：

| 目录 | 说明 | 技术栈 |
| --- | --- | --- |
| `../front/` | PC学员端（同研人-学员端，Web） | Vue 3.5 + Vite 6 + TypeScript + Element Plus + Pinia + axios；模块练习使用SSE |
| `../back/` | 管理后台（同研人-后台管理系统） | Vue 3.5 + Vite 5 + TypeScript + Element Plus + Pinia + Tailwind CSS + axios |
| `../weapp/` | 微信小程序 | Taro 4 + React 18 + TypeScript + Sass + zustand + echarts@5（按需引入） |
| `../study/` | 后端服务 | Java 21 + Spring Boot 3.2 + Maven 多模块（`study-api` / `study-biz` / `study-common`） |
| `../docs/` | 工作区文档主目录 | 产品规则、联调、开发、测试、运维、汇报与学习文档 |

本目录（`study-dev/`）：小程序接口联调的开发工作区，保留工作区配置、联调工具、备份产物与尚未迁移的历史文档；测试与反向对照证据统一在 `../docs/测试与缺陷/`。文档主目录为同级的 `../docs/`（即工作区根目录下的 `docs/`）。

- **PC项目范围（2026-10-29，用户补充）**：`front/` 面向学员，负责课程、章节/知识点、五类练习、视频、错题本与学情分析；`back/` 面向管理人员。需求分析、接口变更与学习业务验收应分别检查 `front/`、`weapp/`、`back/`、`study/`，不能把小程序的实现或测试结果直接当作PC的结果。独立的 `h5/` 不等同于 `front/`，涉及时另列范围。

- **当前后端启动（2026-10-22）**：见 [后端启动说明.md](../docs/环境与发布/后端启动说明.md)。当前 `master` 使用 `study-system-api` / `study-system-biz`（Spring Boot 3.5.16），启动命令为 `EXTERNAL_HOST=localhost mvn spring-boot:run -pl study-system-biz`；首次启动先安装 API 模块并加载 `DASHSCOPE_API_KEY`。该说明已补充 Key 创建入口、仓库外环境文件与变量有效期、两套 Key 的区别，以及阿里 `deepseek-v4-flash-0731` 聊天调用 HTTP 200 的实测记录；原业务空间向量请求返回 HTTP 403，改用公共主机 `DASHSCOPE_BASE_URL=https://dashscope.aliyuncs.com` 已实测 HTTP 200、1024 维；2026-10-24 已沿用本地环境重启 dev 并验证 `/v3/api-docs`；BF-057 功能尝试已按要求回滚，其他 AI 业务仍需专项验证。2026-11-03 启动说明迁入 `docs/环境与发布/后端启动说明.md`；Git 版本使用仓库外 `dev.env` 加载密钥，本地含真实 Key 的专用内容仍不提交。本文其余旧模块名和历史记录中的 `study-biz` 命令属于合并前结构，以新启动说明及当前 POM 为准。
- **本机快捷启动（2026-11-03）**：在 `study/` 执行 `./scripts/dev.sh`，自动加载仓库外 `~/.config/study/dev.env`，安装内部 API 依赖后以 dev 模式前台启动；`./scripts/dev.sh --clean` 在安装与启动前清理产物，`./scripts/dev.sh --check` 只验证配置、不编译或启动。固定沿用环境文件中的 `TOKEN_SECRET`，脚本不生成密钥；端口已占用时默认询问是否停止（回车取消），仅确认后向本项目原进程发送 SIGTERM、等待退出再编译；`--stop` 只停止，`--stop-existing` 明确停止旧后端后继续启动（可与 `--clean` 组合），`--check` 不停止服务。完整说明维护在 [后端启动说明](../docs/环境与发布/后端启动说明.md)；入口回归为 `python3 scripts/test-dev-startup.py`（替身进程，不启动真实服务）。
- **本地 Docker 初始化（2026-10-24）**：见 [后端启动说明.md](../docs/环境与发布/后端启动说明.md)「本地 Docker 初始化」。使用 `study/docker-compose.yml`，先创建外部网络 `study-net`，再在 `study/` 执行 `docker compose -p study up -d`；宿主机运行 Java 时需将四个中间件名称映射到 `127.0.0.1`，使用宿主机映射端口。容器创建不包含业务数据导入，日常启停使用 `start` / `stop`，保留数据卷。
- [docs/UI优化验证/](../docs/UI优化验证/README.md)：UI 优化文档统一入口（2026-10-30）。下设 [front/（PC 学员端）](../docs/UI优化验证/front/UI优化TODO.md) 与 [back/（管理后台）](../docs/UI优化验证/back/)，分别维护各端计划与验收；管理后台文档于 2026-10-28 迁入，2026-10-30 更名后统一归类。验证证据统一保存在 `docs/测试与缺陷/test-evidence/`，链接按新位置维护。
- [反向对照证据](../docs/测试与缺陷/mutation-evidence/README.md)：保存基线、变异 diff、失败断言、恢复验证和输入散列；后续归档统一写入此处。
- `sql-backup/`：study 后端数据库备份产物（MySQL dump + Milvus 题库导出），备份/恢复方法见 skill `.agents/skills/study-db-backup/`
- **上线前待办清单**：原 `study-dev/上线前待办清单.md` 已迁移至 [docs/上线前待办清单.md](../docs/上线前待办清单.md)，在该唯一位置维护上线前待完成事项及状态；不要在 `study-dev/` 保留副本。
- **文档存放约定（2026-10-28，用户明确要求）**：以工作区根目录下的 `docs/`（相对本文件为 `../docs/`）作为文档主目录，新增产品规则、联调、开发、测试、运维、汇报和学习文档默认放入该目录，并遵守 [docs/AGENTS.md](../docs/AGENTS.md)。本条替代此前“文档统一放在 `study-dev/`”的约定。已有同主题文档优先在 `docs/` 中维护唯一版本，避免在 `study-dev/` 或代码仓库重复维护；尚未迁移且 `docs/` 中没有对应版本的文档，暂按本文现有路径维护，迁移时同步更新链接与引用并保留历史记录。本次仅调整约定，不搬迁现有文件。`AGENTS.md`、各代码仓库的 README 和项目专属规则仍保留在各自目录，测试与反向对照证据按 2026-10-30 新约定统一放在 `../docs/测试与缺陷/`，备份等其他执行产物沿用原有位置。不再向后端 `study/docs/` 新增或维护文件，旧文档或 skill 中指向该目录的历史要求不作为重建依据。AI 提示词与输出约束以当前 `study-system-biz` 中的 `AiPrompts`、Service/VO 和开发环境 `/v3/api-docs` 为准。

- **登录签名密钥（2026-10-25，BF-058）**：本地后端每次启动先加载仓库外 `~/.config/study/dev.env`，固定沿用 `TOKEN_SECRET`，不得在新终端启动时临时随机生成。签名密钥变化会使尚未满 7 天的旧 token 失效；当前环境文件已与运行进程对齐，快捷命令见《后端启动说明.md》。已失效会话需重新登录，跨重启页面回归待执行。

### 文档现行位置（2026-10-30）

已将本目录 17 份业务、联调、测试、学习和演示文档迁入 `../docs/`，完整目录与旧路径映射见 [docs/README.md](../docs/README.md)。本文下述简称均指迁移后的唯一维护文件：

- 联调差距与 D/E 登记：[联调缺口与依赖台账](../docs/联调与缺口/联调缺口与依赖台账.md)；错题本问题分析放在同一分类。
- 缺陷台账：[bugfix.md](../docs/测试与缺陷/bugfix.md)；三端/小程序测试方案、真机回归文档均在 `../docs/测试与缺陷/`。
- 前端学习材料与分课笔记：`../docs/学习笔记/`；其中课程目录为 `../docs/学习笔记/study前端学习笔记/`。
- 演示、登录讲解和汇报：`演示与汇报/`（2026-10-30 按用户要求移回，作为 docs 主目录约定的明确例外）；学习阶段流转说明在 `../docs/需求与业务/现状与方案/`。

不在 `study-dev/` 保留这些文档副本。工作区规则、通用脚本及备份仍保留原位置；后端启动说明于 2026-11-03 迁入 `../docs/环境与发布/后端启动说明.md`，旧位置不保留副本；测试证据和反向对照归档已迁入 `../docs/测试与缺陷/`；历史记录里的旧路径通过迁移映射查阅。

### 联调文档维护规则（`联调缺口与依赖台账.md`）

- 联调按文档中的 TODO 清单推进，完成一项勾一项，勾选时附完成备注（日期、改动点、验证方式）。
- 联调中发现后端缺接口/缺字段/有 bug：**不直接改后端代码**，先登记到文档「D. 待补后端接口」。
- 前端未做的功能（mock 页面/面板、未做交互等）登记到文档「E. 前端待做功能」。
- **功能未做完时前后端两侧缺口都要写明**：前端缺什么页面/交互、后端缺什么接口/字段，互相引用编号（如 Ex 依赖 Dx），不能只记一侧。

### 产品业务规则文档维护规则（`产品业务逻辑与规则.md`）

- `产品业务逻辑与规则.md` 是用户流程、页面状态变化、统计口径、发布规则和前后端联动行为的统一记录。
- 该文档只维护 [docs/产品业务逻辑与规则.md](../docs/产品业务逻辑与规则.md) 一份（2026-10-28 起以 `docs/` 为文档主目录），不再维护 `study-dev/` 中的同名副本，也不向后端仓库复制。本文其他位置提及该文档时均指此唯一维护版本。
- 产品逻辑新增、修改或废弃时，必须在同一项工作中同步更新该文档，并记录日期、变更背景、最终规则、影响范围和验证方式。
- 文档必须明确区分「当前实现」与「待确认/待开发」；讨论中的方案不能直接写成已生效规则。
- 若产品逻辑变化同时造成接口、字段、权限或页面缺口，继续在 `联调缺口与依赖台账.md` 登记 TODO，并在两份文档之间互相引用。
- 代码、接口文档和产品规则不一致时，完成联调前必须修正文档或登记明确的暂时偏差，不能静默忽略。

### 后端接口变更后的前端联动规则

后端（`study/`）接口有新增、修改、删除时，必须按顺序完成以下联动，不能只改后端：

1. 重启后端，保证 `http://localhost:2097/v3/api-docs` 可访问。
2. 在 `weapp/` 执行 `pnpm gen:api`：它会先直连后端 `/v3/api-docs` 拉取最新文档并覆盖本地 `api-docs.json` 快照（后端不在线时才回退用旧快照），无需手动导出；随后根据变更的接口调整受影响的页面/调用处，改完跑 `pnpm lint` / `pnpm typecheck` 验证。
3. 检查 `front/`（PC学员端）的 `src/api/`、`src/hooks/`、`src/views/` 与 `src/utils/sse.ts` 是否消费该接口。PC使用手写axios和SSE，**不会随小程序 `pnpm gen:api` 自动更新**；手动调整调用及页面，执行 `pnpm exec eslint src` 和 `pnpm typecheck`；涉及构建链路时先执行 `pnpm build`，等待完成后再跑类型检查（构建会更新生成声明，不并行），并回归PC浏览器页面。读取与交卷的客户端契约必须一致，不能只改一处请求头。
4. 检查 `back/`（管理后台）是否用到该接口（搜 `back/src/api/` 及页面引用）：back 的接口层是手写 axios，不会自动生成，**需要手动调整** `back/src/api/` 的接口定义和受影响的页面，改完跑 `pnpm run check` 验证。
5. 若某端本次确实不涉及（如纯C端新接口back不用），在完成备注中说明原因，不要静默跳过；PC与小程序共用学习能力的变更还需检查跨端状态与统计一致性。

### study 前端学习笔记维护规则

- `../docs/学习笔记/study前端学习笔记/` 面向 `weapp/`、`back/` 前端开发者，帮助从页面和 HTTP 契约理解 `study/` 后端；当前入门篇为《study前端学习笔记-第00课-study项目全貌与目录结构.md》，后续课程按真实页面、接口和数据流组织。
- 修改 `study/` 后端代码时，必须检查是否影响这些笔记中描述的模块职责、接口契约、权限、业务状态、数据来源、配置或排查流程；受影响时同步更新对应笔记。纯内部重构且前端理解不变时可不改，但完成说明中要注明评估结论。
- 学习笔记必须区分「当前实现」与「待确认/待开发」，以当前源码、`/v3/api-docs` 和实际配置为准；不能把计划内容写成已上线行为。
- 学习笔记用于解释和教学，不替代 `产品业务逻辑与规则.md`、`联调缺口与依赖台账.md` 或后端当前接口与 AI 输出契约。产品规则或接口缺口仍按各自维护规则同步登记，并互相引用。

## 测试阶段与 bugfix 管理

当前项目进入测试阶段后，测试目标是验证完整业务闭环，不以“页面能打开”作为通过标准。每个问题都应沿着“测试数据 → 用户操作 → 前端请求 → 后端规则 → 数据落点 → 页面状态”记录和验证。

### 测试分层与执行顺序

1. **确认环境和测试数据**
   - 确认 `study/` 使用 `dev` profile，后端端口为 `2097`，并检查 `http://localhost:2097/v3/api-docs` 是否可访问。
   - 记录测试账号、学员 id、课程 `courseCode`、章节/知识点 id、学员知识水平、测试时间和当前代码版本；同一条缺陷复现时尽量使用同一套数据。
   - 题目数据以 Milvus 的 `question.question_info` 为准，不要只检查 MySQL。模块练习测试数据必须确认目标章节在每个预期分组至少有 5 道已发布且可匹配的题目，否则后端按题目不足正常结束，不能误判为前端分组 bug。
   - 需要重置测试数据时先备份；数据库备份和恢复按 `.agents/skills/study-db-backup/` 执行，禁止用未经确认的批量删除作为“清理环境”。

2. **先跑受影响端的自动化检查**
   - `front/`：接口或页面改动后执行只读检查 `pnpm exec eslint src` 与 `pnpm typecheck`；涉及构建链路或发布时执行 `pnpm build`，完成后再独立跑类型检查，避免生成声明并发影响结果。当前没有 `test` 脚本，不能照搬小程序单测命令或将构建通过写成业务验收通过；仍需PC浏览器页面回归。`pnpm check` 含自动修复和格式化，只读审计不要运行。
   - `weapp/`：涉及纯逻辑、接口映射、状态计算时必须同步测试；至少执行 `pnpm test`、`pnpm lint`、`pnpm typecheck`。涉及打包配置或发布产物时再执行 `pnpm build:weapp`；构建被本机工具链/系统依赖阻断时，要记录完整错误和环境，不把构建失败伪装成测试通过。
   - `study/`：优先执行受影响类的定向 Maven 测试，再执行模块编译/测试；例如 `mvn -pl study-biz -am -Dtest=类名 -Dsurefire.failIfNoSpecifiedTests=false test`。后端接口变化后必须重启并检查 `/v3/api-docs`，再按本文件的后端接口变更联动规则同步前端。AI 接口的 HTTP 冒烟脚本见 `../study/scripts/ai-smoke.sh`，分层测试方案见 `../docs/测试与缺陷/三端自动化测试实施方案.md`，以当前脚本、测试源码和接口实现为准。`../study/scripts/api-smoke.sh` 为非 AI 的 C 端接口冒烟（只读查询+鉴权/参数负面，秒级），接口改动后建议先跑它做快速回归，AI 接口改动仍需跑 `../study/scripts/ai-smoke.sh`。
   - `back/`：接口或页面有影响时执行 `pnpm run check`，涉及构建链路时补充 `pnpm run build`；同时搜索 `back/src/api/` 和页面引用，不能只看接口文件。
   - 自动化检查只证明代码和接口的某一层没有明显问题，不能替代PC浏览器、后台页面或微信开发者工具中的真实页面回归。

3. **接口冒烟和页面回归**
   - PC学员端在真实浏览器中回归，检查Network/Console、页面刷新、多标签页、SSE断连与恢复、交卷后状态刷新；涉及共享学习状态时补同一账号在PC与小程序交替操作的场景。
   - API 问题按“请求路径/方法 → 请求头和参数 → HTTP 状态 → 统一响应 `code/msg/data` → 前端状态变化”逐项核对；必要时用 curl 或 Swagger 复现，并保存脱敏后的请求/响应片段。
   - 小程序页面问题使用微信开发者工具先回归，关键链路再用真机验证。2026-11-03 起按用户要求，`pnpm dev:weapp` 默认将 watch 产物写入 `weapp/dist/`、接口连接 `http://localhost:2097`，微信开发者工具打开该目录；可用 `WEAPP_OUTPUT_ROOT` / `WEAPP_API_BASE` 覆盖。旧的同级 `weapp-dist/` 仅在显式指定时更新；E2E 检查当前产物需设置 `WEAPP_DIST=dist`。真机/预览另用生产构建，并避免与 watch 同时写入 `dist/`。
   - 联调排查顺序固定为：当前端请求日志（PC浏览器Network/Console或小程序请求日志）→ HTTP状态和响应体 → token/参数及客户端契约 → 后端Controller日志 → Service 规则 → MySQL/Redis/Milvus/MinIO → Profile 和部署配置。

4. **修复后的回归闭环**
   - 先确认能在修复前稳定复现；修复后使用相同账号、数据和步骤重新执行，确认原现象消失。
   - 再执行同一功能的相邻场景、异常场景和跨页面返回场景，防止只修掉一个分支。
   - 完成自动化检查、接口冒烟和页面回归后，才将 `bugfix.md` 标记为“回归通过”；仅代码已修改或单元测试通过，不等于缺陷关闭。

### `bugfix.md` 记录格式

`bugfix.md` 是测试问题池和回归记录，不替代 `联调缺口与依赖台账.md` 的 D/E 缺口登记，也不替代 `产品业务逻辑与规则.md` 的产品规则记录。每条问题建议包含以下字段：

```md
Bugfix

  - weapp
    - [ ] BF-xxx [待复现] 端 / 页面 / 功能：问题标题
      - 环境：微信开发者工具或真机、基础库、系统、后端 profile、代码版本
      - 测试数据：账号/学员 id、courseCode、章节或知识点 id、题目来源
      - 前置条件：登录态、发布状态、缓存状态、已有历史记录
      - 操作步骤：1. ... 2. ... 3. ...
      - 预期结果：...
      - 实际结果：...
      - 证据：截图/录屏、请求 URL 与状态码、响应摘要、后端日志时间点
      - 定位与影响：前端/后端/数据/环境；P0/P1/P2/P3
      - 修复记录：代码路径、改动点、关联 D/E 编号或产品规则章节
      - 回归结果：执行日期、测试环境、自动化命令、手工场景、结果
```

`Bugfix` 一节按修复仓库分组：`weapp`、`study`、`back`，PC问题增加 `front` 组（沿用相同列表层级，不搬移或重编号已有记录），新条目挂在对应组下，组内按登记先后排列、不重编号。跨仓库缺陷按**修复落点**归入一组（例如后端组状态机改动 + 前端提示的记在 `study`），标题里的端标记仍写全（如 `weapp / study: …`），便于从任一端追溯。层级必须是列表嵌套：组名行 `  - weapp`（2 空格）、条目 4 空格、字段 6 空格、字段续行 8 空格；组名写成纯文本 `  weapp` 时，4 空格的条目会被 markdown 判成「不能打断段落」的内容，整组会挤成一段、失去换行。

状态至少区分：`待复现`、`已复现`、`修复中`、`待回归`、`回归通过`、`暂不处理`。复现步骤必须能让另一位开发者独立重现；token、密码、AppSecret 和真实手机号不得写入文档，使用账号别名或脱敏值。

优先级建议：`P0` 为无法登录、数据丢失/重复提交、核心结果错误或无法继续主流程；`P1` 为主流程重要分支不可用；`P2` 为次要功能或可绕过问题；`P3` 为文案、样式和低风险体验问题。先处理 P0/P1，再处理 P2/P3。

### 当前模块练习的最小回归矩阵

模块练习由 `weapp` 逐题消费 `POST /module_question`，由 `study-biz` 维护按组状态并通过 SSE 下发题目。每次修改模块练习时至少验证以下场景：

| 第一组结果 | 预期后端事件/组次 | 前端应表现 |
| --- | --- | --- |
| 5 题全对 | 跳过第二组，下发第三组 | 第 5 题保留解析；点击“继续”后进入第三组首题 |
| 部分答对 | 正常下发第二组 | 第 5 题保留解析；点击“继续”后进入第二组首题 |
| 5 题全错 | 下发全错结束事件，不再下发下一组 | 显示学习知识点提示，确认后结束并保存结果 |
| 第 1 组全对，第 3 组部分答对 | 继续尝试下发第 4 组（题库足量时） | 不因跳组重复计算或提前结束 |
| 下一组延迟到达 | SSE 后续 `one_group` | 等待态锁定操作，题目到达后进入对应组 |
| 无后续题/断网/旧连接被替换 | `no_find_question`、网络错误或 `session_replaced` | 按规则结束、保留已加载题目或静默断开，不重复提交 |

> 后端侧的逐行覆盖（2026-09-25 起）：单次组末分支由 `study-biz` 的 `ModuleQuestionServiceImplTest` 钉（未答满不推进、全错且有下一组→提前结束、全对→跳组消耗两个组次、混合→续组且不发跳组提示、最后一组→发 `end`、最后一组全错→发 `end` 而非全错事件、剩余不足一组→`no_find_question` 带组次，另有断流三条）；矩阵第 4 行「第 1 组全对 + 第 3 组部分答对 → 继续下发第 4 组」这类**要连续走两次组末决策**才看得出的走位，在 `ModuleQuestionGroupFlowTest`；组次算术本身另有 `DoModelQuestionDtoTest`。三处加起来才覆盖全这张表的「预期后端事件/组次」列 —— 单看任一个都会以为缺行。2026-09-25 又把组末决策本身抽成纯函数 `ModuleGroupDecision`（`atGroupEnd(组下标, 总组数, 全错, 全对)` → 动作 + 是否跳组 + 推进后的组下标），新增 `ModuleGroupDecisionTest` 8 条按上表的「预期后端事件/组次」列逐行钉；`saveDoQuestionRecord` 只剩「落组次 + 发事件」。抽出来时保住两个易错点：**「还有没有下一组」要算两次**（跳组前一次、跳组后再一次，所以倒数第二组全对判成结束而不是再发一组），以及 `hasCurrentGroupComplete()` 名字与语义相反（它返回的是「还没答满」）。抽取前后既有 14 条测试全绿、6 个变异全杀。

模块练习还要检查重复点击“继续”、重复选择答案、离开页面后重新进入、切回课程详情刷新掌握度/错题本，以及报告只统计本次提交快照。涉及模块 SSE 的修改，必须同时检查请求日志和 SSE 事件顺序，不能只根据页面最后停在哪一题判断。

### 文档和缺口同步

- 行为与产品规则不一致时，先确认最终规则；确认改变产品行为的，同步更新 `产品业务逻辑与规则.md`，并记录日期、背景、影响范围和验证方式。
- 后端接口、字段、权限或数据规则缺失登记到 `联调缺口与依赖台账.md` 的 D 区；前端页面/交互缺失登记到 E 区。前后端都缺时必须互相引用编号。
- 每个已修复问题的备注至少写明“修复日期、改动点、自动化验证、页面回归状态”；如果微信开发者工具或真机还未验证，必须明确写“待页面回归”，不能写成已完成。

## 通用约定

- 各子项目是独立 git 仓库（`front/`、`back/`、`weapp/`、`study/` 各自有 `.git`），提交、分支操作要进入对应目录，不要在根目录执行 git 操作。
- 各项目包管理器不同，不要混用：
  - `front/`：按当前环境指南使用pnpm（已有 `pnpm-lock.yaml`，同时保留既有 `package-lock.json`）；不要交替使用包管理器修改同一份node_modules，依赖调整遵守 [本机开发测试与发布流程](../docs/环境与发布/本机开发测试与发布流程.md)。
  - `back/`：pnpm（`pnpm-lock.yaml`，版本由 `back/package.json` 的 `packageManager` 固定；Node >= 18，测试通过上限为 24）
  - `weapp/`：pnpm（`pnpm-lock.yaml`）
  - `study/`：Maven（Java 21）
- 密码、密钥、环境配置只写进各项目的本地环境文件（如 `back/.env`），禁止提交真实密钥到仓库。**例外**：`study/` 的微信小程序 AppSecret 经用户确认直接写在 `application-dev.yml` / `application-prod.yml` 并随仓库提交（团队私有 GitLab）。
- 接口联调时先确认后端环境：`study/` 默认激活 `dev` profile（Maven profile `-Pdev` / `-Pprod`）。

## front/（PC学员端）

2026-10-29核对：`front/package.json` 描述为“同研人-学员端”，技术栈为Vue 3.5、Vite 6、TypeScript、Element Plus、Pinia、axios；模块练习通过 `@microsoft/fetch-event-source` 消费SSE。PC学员端与管理后台是独立项目。

### 修改后同步勾选 UI TODO（2026-11-02，用户明确要求）

- 每次完成 `front/` 修改，必须在 [front/UI优化TODO.md](../docs/UI优化验证/front/UI优化TODO.md) 中勾选对应的已完成项，并记录完成日期、修改点、关联提交及实际验证结果，不能只改代码或只追加说明而不勾选。
- 只完成主任务的部分范围时，勾选对应子项；没有合适子项则新增明确的已完成子项。主任务尚有剩余内容时保持未勾选，并写明剩余工作，不将局部修改视为整项完成。
- 实现完成、自动验证通过与用户验收分别记录；未执行的真实业务、浏览器或用户验收保留待验证状态。代码与 TODO 分属独立仓库，按“完成一项、验证、提交相关代码和 TODO，再执行下一项”同步推进，不得遗漏文档提交。

常用命令（在 `front/` 下执行）：

- 安装：`pnpm install --frozen-lockfile`。
- 开发：`VITE_OPEN=false pnpm dev`，当前环境约定端口5173；API通过 `/api` 代理到后端。
- 只读静态检查：`pnpm exec eslint src`。
- 类型检查（2026-11-02新增脚本）：`pnpm typecheck`（vue-tsc --noEmit）；若本轮也构建，等 `pnpm build` 完成后独立执行，不能与构建并行。
- 构建：`pnpm build`；生产参数与部署路径见 [本机开发测试与发布流程](../docs/环境与发布/本机开发测试与发布流程.md)。
- `pnpm check` 会运行ESLint自动修复与Prettier写入；只读审阅时不要执行。当前没有 `test` 脚本，不能声称已有小程序同等测试覆盖。

主要代码入口：

- `src/api/`：手写接口层；`src/utils/request.ts`：Axios请求封装。
- `src/utils/sse.ts`、`src/hooks/use-module-question-sse.ts`：模块题流。
- `src/hooks/use-question-session.ts`、`use-do-question.ts`：取题、计时、作答与提交。
- `src/views/`：课程/章节、视频、练习、错题本、学情与登录；`src/router/route.ts`：学员页面路由。

**当前学习契约边界：**PC请求未发送 `X-Emba-Client-Contract: weapp-v1`，按后端默认契约调用；小程序显式采用 `weapp-v1`。PC已有倒计时及失败检查/补学提示，但掌握度展示仍使用默认契约字段。跨端统一属于需要明确规则和兼容范围的改造，不能只添加请求头，也不能把小程序“五档状态、无倒计时、未接失败检查”等结论直接套给PC。

修改PC前检查仓库是否新增专属 `AGENTS.md`（2026-10-29未发现）；接口变更后按本文件联动规则检查四个项目。PC业务文档统一放在 `../docs/`，当前符合性核对及解决方案位于 `../docs/需求与业务/现状与方案/`。

## back/（管理后台）

常用命令（在 `back/` 下执行）：

- 开发：`pnpm run dev`
- 构建：`pnpm run build`
- 检查：`pnpm run check`（ESLint --fix + Prettier + `pnpm run test`，2026-09-30 起单测并入 check）
- 测试：`pnpm run test`（Vitest，11 个 spec / 73 条：`tests/utils/` 请求层、`tests/stores/` 与 `tests/router/` 权限链路（守卫、菜单树转路由、用户信息、字典）、`tests/views/` 登录页/登录表单与高风险表单、`tests/api/` **接口层契约对账 + 请求形状**（当前实现先读取 `EMBA_DOCS_DIR` 或工作区同级 `docs/` 下的 `api-docs.json`；不存在时使用 back 仓库的 `tests/fixtures/backend-routes.json` 路由夹具，不依赖 `study/docs/`。缺失或漂移按实际测试判定，不得通过重建后端 docs 副本解决）；源码/测试文件存在不代表已验收，状态见 `三端自动化测试实施方案.md`，反向对照见 `../docs/测试与缺陷/mutation-evidence/BACK-PERM-CHAIN/` 与 `../docs/测试与缺陷/mutation-evidence/BACK-API-CONTRACT/`）
- **Node 版本是硬约束**：back 套件目前只在 **Node ≤ 24** 下绿。机器默认的 Homebrew Node 26 会让 54/54 全红（Node 实验性 `globalThis.localStorage` 遮蔽 jsdom 的 Storage，炸在 `tests/setup.ts`），报错长得像测试写坏了 —— 遇到整片红先 `node -v`，别先改断言。详见 `bugfix.md` BF-047
- 覆盖率：`pnpm run test:coverage`（v8；**只作盲区盘点、不设门槛**，2026-09-30 首轮 9.26% stmts / 55.93% branch；`src/api/**` 从 1.39% 提到 12.15%（2026-10-08 契约守卫落地后），剩下的盲区主力是 `src/components/upload/**` 与 `src/api` 里未被形状用例点到的 17 个文件）
- 门禁：husky `pre-commit` 每次提交跑全量单测（临时跳过本次用 `git commit --no-verify`）；用例是按 BF-015~018 等真实缺陷回归写的，改坏而不发现等于测试白写

目录结构（`back/src/`）：

- `api/` 接口请求层；`views/` 页面；`components/` 通用组件
- `router/`、`stores/`（Pinia）、`layout/`、`hooks/`、`directive/`、`utils/`
- `auto-imports.d.ts`、`components.d.ts` 由 unplugin 自动生成，不要手工编辑

## weapp/（微信小程序）

详细约定见 `weapp/AGENTS.md`，修改该目录前必须先阅读。要点：

- 开发 `pnpm dev:weapp`（默认 watch 输出 `weapp/dist/`，API 为 `http://localhost:2097`，支持环境变量覆盖），构建 `pnpm build:weapp`，检查 `pnpm lint` / `pnpm typecheck` / `pnpm test`（新增或修改纯逻辑时必须同步新增/更新 `tests/` 下的测试用例，详见 `weapp/AGENTS.md`「测试要求」）
- E2E：`pnpm e2e:strict` 默认逐场景重建 IDE 会话、校准与登录；默认 / `--gate` 共享会话，可加 `--isolate`。02/04/07 告警基线已清空，导航族门禁容差仍为每轮 5 条，strict 不豁免导航降级。首页免费导航默认英语（`E2E_NAVIGATION_COURSE_CODE=en`），模块与掌握度默认数学；展示夹具准备与证据见 `../weapp/doc/testing-guide.md`。所有 E2E 关闭入口先断本地传输再由 CLI 关窗；关闭来源写入 `lifecycle.jsonl`，live 失联仍保存失败 JSON 并标记观测不可用，不能把断连加入导航容差。
- 提交前 husky 自动跑 lint-staged + commitlint（Conventional Commits）
- 图表走 `src/components/EChart/` 封装，禁止全量 import echarts

## study/（后端）

后端工作遵守本工作区规则；若当前后端仓库存在额外 `AGENTS.md`，修改前再阅读。2026-10-22 当前仓库未发现该文件，不据旧链接创建文档。

模块划分：

- `study-api/`：对外接口层
- `study-biz/`：业务逻辑层
- `study-common/`：公共模块（`study-common-core`、`study-common-security`、`study-common-mybatis`、`study-common-ai` 等，版本统一由 `study-common-bom` 管理）

约定：

- 统一使用 Lombok + MapStruct（注解处理已在父 POM 配置）；版本号用 `${revision}`（CI Friendly Versions），不要手改各模块 version
- 数据库脚本在 `study/sql/`，部署相关在 `study/docker/` 和 `study/docker-compose.yml`
- 本地启动执行 `./scripts/dev.sh`，详见 [后端启动说明](../docs/环境与发布/后端启动说明.md)，项目结构与前端排查说明见 `../docs/学习笔记/study前端学习笔记/`；不再维护后端 `docs/` 目录。
- **题目数据存在 Milvus**（库 `question`、集合 `question_info`），**不在 MySQL**（MySQL 没有题目表）；初始化和导入以当前后端配置、管理后台题目导入入口及实际数据为准，不依赖已取消的后端 docs 文档
- 接口文档由 springdoc-openapi 自动生成（`study-biz` 引入 `springdoc-openapi-starter-webmvc-ui`），启动后访问 `/v3/api-docs`（JSON）和 `/swagger-ui.html`（可视化）。文档端点**仅 dev 环境可用**：`application.yml` 默认 `springdoc.api-docs.enabled=false` / `springdoc.swagger-ui.enabled=false`，由 `application-dev.yml` 开启；白名单放行在 `OpenApiConfiguration`（`@Profile("dev")`）中注入，生产环境无文档端点
- 接口变更后重启后端并执行 weapp 的 `pnpm gen:api`：直连 `/v3/api-docs` 更新 `weapp/api-docs.json`，离线时回退 weapp 自己的快照；不再向 `study/docs/` 导出或复制快照。front的手写接口/SSE和PC页面需同步核对与调整；back使用独立的契约检查与路由夹具，按其当前脚本更新。

## 变更要求

修改本文档涉及的目录职责、技术栈、命令或约定时，必须同步更新本文档；修改 `weapp/` 内部约定时同步更新 `weapp/AGENTS.md`。


- **错题自动移出问题（2026-10-24）**：当前仍为历史记录动态过滤，永久移出实现已全部回滚并暂缓；问题 BF-057、D53/E20 与建议见 [错题本自动移出问题与修改建议.md](../docs/联调与缺口/错题本自动移出问题与修改建议.md)。不得把历史验证日志当作当前实现或重新执行已撤回的迁移。

## 测试资料统一位置（2026-10-30，用户明确要求）

- [docs/测试与缺陷/README.md](../docs/测试与缺陷/README.md) 为测试方案、缺陷、回归与证据的统一入口。
- 普通功能、UI、接口和回归证据写入 `../docs/测试与缺陷/test-evidence/<事项>/<日期或运行批次>/`；反向对照写入 `../docs/测试与缺陷/mutation-evidence/<交付项>/<运行批次>/`。后续不得在 study-dev 或 docs 根目录重建这两个证据目录。
- 修改脚本的输出目录或使用显式输出参数指向新位置；新批次单独归档，保留失败尝试和原始日期，完成记录链接到实际证据。历史日志、补丁、输入 SHA 和验收状态保留；旧路径映射见[迁移记录](../docs/reconciliation/2026-10-30/测试证据统一迁移记录.md)。
- 验证命令仍在相应代码仓库执行，迁移证据不改变业务代码、开发服务或测试夹具；后端备份继续在 `sql-backup/`。

## 演示与汇报（2026-10-30，用户明确要求）

[演示与汇报/](演示与汇报/) 统一保存演示彩排、系统功能／登录讲稿和业务汇报，已由 docs 移回；后续同类资料在此维护唯一版本，不在 docs 重建副本。其业务规则引用仍指向 docs 的唯一规则文档，测试证据仍统一在 `../docs/测试与缺陷/`。本条覆盖前文历史迁移说明中关于演示资料留在 docs 的旧安排。
