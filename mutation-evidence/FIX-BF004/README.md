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
2. 于是换成带哨兵的等价改法，第一次用字符串字面量比较 `'BF004MUTANTMARKER' === 'BF004MUTANTMARKER'`，
   轮询 `../weapp-dist` **8 分钟零命中**；同期 `subpackages/learn/pages/exercise/index.js`
   （含 `exercise-container__immediate-button`，就是 `ExerciseContainer` 编进去的那个文件）mtime 从
   11:03 前进到 11:23、15 分钟内有 58 个产物文件被重写。当时据此写成"mtime 新、内容旧 = 静默陈旧"，
   **这个归因是过早下的，且判据本身有缺陷**：那种哨兵里的字面量会被 SWC/babel **常量折叠**掉，
   产物查不到属正常，零命中不能证明"没吃到改动"。
3. 11:3x 换**不可折叠哨兵**复验（在 `ExerciseContainer` 模块顶层加
   `globalThis.__BF004SENTINEL77__ = 'BF004SENTINEL77'` —— 对全局赋值有副作用，优化不掉），
   3 分钟内产物仍**零命中**。⇒ 结论回到"这台共享 watch 不吃我的写入"，
   但**归因不是 webpack 缓存陈旧**，而是 watch 侧对新改动没有产生可观测的产物变化；
   两种说法的区别要说清，因为处置不同：前者清自己的缓存桶即可，后者必须对方重启 watch 才行。
   这轮实验同时留下一条通用判据，已写进 `weapp/AGENTS.md`：哨兵必须不可折叠，只看 mtime 不算数。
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

## 偏差（如实记）

- 变异施加在纯函数文件原地（node 侧 `vitest`，不涉及产物），每次恢复后 `cmp` + 散列核对，五个变异都恢复到
  `modulePractice.ts` = `bfb4c666…`。
- **一次自己造成的事故已修正**：哨兵实验的 `trap` 恢复指向**早于本次重构**的 `ExerciseContainer` 快照，
  实验结束时把已提交的重构（HEAD `2791fb8`）从工作树里抹掉了 —— 散列/`cmp` 只保证"回到那份快照"，
  不保证"回到当前应有状态"。发现后按 `git checkout -- <file>` 从 HEAD 取回，复跑 `pnpm test` 606 条绿，
  并确认该文件不再出现在 `git status` 里。规矩已写进 `weapp/AGENTS.md`。
- BF-003 的场景 23 首跑把自己的分流错读成前端回归（`no_find_question` 早于比较点落进流里），
  第二轮才修成 DATA —— 记在这里，免得后来者把那次 FAIL 当成 BF-003 的复现证据。

## 页面级变异（2026-09-29 12:37 补齐，本批最终结论以此节为准）

上面那节"没有页面级变异"**已被本节取代**。12:37 复测发现那台共享 watch 开始正常吃写入了
（同一个不可折叠哨兵**5 秒**就进产物；11:3x 时 180 秒零命中）—— 所以"watch 不吃我的写入"是**时段性状态**，
不是恒真；处置办法是每次实验前先用哨兵量一次送达，而不是记住"这台机器不行"。

做了 `ExerciseContainer:490` 的页面级变异（`reportCallback = reportAfterSaveRef.current ?? afterSave`
→ `reportCallback = undefined`，等价于 BF-004 的修复没做过）+ 顶层 `globalThis.__BF004PAGE_MUTANT__` 哨兵：

1. **第一次跑 `--only=14` 仍然 47 条全绿 —— 那是场景自己的假绿，不是变异存活。**
   日志原话：`✓ 收卷前后共只提交一次汇总（作答 5 题，补的那一下点击也落到了按钮上）`。
   原因在断言顺序：14 是「点一次 → 等汇总请求 → **再补点一次** → 才断落点」。
   第一下没跳的时候，补的那一下走的是 `submitted` 之后的 `handleFinish()` → 直接 `navigateToReport()`，
   **根本不经过 :490** —— 于是把 BF-004 的原症状（要再点一次才进报告）当场盖住了。
2. 把落点断言前移到补点**之前**（`组末只点一次就直接进本次报告（BF-004）`）后重跑同一变异：
   **✗ 失败，27 条断言已过**，读数逐字：
   `组末只点一次就直接进本次报告（BF-004）不符：实际 subpackages/learn/pages/exercise/index｜预期含 learn/pages/report（等待 8000ms）`
   —— BF-004 的现象在页面层确定性重现，变异被杀。
3. 恢复源码（`git checkout --`，工作树=HEAD）→ 等产物里哨兵消失（12:42 的干净构建）→ 复跑
   `--only=12,14`：**12 通过 48 条、14 通过 48 条**（14 由 47 增至 48，多的就是这条新断言），合计 96 条。
   这一轮也是 BF-004 抽纯函数之后**第一次在吃到该重构的产物上**复跑，上面那节留的"未复跑"欠账已清。

顺带一条同样重要的推论：**12 那条「点 footerButton『查看报告』一次 → 落报告页」的断言，吃的也不是 :490**
—— 全错收场先经 `handleSubmitPaper(true)`（不带 afterSave）保存、`submitted` 已置真，
按钮那一下走的是 `handleFinish()`。所以 12 对 BF-004 也只是相邻证据，不是判据；
真正的判据是 14 前移后的那条。**教训：落点断言不能排在"会自我补救的补点/重试"之后。**

## 结论范围

- 「点一次直接进报告」的**落点**由 12/14 的页面断言覆盖；「不切回第 1 题」这条**决策**由本批
  `resolveSubmitReviewIndex` 的 5 条用例 + 5 个变异覆盖，其中 M1 就是"修复没做过"的等价物。
  两半合起来才是 BF-004 的闭环，任何一半单独都不够。
- 真机未验：BF-004 的原现象在开发者工具模拟器即可复现（保存后重置下标），真机走的是同一段前端代码；
  本轮没有单独填 RV 条目。
