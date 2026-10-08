# FIX-E2E-TIMER-CALIBRATION：校准第 4 项「定时器漂移」的反向对照

- 交付项：weapp E2E 新增第 7 条校准契约 `timer`（定时器漂移读数），无头化调研的**步骤 3**
- 证据用途：**实际交付**，但**判定未生效** —— 阈值 `E2E_TIMER_P95_MS` 未登记时该契约恒 `pass`、只落读数
- 执行者 / 时间：Qoder 代理，2026-10-08 12:40–12:41 +0800
- 关联：[上一批 FIX-E2E-OBSERVE-SCOPE](../FIX-E2E-OBSERVE-SCOPE/20261008T120650+0800/record.md)（步骤 1，零文件重叠）；`weapp/AGENTS.md`「校准预检」段
- 覆盖范围与不证明的内容：只证明**判定与统计量本身会红**。不证明「窗口挪出内屏真的会触发定时器节流」这个前提，也不证明探针在真 app realm 的实际耗时 —— 两项都需要 IDE，本批未跑

## 为什么要加第七条

其余六条契约全是**请求-响应式**调用：harness 发一次、等回报。而 B2（准无头）真正的风险形态是"窗口被合成器判为不可见 ⇒ 该上下文定时器被节流"，这恰恰**不会**让请求-响应式契约变红（重度节流才会撞到 SSE/mock 那条的 `delayMs` 排队）。可这套判据里有真实定时器在跑：登录页 800ms `navigateBack`、设置页 600ms `switchTab`、模块流 20s 心跳与空闲看门狗、mock 推流 `delayMs`。没有这条绊线，B2 的失效会以"导航族间歇降级"的形式出现在场景层，混进每轮 5 条的族容差里——即最难排查的那种形态。

**量纲**：10ms 连排 30 拍为主读数 + 100ms × 5 拍交叉验证。不用 1000ms —— 轻度节流的签名是"隐藏上下文里定时器最多 1 次/秒"，一秒的定时器在这个 clamp 下偏差近零，**量不到**；10ms 的连排才能把 clamp 显出来。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty | `weapp` HEAD `5b6ad96e44cf`；dirty = 十个文件（本批四个 + 上一批六个），见 [inputs.json](inputs.json) |
| WIP 可取回 | [delivery.patch](delivery.patch)（403 行 / **7 文件**：本批四个代码与测试文件 + 三个文档）；HEAD 纯净导出 + `patch -p1` → 七个文件 `shasum -c` **全部 OK**（[logs/delivery-patch-apply.log](logs/delivery-patch-apply.log)）。文档那份 diff 是「截至现在的文档态」，同时含上一批的文字，因此**上一批归档里 AGENTS.md / testing-guide.md 的 sha256 已过期**（那批的四个代码文件仍逐字节一致，12:41 复核 OK） |
| 被变异文件 | 只有 `scripts/e2e/calibrate.mjs`；测试 `calibrate.test.ts` / `env.test.ts` |
| lock / 工具链 | `pnpm-lock.yaml` `58b4f027…`；Node v26.7.0、vitest 4.1.11；依赖未动 |
| 隔离副本 | `/tmp/mut/weapp-timer-cal`（`git archive HEAD` + 拷入十个未提交文件 + `node_modules` 软链），十个文件逐个 `cmp` 通过 |
| 构建过程的一处自错 | 第一次建副本用 `for f in $FILES`，**zsh 不对未加引号变量分词** ⇒ 一个文件都没拷进去、`cmp` 报"副本与树不一致"。改 `while IFS= read -r` 重建后通过。如实记在这里，不写成"一次成功" |

## 四次运行

命令：`npx vitest run tests/scripts/e2e/calibrate.test.ts tests/scripts/e2e/env.test.ts --reporter=dot`（副本目录内）

| 阶段 | 退出码 | 用例数 | 红的目标用例 | 日志 |
| --- | --- | --- | --- | --- |
| 基线 | 0 | 43 passed | — | [logs/baseline.log](logs/baseline.log) |
| N1 阈值分支短路 `if (true)` | 1 | 3 failed | p95 超阈值→degraded ／ p95 在阈值内→pass ／ 正常回报才走判定 | [logs/N1.log](logs/N1.log) |
| N2 缺拍数当正常 | 1 | 1 failed | 拍数不够 → degraded | [logs/N2.log](logs/N2.log) |
| N3 分位恒取最小 `sorted[0]` | 1 | 1 failed | 统计量按排序取位 | [logs/N3.log](logs/N3.log) |
| N4 探针跑不完洗成 pass | 1 | 1 failed | 探针没跑完 → degraded | [logs/N4.log](logs/N4.log) |
| 恢复（`cmp` 原字节） | 0 | 43 passed | — | [logs/restored.log](logs/restored.log) |

四个 `mutants/*.patch` 都做了回放：`patch -p1` 施加到交付态后的 sha256 与运行期记录**逐一相符**（`4beb66e9… / 2a9599b3… / 5dc3f8a5… / 637f1f22…`）。排除假红：每段都有非零数量的**目标断言**失败（不是编译失败、不是零用例），且 N1 一次杀三条说明判定分支与两条读数分支都真在被断言覆盖里。

交付态全量（共享工作树，非变异实验）：**52 文件 / 822 条全绿**（本批 +11：calibrate 10 + env 1）、`pnpm typecheck` 退出 0、`pnpm lint` 退出 0。

## 定级为什么是 degraded 而不是 fail

按 `libversion` 的既有先例——它也不测契约、只核对"声明 == 实跑"，不一致记 degraded 进严格账（`--strict` 与 `--gate` 都拦）。定时器漂移同样纯环境成因，判 `fail` 会**中止整轮**，叠上 pre-push「默认算代码、保守全跑」的方向就变成"push 被一台机器的显示器卡死"。所以 `timer` 走 `degraded → runGaps → 严格账`，不设 `exemptFromGaps`（截图那类证据项才豁免）。

**未登记阈值前的行为**：`pass`，detail 里明写「阈值未登记（E2E_TIMER_P95_MS），本契约只落读数不判定」。这是刻意的——AGENTS.md 要求族标记/容差变更先在 `doc/test-cases.md` §4 登记依据，拿没对过账的数当门禁等于用一条新噪声去拦整轮。

## 代价（计算值，未实测）

名义探针耗时 ≈800ms（10ms×30 + 100ms×5）；`--strict` 隔离模式每场景一次校准 ⇒ 23 场景名义 +18s。**这个数必须先用真 IDE 压一遍再谈登记阈值**；若实测明显高于名义，取舍是砍掉慢组或让 `timer` 每轮只跑一次，而不是把阈值放宽。

## 验收结论与未完成项

- 目标用例基线通过 → 改错后目标断言失败 → 恢复后通过：**成立**。
- 共享工作树未施加变异：`cmp` 与交付态一致、`grep MUTANT scripts/e2e/` 为 0 命中。
- 自动化：node 侧完成；**真 IDE 未跑**（并行会话占用 `../weapp-dist` 与开发者工具）。页面/真机：不涉及。
- 待办：① 冒烟实测探针耗时与轻度节流下的 p95 分布 → ② 按分布定阈值（建议基线 p95×2）并把依据登记进 `doc/test-cases.md` §4 → ③ 设 `E2E_TIMER_P95_MS` 才让这条真正拦。三步没走完之前，B2 仍不能当默认跑法。

## 提交后补记（2026-10-08 14:2x）

weapp 的 pre-commit 钩子（husky → lint-staged）对暂存 `.ts` 跑了 `eslint --fix` + `prettier --write`，**本归档记录的测试文件哈希因此与最终提交不一致**（`.mjs` 源码四个文件逐字未变）。提交后复跑 `pnpm test` = 52 文件 / 822 条全绿、`typecheck` 与 `lint` 退出 0；`delivery.patch` 仍可逐字节还原提交前工作态，实际提交在其上多了一层格式归一化。对应提交：weapp `c14ff08` / `d3c2f7a` / `f9b7a6e`。详见 `inputs.json` 的 `post_commit_hook_drift`。
