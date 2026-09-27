# FIX-BF029-030 / 变异一：报告入口判定退回"只认 normal"

- 交付项：weapp 模块练习断流收场（BF-030 ② + BF-029 文案去归因）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder agent，2026-09-27 21:13–21:28 +0800
- 关联：`study-dev/bugfix.md` BF-030（组末点「继续」保存成功却掉回第 1 题）、BF-029（断流文案在真机判不准原因）
- 覆盖范围与不证明的内容：证明**单测**盯住了「断流也算报告入口」这条判定；
  **不证明** E2E 能区分这条判定（见下"结论"，这一轮实测它区分不了）。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `weapp` HEAD `fa628a1`；工作区仅本次 Phase 1 的 6 个文件被改（无他人 WIP） |
| 被变异源码 | `src/utils/modulePractice.ts` 原始字节 SHA-256 `1d473ac1bb83…`（存档副本 `../../modulePractice-pristine.txt` 未留，靠 git + 本目录 patch 还原） |
| 测试 | `tests/utils/modulePractice.test.ts`（29 条）；E2E 场景 15 |
| 工具链 | node v24.19.0 / pnpm 12.5.1 / vitest 4.1.11 / IDE 2.01.2510290 + 基础库 3.17.3；dev 后端 2097 在线 |
| 构建 | 每次变异后 `rm -rf node_modules/.cache/webpack`（首轮已清）+ `NODE_ENV=development npx taro build --type weapp`，产物 `../weapp-dist` |
| 变异施加位置 | **共享工作树原地**（同 FIX-HARNESS-IDENTITY 里写明的那条偏差：E2E 只认仓库路径，隔离副本取不到；窗口短、结束按字节 cmp 还原） |

## 三次运行

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `STUDENT_MOBILE=… pnpm e2e -- --only=14,15,16,18,19` | 0 / 5 通过、207 条、有缺口 1（16 的 BF-009 降级） | `logs/baseline.log` |
| 变异后（单测） | `npx vitest run tests/utils/modulePractice.test.ts` | **1** / 1 failed｜28 passed | `logs/mutant-unit.log` |
| 变异后（E2E） | `STUDENT_MOBILE=… pnpm e2e -- --only=15` | 0 / 37 条通过 | `logs/mutant.log` |
| 恢复后 | 同 E2E 命令 + 同单测命令 | 0 / 37 条；0 / 29 条 | `logs/restored.log`、`../…/restored-unit.log` |

- 变异 diff：`mutation.patch` —— `isModuleReportEntryAtLastQuestion` 收回成 `streamEndReason !== 'normal' → false`（即修复前语义）。
- 预期捕获它的用例：单测「断流收场与正常结束同等对待」；E2E 场景 15 的落点断言。
- 实际：单测如预期红；**E2E 仍然绿**。原因不是断言空转，而是 BF-030 的另一处改动（组末 pending 收场
  现在带 `navigateToReport`）独立把落点救回来了 —— 场景 15 的断流发生在**答题之前**，点组末按钮时
  走的是按钮路径，而按钮路径的收场结果由两处共同决定。这条结论由
  `../20260927T213200+0800-finish-drops-report-callback/` 反向验证（那次只去掉①，15 也绿）。
- 排除假红：变异轮的失败行就是目标用例本身（`断流收场与正常结束同等对待` expected true received false），
  其余 28 条照常通过，非环境/加载失败。
- 恢复核对：`cmp` 原字节通过 + 同一命令复现基线（15 = 37 条、单测 = 29 条）。
- 脱敏：日志内无手机号、无 token；手机号仅命令行内联。

## 结论

BF-029（文案）与 BF-030②（判定）在单测层被钉住；**落点的端到端证据目前只到"结果正确"，不到"哪一处修复在起作用"**。
要拆开，得给场景加"组末点继续之后才断流"的第二子流程（见同目录另一份 record 的缺口说明）。
