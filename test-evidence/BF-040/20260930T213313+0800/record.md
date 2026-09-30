# BF-040：重启后的真实 AI 链路复核

日期：2026-09-30（Asia/Shanghai）。本目录记录 HTTP、落库和模拟器页面实测，不是变异实验。

## 结论与边界

当前 DeepSeek key 可鉴权、账户可调用、配置模型可生成。study 五类 AI 均在本轮生成并落库；学习报告与知识点两处模拟器页面展示了真实后端返回的 AI 内容，12 条断言通过。

**冒烟原始结果为 11/12，exit=1。** 唯一失败是学习报告复用的 `generatedAt` 不等于首次响应，单列 BF-043 / D48；没有重跑缓存命中来把这一轮包装成全绿。不能据此声称 AI 冒烟全部通过，也不能将 BF-043 视为已修复。另三类 AI 页面与真机仍待回归。

没有更换 key、供应商、模型，没有修改生产代码、Prompt、SQL 表结构或测试脚本。当前 key 与 `6f403ec` 的 key 指纹一致；对旧 PID 30958 没保留运行时凭据指纹，且未在重启前做同样探测。因此只能说“当前链路恢复、历史 401 本轮未复现”，**不能断言旧 key 无效或重启就是根因修复**。

## 环境与输入

- `study` HEAD `143d66905827dc353fb8a0eccf23cace8e23a760`，本轮取样时工作树 clean。源码及脚本散列、Java/Maven/容器镜像、端口监听信息见 [inputs.json](inputs.json)。
- 按 `study/AGENTS.md` 用 `mvn spring-boot:run -pl study-biz` 重启，无 `-am`。新进程 PID 24247，dev profile；`/v3/api-docs` HTTP 200、OpenAPI 3.0.1、155 路径。启动日志临时文件现已不存在，启动信息属于当时工具读数，不伪装成有原始启动日志存档。
- Docker 原先未运行，执行 `open -a Docker` 后已有 study 容器恢复运行；未删除、重建、清空数据。
- 沿用测试学员 33，math、知识点 55。只读确认 en 无练习记录后将空数据课程设为 en；默认 cn 已有数据，不能继续当空数据夹具。手机号从本机数据库读入环境变量，不归档。
- key 只在内存中使用；不输出、归档或放入命令行。上游只请求配置对应的官方 `https://api.deepseek.com`，鉴权探测禁用重定向。

## 上游实测

1. `GET /user/balance` → HTTP 200、`is_available=true`，不保存余额金额。
2. `GET /models` → HTTP 200，模型列表含配置中的 `deepseek-flash`。
3. `POST /v1/chat/completions` → HTTP 200、有非空生成内容；合成输入 `Reply only OK.`、`max_tokens=32`、`stream=false`，使用配置模型。

原始脱敏读数见 [upstream-auth.json](upstream-auth.json)、[upstream-generation.json](upstream-generation.json)。余额字段含义参见 [DeepSeek 官方文档](https://api-docs.deepseek.com/api/get-user-balance/)。先前自动审批拒绝探测，用户明确回复“允许用本地 key 测 DeepSeek”后才执行；被拒请求不算一次测试。

## HTTP 冒烟与落库

工作目录 `study/`，命令 `STUDENT_MOBILE=<本地测试手机号> KNOWLEDGE_POINT_ID=55 COURSE_CODE=math EMPTY_COURSE_CODE=en bash scripts/ai-smoke.sh`。

运行区间 21:33:13–21:34:28 +0800。原始脱敏报告：[logs/ai-smoke.log](logs/ai-smoke.log)、[ai-smoke-result.json](ai-smoke-result.json)。

- 五个正向生成均 PASS：学习报告 39s、阶段通知 8s、错题本 7s、知识点 6s、本次练习报告 8s。
- 并发锁 PASS（4s / 5s）；两条鉴权负面、参数缺失、知识点不存在、空错题分支均 PASS。
- 报告复用 FAIL：第二次 `reused=true` 且内容有效，但 `generatedAt` 不同。首包正文未单独保存，这是证据局限；runner 原始断言和第二包均留在日志中。
- 六条落库读数（五类正向 + 并发锁的练习结果）见 [database-results.json](database-results.json)。只保留本轮时间窗（结束时间加 1 秒，容纳 DATETIME 舍入），不把共享环境后续写入算作本轮产物；五类均为 `deepseek-flash`、内容非空/合法。
- `error.log` 从本轮开始至取样时：`HttpRetryException`、`NoSuchMethodError`、`NoSuchFieldError` 与已列生成失败文本计数均为 0。这是限定时间窗的取样，不能证明未来永不失败。

## 模拟器页面

weapp HEAD 与 dirty 路径、harness 和 dev 顶层 JS 散列见 inputs.json；不宣称整个 weapp 工作树干净。现有 weapp E2E harness 的临时 runner 仅替换场景清单，模块仍从原仓库读取；不改 weapp 源码或 dev 产物。场景 [scripts/real-ai-pages.mjs](scripts/real-ai-pages.mjs) 显式清空请求 mock，放行两条 AI 响应进行对账。

学习报告与知识点页面各断 6 条：AI 内容节点可见、HTTP 200、请求非 mock、code=0 且 aiGenerated=true、内容非空、无 AI 失败态。合计 12/12、exit=0；[logs/page-regression.log](logs/page-regression.log)、[page-calibration.json](page-calibration.json) 保留校准与执行证据。IDE 2.01.2510290、微信 8.0.5、基础库 3.17.4。

截图已人工查看，无手机号、key 或 token：[报告](screenshots/report.png)、[知识点](screenshots/point.png)。这是模拟器证据，不替代真机，也未验证阶段通知、错题本和练习报告三处页面。

## BF-043 时间精度对照

`StudyReportAdviceService` 将 `LocalDateTime.now()` 写入 `generated_at DATETIME`，首包直接取写入对象，复用从数据库读回。单独连接内的临时表实测：输入 `21:33:52.900000` 入库成 `21:33:53`，`.100000` 入库成 `21:33:52`；连接结束即删除临时表，未修改共享 dev 数据。原始对照见 [timestamp-repro.json](timestamp-repro.json)。

这证明本机 MySQL 会对秒精度列舍入，并支持时间精度导致首包/复用差异的定位。合成 `.900000` 不是那次首包的原始时间；精确根因仍需固定时钟和持久化回读的回归用例确认。未修改断言或生产代码来绕过失败。

本轮没有产品规则、HTTP 契约或模块职责变更，学习笔记无需更新。BF-040 保持未关闭：API 当前正常、两页模拟器通过；另三页和真机待回归，历史根因未确认。下一项修复为 BF-043 / D48，须先稳定复现再决定时间精度修复。
