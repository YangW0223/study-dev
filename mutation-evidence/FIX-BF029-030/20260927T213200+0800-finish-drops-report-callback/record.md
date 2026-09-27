# FIX-BF029-030 / 变异二：组末 pending 收场不带报告回调（**存活**，记为覆盖缺口）

- 交付项：weapp BF-030 ① —— 断流在「组末已点继续、进入等待态」之后才到达时的收场
- 证据用途：实际交付 + **缺口登记**
- 执行者、日期、时间及时区：Qoder agent，2026-09-27 21:30–21:36 +0800
- 结论先说：**这条变异没有被任何测试杀掉（单测 29 条全过、场景 15 37 条全过）**。
  按 `mutation-evidence/README.md` 的口径，存活不算"变异被杀"，所以本目录的作用是
  把 BF-030① 的自动化盲区落成可审计事实，而不是充当修好的证据。

## 为什么存活

被改的那一行只在**组末 pending 收场**路径上生效：用户先把组末的「继续」点下去、进入
`waitingForNextGroup`，**之后**流才断。场景 15 的断流是 mock 规则里的 `endWith: 'networkError'`，
在推完首组时就到了，页面从没进过等待态；点组末按钮时走的是另一条路（`handleEndAction`
→ `handleSubmitPaper(true, navigateToReport)`），所以 ① 改不改都绿。
BF-030 账上原本就写过这条缺口（"场景 15 只断到'断流后页面有出口'，没断'组末点继续之后落在哪一题'"），
本轮实测把它从"推断"变成"量过"。

## 输入与环境

与 `../20260927T212500+0800-drop-network-from-report-entry/record.md` 同一批次、同一 `weapp` HEAD
（`fa628a1`）与同一构建方式（`NODE_ENV=development npx taro build --type weapp` → `../weapp-dist`）。
被变异源码 `src/subpackages/learn/pages/exercise/components/ExerciseContainer/index.tsx`，
原始字节 SHA-256 `f3fff2d8f880…`；变异施加位置同样是被披露过的"共享工作树原地"。

## 三次运行

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `STUDENT_MOBILE=… pnpm e2e -- --only=14,15,16,18,19` | 0 / 5 通过、207 条 | `logs/baseline.log` |
| 变异后（E2E） | `STUDENT_MOBILE=… pnpm e2e -- --only=15` | **0** / 37 条通过 —— 变异存活 | `logs/mutant.log` |
| 变异后（单测） | `npx vitest run tests/utils/modulePractice.test.ts` | 0 / 29 条 —— 变异存活 | `logs/mutant-unit.log` |
| 恢复后 | 同 E2E + 同单测 | 0 / 37 条；0 / 29 条 | `logs/restored.log`、`logs/restored-unit.log` |

- 变异 diff：`mutation.patch` —— 把该路径的 `handleSubmitPaper(true, navigateToReport)` 改回
  `handleSubmitPaper(true)`（即修复前语义；按钮路径那处保持不动，所以只测 ①）。
- 预期本应捕获它的断言：无。当前 19 个场景里没有一条走到"组末点继续 → 进入等待态 → 之后断流"。
- 排除假绿：变异确实进了产物（构建成功、同一命令、同一场景、15 的 37 条照常执行），
  不是"没跑到分支"那种空转 —— 恰恰是**跑不到那条分支**。

## 补法（下次做，不在本轮）

给场景 15 加第二子流程：推流规则**不带** `endWith`（流保持活着，场景 11/18 已依赖这一语义）→
答完首组 5 题 → 组末点「继续」进入等待态（断 `group-loading` 出现）→ 此时用
`pushStreamChunks` 补一条 `no_find_question`/`empty`（现有 API 就够，不需要新造 `endStream`）→
断自动收卷且**落在报告页**。这条能同时杀掉本变异与变异一，把 ①② 的分工拆开。
在补上之前，BF-030 的 ① 只能记作「代码已修、该路径无自动化证据」。
