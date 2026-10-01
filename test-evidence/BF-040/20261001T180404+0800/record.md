# BF-040 / BF-043：weapp 侧 AI 页面腿回归（阶段通知 · 错题本 · 练习报告 · 学习报告生成时间）

日期：2026-10-01（Asia/Shanghai）。本目录记录模拟器页面实测与后端落库读数，不是变异实验。
探针脚本见 [scripts/bf040-remaining-ai-pages.mjs](scripts/bf040-remaining-ai-pages.mjs)（当时是 `weapp/scripts/e2e/probes/` 下的外挂探针，只经 `--probe=` 挂载；
**18:2x 已按 BF-045 提为 optIn 场景 `weapp/scripts/e2e/scenarios/24-real-ai-pages.mjs`，探针文件本身删除，判据逐条等价搬进场景 —— 本目录这份副本就是当时的原始形态**）。
提为场景后的单跑复验：`--only=24` **29 条、19.7s、exit=0，四页 `reused` 全 true（零成本）**，日志 [logs/scenario-24.log](logs/scenario-24.log)。

## 结论与边界

- **BF-040 欠的三页模拟器侧全部通过**：阶段通知、错题本 AI 复盘、练习报告 AI 点评三处都展示了真实后端返回的 AI 内容，且**不显示失败态**；每页判据是「卡片可见 → 无失败态 → 请求已落定且 HTTP 2xx + 业务码 0 → `mocked!=true` → `aiGenerated=true` → 正文非空」，合计 **29 条断言、19.5s、exit=0**（[logs/page-run3.log](logs/page-run3.log)）。
- **BF-043 的前端可见契约通过**：学习报告 AI 建议经小程序服务层连发两次读取，`generatedAt` 两次逐字相等且都是 `yyyy-MM-dd HH:mm:ss` 秒精度串；三页响应体里的 `generatedAt` 同样逐条钉为秒精度。
- **不能声称的部分**：这是模拟器证据，不替代真机；**未验证**知识点页（09-30 已单独验过）与 AI 内容质量；探针是一次性外挂，**没有**进 `--gate` / `--strict`，所以"整轮绿"仍不代表这些判据在跑（见最后一节）。
- 本轮**没有**改产品源码、后端接口、Prompt、断言口径或数据库；只新增一个外挂探针脚本（weapp 工作树里唯一未跟踪文件）。

## 环境与输入

- weapp HEAD `5081e4a`、study HEAD `e3e1944`（BF-043 修复已由 `40c09c9` 提交）、study-dev HEAD `6389b24`；harness 与探针散列、后端进程与落库读数见 [inputs.json](inputs.json)。
- dev 后端 PID 64064（17:30:08 起，带 `AiClock` 修复与换过的 key），`/v3/api-docs` 200；`study-redis` 容器在跑；`../weapp-dist` 由并行会话的 `pnpm dev:weapp`（PID 9544，08:47:49 起）产出，**当天 `src` 无行为提交**（`git log --since` 为空），所以未重建产物、未清共享 webpack 缓存。
- 账号归属是**实测出来的**：`.env.e2e.local` 里的 `STUDENT_MOBILE` 在 `student_info` 里对应 **学员 33**，与 `scripts/ai-smoke.sh` 写库的是同一个账号 —— 这是"页面腿能命中缓存、不额外扣费"的前提。手机号不入库、不入日志。
- IDE 2.01.2510290、微信 8.0.5、基础库 3.17.4；校准预检 5/5 通过（[logs/calibration.json](logs/calibration.json)）。

## 三次运行读数（不合并成一次"通过"）

| 轮次 | 结果 | 说明 |
| ---- | ---- | ---- |
| run1 | **失败**（0 条断言已过、36.3s） | 判据顺序错：`ctx.waitForRequest` 一匹配到**发出**的记录就返回，真实 AI 接口几十秒内 `settled=false`，于是把"还没回来"读成"失败"（[logs/page-run1-failed.log](logs/page-run1-failed.log)）。这一轮**顺带产生了一次真实生成**：`student_study_stage_notice` 新增 17:57:59 那行 —— 失败也要算成本，不能只记成功那次。 |
| run2 | 通过（29 条、19.5s） | 改成「先等卡片渲染，再要求请求 `settled`」后通过；`reused` 读数：阶段通知 true、错题本 true、学习报告 true/true、**练习报告 false** → `do_question_result_ai_advice` 新增 18:02:59 那行，即本轮唯一一次为验证付费的 completion（[logs/page-run2.log](logs/page-run2.log)）。 |
| run3 | 通过（29 条、19.5s） | 加 `E2E_SHOTS_ALL=1` 复跑留图，四页 `reused` **全部 true**、18:00 后新增行数 0（落库读数见 inputs.json）→ 这一轮零成本。截图三张已人工查看，无手机号、key、token。 |

**费用口径**：本批页面腿一共 2 次真实生成（run1 的阶段通知 + run2 的练习报告），run3 与场景 09 全走缓存。练习报告那页的指纹由交卷快照决定，第一次跑到某个快照必然 miss —— 后续重跑才免费，这点别当成常态。

## 判据本身的两处坑（写下来免得下次再踩）

1. **阶段通知的 `.learning-path-card__notice-text` 在失败态也会渲染**（`LearningPathCard` 把「学习建议暂不可用」放在同一个 class 下），所以"卡片可见"单独不构成正向判据；判别力来自紧跟其后的 `__error` 计数为 0 与响应正文非空两条。
2. **`ctx.response(needle)` 取的是最近一条留存响应**，`allowResponses` 必须在请求发出前放行；错题本那页要显式用 `/student/error_book_ai_advice` 全路径，子串 `error_book` 会同时命中列表接口。

## BF-043 页面腿的口径订正（重要）

台账里原先写的是「AI 卡片上 `generatedAt` **文案**的首次与复用两次展示」。这条**不成立**：`generatedAt` 在 weapp 端**没有任何页面渲染** —— 全仓 `src` 里它只出现在 `services/learn.ts:317`、`services/user.ts:245` 两个响应类型声明和 `gen/types.ts` 的生成类型里，学习报告、错题本、知识点、练习报告四张卡片渲染的都是正文/分组，时间串不落地。

所以这条腿按「前端能观测到的契约」重做：断言**服务层收到的响应串**是秒精度且跨请求一致（run2/run3 各 2 条 + 三页各 1 条），而不是断一个页面上看不见的文案。响应字段形状未变、只有值不再漂一秒，页面渲染路径因此不需要重跑。

## 顺带发现：整轮 E2E 绿不覆盖这些正向态

`--only=09` 走的是**受控 mock**（`scripts/e2e/scenarios/09-report-advice.mjs` 只测失败→重试的判别力），常规套件里**没有任何场景断言这四张卡片的真实正向态**。后果已实测到：把并行会话那三轮完整 `--strict` 的时间窗（`strict-1` 16:09:45→16:26:53、`strict-2` 16:27:03→16:44:10、`strict-3` 16:44:20→17:00:44，见 `../../mutation-evidence/FIX-NAV-GAP/20261001T123300+0800-cross-scene/record.md`）与后端 `error.log` 对齐，同一窗口内记到 **126 条 AI 业务失败**（`AI通知暂不可用` 81、`AI复盘建议暂不可用` 24、`AI学习建议暂不可用` 18、`AI错题复盘暂不可用` 3，只统计错误码文本，不含任何凭据），而这三轮的判定都是 **22/22、676 条、退出码 0** —— 失败被未断言的卡片吞掉了。

反向也成立：key 恢复后，整轮里这些请求会真的打上游（阶段通知在多个场景里随课程详情页反复发出），只是多数命中复用。**"补一条正向判据"要动常规套件，涉及每轮是否允许真实 AI 调用，属产品/门禁口径，未擅自改**，留待决定。

## 状态

- BF-040：模拟器侧三页欠账已清；仍**未关闭**，剩真机一次（与 RV-7 / RV-12 同批）与历史 401 根因（需授权向上游探状态码，或临时调 `org.springframework.ai` 日志级别后复现）。
- BF-043：自动化（三层判据 + 五变异）+ 真实冒烟 + 前端可见契约**三条腿齐**，按上述订正后的口径可关闭。
- 场景 09 本轮 6 条断言通过（[logs/scenario-09.log](logs/scenario-09.log)）；第一次运行那轮另有 2 处截图证据缺口（截图通道当时超时、校准预检同轮记为降级，18:04 复跑自行恢复），**未归因**，不影响本批结论。
