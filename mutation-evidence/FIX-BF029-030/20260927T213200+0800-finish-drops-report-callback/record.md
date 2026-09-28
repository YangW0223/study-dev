# FIX-BF029-030 / 变异二：组末 pending 收场不带报告回调（09-27 **存活** → 09-28 补覆盖后**被杀**）

- 交付项：weapp BF-030 ① —— 断流在「组末已点继续、进入等待态」之后才到达时的收场
- 证据用途：实际交付 + 缺口登记（09-27）→ 缺口回填验收（09-28）
- 结论先说：**09-27 这条变异谁都杀不掉（单测 29 条全过、场景 15 37 条全过）；
  09-28 给场景 15 补上第二子流程 ⑥ 之后，同一条变异被且只被新断言杀掉。**

## 2026-09-27：为什么当时存活

被改的那一行只在**组末 pending 收场**路径上生效：用户先把组末的「继续」点下去、进入
`waitingForNextGroup`，**之后**流才断。场景 15 的断流是 mock 规则里的 `endWith: 'networkError'`，
在推完首组时就到了，页面从没进过等待态；点组末按钮时走的是另一条路（`handleEndAction`
→ `handleSubmitPaper(true, navigateToReport)`），所以 ① 改不改都绿。
BF-030 账上原本就写过这条缺口（"场景 15 只断到'断流后页面有出口'，没断'组末点继续之后落在哪一题'"），
本轮实测把它从"推断"变成"量过"。

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `STUDENT_MOBILE=… pnpm e2e -- --only=14,15,16,18,19` | 0 / 5 通过、207 条 | `logs/baseline.log` |
| 变异后（E2E） | `STUDENT_MOBILE=… pnpm e2e -- --only=15` | **0** / 37 条通过 —— 变异存活 | `logs/mutant.log` |
| 变异后（单测） | `npx vitest run tests/utils/modulePractice.test.ts` | 0 / 29 条 —— 变异存活 | `logs/mutant-unit.log` |
| 恢复后 | 同 E2E + 同单测 | 0 / 37 条；0 / 29 条 | `logs/restored.log`、`logs/restored-unit.log` |

当时本目录还留了一段「补法（下次做，不在本轮）」，09-28 就是照它做的，那段已并入下面的正文。

## 2026-09-28：补覆盖后重跑同一条变异

### 补了什么

`weapp/scripts/e2e/scenarios/15-module-offline.mjs` 加第二子流程 ⑥（37 → **72** 条断言）：
推流规则**不带** `endWith`（流保持活着）→ 换 `e2e-offline-b` 前缀重新进模块练习、答完首组 5 题 →
组末点「继续」并断 `group-loading` 出现、且**这一步不许有汇总提交**（防止流被提前判结束、
后面全部空转）→ 此时用 `pushStreamChunks` 补一条 `no_find_question`，断 `hit === 1`
（0 就是没送达）→ 断这条事件真出现在 SSE 记录里（读不到就抛，不判过）→ 等汇总出现 →
**断落在 `learn/pages/report`**（这条就是原缺口）→ 断整个第二子流程只提交一次汇总。
逐题提交的对账改成按 a+b 全集（请求记录是整场景累计的，只报本轮 5 题会把上半程记空）。

### 输入身份（09-28 复跑）

- `weapp` HEAD `db91401`；场景文件 SHA-256
  `2d76b012b1c5502d1a16a342768e0a81ae04f5ff4e8b6ad70988d904cf6cf484`
- 被变异源码 `src/subpackages/learn/pages/exercise/components/ExerciseContainer/index.tsx`，
  恢复后的字节 SHA-256 `f3fff2d8f880b7f7e014f5f01ccd84d366fe20f01cb3879fd750cae95191e9fb`
  —— 与 09-27 记录里的原始字节**逐位一致**，恢复不是靠"看起来一样"确认的。
- 变异 diff：`logs-20260928/mutation-20260928.patch`（与 `mutation.patch` 同一处，注释尾不同）
- 构建：`NODE_ENV=development npx taro build --type weapp` → `../weapp-dist`

### 三次运行（09-28）

| 阶段 | 命令 | 结果 | 日志 |
| --- | --- | --- | --- |
| 变异后（E2E） | `STUDENT_MOBILE=… pnpm e2e -- --only=15` | **1** / 70 条已过，红在「组末点「继续」之后才断流：收卷要直接进报告（BF-030 ①）不符：实际 `subpackages/learn/pages/exercise/index`｜预期含 `learn/pages/report`（等待 25000ms） | `logs-20260928/mutant-after-probe.log` |
| 恢复后 | 同 E2E | 0 / 72 条通过、44.6s | `logs-20260928/restored-after-probe.log` |

**09-28 只重跑了 E2E，没有重跑单测**：单测那条「29 条全过、杀不掉」沿用 09-27 的实测（`logs/mutant-unit.log`），
因为 ⑥ 补的是场景侧、`tests/utils/modulePractice.test.ts` 一行未动，重跑不会改变结论。
这条分工在下面的结论范围里再说明一次，不当作今天的复证。

- 前 70 条（含 ①~⑤ 的按钮路径报告断言）在变异下**照常全绿**，与 09-27 的存活表现一致；
  新增的 ⑥ 那条是唯一变红的断言 —— 说明它钉的就是那条分支，没有顺带把别的检查也搞红。
- 排除空转：变异下红的是**页面栈读数**（停在练习页），不是超时前的噪声；
  `no_find_question` 的 `hit === 1` 与事件到达两条前置断言都先过了，路径确实走到。

## 两处必须披露的偏差

1. **变异仍然施加在共享工作树原地**（不是隔离副本），与 09-27 同一条偏差，批内已知。
2. **恢复出过一次事故**：收尾脚本还按 09-27 的方式从 `/tmp/mut-bf029-030-20260927/pristine/index.tsx`
   取原始字节，而那个 `/tmp` 目录已被清理 —— `cp` 报 `No such file or directory`、退出码 1，
   变异行就留在了工作树里。09-28 是用反向 Edit 把那一行改回去，再以 `git diff -- src/` 为空 +
   上面的字节 SHA 确认恢复的。教训：**`/tmp` 里的 pristine 副本不是恢复手段，`git` 才是**；
   变异前确认目标文件对 HEAD 无差异，收尾按 HEAD 取回。
   那次失败的 1 行日志当时被写成 `restored-after-probe.log`，容易被误读成"恢复后重跑红了"，
   现已换成真正的恢复绿跑（72 条）；09-27 当天的恢复证据不受影响，仍看 `logs/restored.log`。

## 顺带量到的一条环境事实（记进 BF-009，不算回归）

恢复后连跑 15 连红三次，签名是**业务侧** `navigateTo` 回调 `fail:navigateTo:fail timeout`
且页面栈真的没动（练习页 → 报告页那一次），同一轮的 `navigateTo(exercise)` 同样是
`fail timeout` 但页面却换了；随后跑一轮 `--only=14`（同样落报告页）全绿，再跑 15 连绿两次（各 72 条）。
`有缺口 0` 说明 `ctx.open` 自己没察觉——runner 的会话恢复只兜 `ctx.open` 的导航，**业务代码发出的
导航没有兜底**。这与 BF-009 同族但落点不同：以前记录的都是自动化/前置的跳转，这次是页面自己的
`navigateTo`。已就地补进 `../../../bugfix.md` 的 BF-009。

## 结论范围

- BF-030 的 ①（组末点继续之后才断流要落在报告页）**现在有自动化证据**，且由一条会红的断言钉住。
- 变异二被场景 15 杀掉；**单测仍不覆盖这一路径**（29 条全过），这是刻意留下的分工：
  该分支的行为依赖 React 状态推进，纯函数层判不到。
- 只在开发者工具模拟环境验证，**真机未复跑**；BF-030 账上真机那条仍开着。
