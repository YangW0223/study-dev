# FIX-BF004 反向对照批次

- 缺陷：`study-dev/bugfix.md` 的 **BF-004** —— 模块练习题量不足提前结束时点「查看报告」，
  保存成功后页面**切回第 1 题**、报告没打开，要再点一次才进得去。修复本身早在 2026-09-02 落地
  （`ExerciseContainer` 增加"保存完成回调 + 回调等待 ref"），本批补的是**它一直缺的反向对照**。
- 交付（2026-09-29）：把这段"交卷保存完成后停在第几题"的决策从组件里抽成纯函数
  `src/utils/modulePractice.ts` 的 `resolveSubmitReviewIndex({ streamEndReason, hasReportCallback, currentIndex })`，
  组件（`ExerciseContainer/index.tsx:502-506`）只报事实。做法与既有先例同形
  （BF-030 抽 `isModuleReportEntryAtLastQuestion`、BF-010 抽 `resolveModuleContinue` 都是同一个理由：
  这段判断依赖 React 状态推进，页面里点不出来，只能在纯函数层钉）。
  新增 5 条用例，`tests/utils/modulePractice.test.ts` 29 → **34 条**；weapp 全量 `pnpm test` 601 → **606**，
  `pnpm lint`、`pnpm typecheck` 干净。完整 diff 见 `fix.patch`。

## 五个变异各自一问（同一份用例、同一命令，都在 node 里跑）

| 目录 | 变异 | 结果与读数 |
| --- | --- | --- |
| `…-drop-report-callback-branch/` | 去掉 `hasReportCallback` 判据（= 本条修复没做过） | **被杀** 2 条：`AssertionError: expected +0 to be 4`、`expected +0 to be 3` —— 正是 BF-004 的原症状（点了「查看报告」却退回第 1 题） |
| `…-drop-all-wrong-branch/` | 去掉 `streamEndReason === 'all-wrong'` 判据 | **被杀** 1 条：`expected +0 to be 4` —— 那是 BF-002（全错结束保留最后一题）的形状 |
| `…-always-keep-current/` | 无条件停在当前题（过度反向） | **被杀** 1 条：`expected 4 to be +0` —— 普通交卷不再从第 1 题回顾 |
| `…-drop-math-max/` | 去掉 `Math.max(0, …)` | **被杀** 1 条：`expected -1 to be +0` —— 下标未落地时返回负数 |
| `…-over-tighten-any-end-reason/` | **过度收口**：把判据写成"有任何收场原因就停当前题" | **被杀** 2 条：`expected 4 to be +0` ×2 —— 守的是"normal/network 收场 + 普通交卷"必须仍回第 1 题 |

命令（工作目录 `weapp/`）：`npx vitest run tests/utils/modulePractice.test.ts`；
基线日志 `logs/baseline.log`（34/34），逐变异日志同时存进各自目录的 `logs/mutant.log` 与本目录 `logs/`。

## 共用身份与环境

- 仓库：`weapp`，HEAD `98e7c9e`（提交后基线）；本批改动**未提交**，工作树 dirty：
  `M src/utils/modulePractice.ts`、`M src/subpackages/learn/pages/exercise/components/ExerciseContainer/index.tsx`、
  `M tests/utils/modulePractice.test.ts`
- 三个文件 SHA-256 见 `sha256.txt`（`modulePractice.ts` = `bfb4c666…`）
- 系统：macOS 26.7 arm64；Node v24.18.0；Vitest（`pnpm test` 走 `vitest.config.mts`）
- 纯函数在 node 环境执行，**不依赖微信开发者工具与 `../weapp-dist` 产物** —— 这正是选这条路的理由，见下一节。

## 为什么本批没有页面级变异（重要，别再照着旧口径复现）

台账原本想要的是"把 `ExerciseContainer:490` 那条 `reportCallback = reportAfterSaveRef.current ?? afterSave`
改哑 → 场景 12/14 必须红"。今天实跑两次，**这条路在当前机器上拿不到可信结果**，证据如下：

1. 第一次改哑（无字面量）→ 跑 `--only=14` **仍然 47 条全绿**。绿本身无法定论：
   产物可能根本没吃到改动（陈旧产物只会维持绿）。
2. 于是换成带 ASCII 哨兵 `'BF004MUTANTMARKER'` 的等价改法，轮询 `../weapp-dist` **8 分钟零命中**；
   同期 `subpackages/learn/pages/exercise/index.js`（含 `exercise-container__immediate-button`，就是
   `ExerciseContainer` 编进去的那个文件）**mtime 从 11:03 前进到 11:23**、15 分钟内有 58 个产物文件被重写。
   ⇒ **mtime 新、内容旧**：这就是 `weapp/AGENTS.md` 记过的"静默陈旧"形态，只是发生在共享 watch 上。
3. 持有构建的是**另一会话的 `pnpm dev:weapp --watch`**（PID 10359，无 `WEAPP_DIST` 覆盖）。
   按同一份约定，不能清整个 `node_modules/.cache/webpack`（会连别人的 dev 桶一起撞裂），
   也不能在同桶上再跑一次一次性 `taro build`；不去 kill 对方的进程。
   ⇒ 结论：**共享产物归别人持有时，页面级变异两侧都不可信**（绿是假绿，红也未必是自己造出来的红）。
   本轮源码在每次实验后按散列恢复（`73e3099…`），产物始终没被写进变异，另一会话没被我影响。

因此本批把反向对照做在**纯函数层**（node 里跑，完全可控），页面那一半沿用真实跑绿的场景证据：

- 场景 12（真后端）：`S.exercise.footerButton`「查看报告」点一次 → 断 `learn/pages/report` —— **48 条、15.1s 通过**。
- 场景 14（mock 流以 `no_find_question` 收场，即题库不足提前结束）：末题点一次 → 断落报告页 +
  不停在「正在加载下一组题目」+ 汇总只提交一次 + 报告路由参数 —— **47 条、32.1s 通过**
  （开局一步 automator 导航未生效由页面内 `wx.reLaunch` 兜住，记一条 BF-009 降级，不改本条结论）。
  两条的断言条数与 09-25/09-26 的记录逐条一致。日志：`logs/page-12-14.log`。
- **诚实边界**：12/14 这轮绿是在**抽函数之前**的已提交产物上拿到的；抽函数是行为等价重构，
  改完后**没有**在同一产物上复跑（复跑只会量到旧代码，反而更像证据）。等构建权归一后应补一次 `--only=12,14`。

## 结论范围

- 「点一次直接进报告」的**落点**由 12/14 的页面断言覆盖；「不切回第 1 题」这条**决策**由本批
  `resolveSubmitReviewIndex` 的 5 条用例 + 5 个变异覆盖，其中 M1 就是"修复没做过"的等价物。
  两半合起来才是 BF-004 的闭环，任何一半单独都不够。
- 真机未验：BF-004 的原现象在开发者工具模拟器即可复现（保存后重置下标），真机走的是同一段前端代码；
  本轮没有单独填 RV 条目。
