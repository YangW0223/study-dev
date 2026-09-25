# C-4 / generated-content-drift-blind（② 栏漏看生成物内容 = 假通过）

- 交付项：C（契约三栏报告 `study-dev/scripts/contract-diff.mjs`，第 2 栏"生成物是否落后指定快照"）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 2026-09-25 23:45:14 +0800
- 关联方案：《三端自动化测试实施方案》第一批 C 第 2 条（用项目锁定生成器 + 显式 head 快照在临时目录生成后与已提交生成物比较）与"最小夹具：旧生成物一例"
- 覆盖范围与不证明的内容：只证**② 栏会比较文件内容**，且这一条有单元测试兜住。**不证明** 生成器本身可用（它跑不起来的 BLOCKED 路径只做过一次真跑，见下），也不证明 weapp 快照等于运行中后端的最新契约 —— 后端新鲜度未验证。

## 为什么单独立这条

做这条控制前，② 栏在 10 条用例里**完全没有覆盖**：只有真的调用一次生成器才会走到比较逻辑。
为了让它能被证伪，先把比较部分从 `generatedDrift()` 里抽成导出的纯函数
`diffGeneratedTrees(generatedDir, committedDir)`（同一批文件里第 452 行起），补 2 条用例，
用例数 10 → 12。抽取只搬代码、不改判定顺序与文案。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study-dev` HEAD `81a052a`；`scripts/` 两个文件为未跟踪新文件；并行会话 `AGENTS.md` 改动未进副本 |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 不涉及 |
| 测试、被变异源码、夹具、配置路径与散列 | `scripts/contract-diff.mjs` `3f7d1b1d…`、`scripts/tests/contract-diff.test.mjs` `c2211c8e…`（见 `input-sha256.txt`）。单测夹具在测试内用 `mkdtempSync` 现造两棵目录树；真输入夹具见下 |
| lock 文件散列、runner 与工具链版本 | 无 lock；`node --test` / node v24.19.0。② 真跑用项目锁定的 `openapi-ts-request` 生成器，经 `npx --no-install openapi` 调用 weapp 的 `node_modules`（不新装、不联网） |
| OS / 容器镜像 / 非敏感测试配置 | macOS 26.7（arm64）；无容器；`apiDocsUrl` 被改写成 `http://127.0.0.1:1/never-fetch`，确保生成器**取不到网络也会报错而不是静默回退**；无凭据 |
| 隔离副本起始内容与目标工作树相同的证据 | `/private/tmp/sd-mut-m4-generated-content-blind`，`start-cmp.txt` = START-SAME-SOURCE / START-SAME-TEST |
| 只读性核对 | ② 真跑前后对 `weapp/src/services/gen` 全部 .ts 做链式散列：`99cc3f7fbf97d666` → `99cc3f7fbf97d666`（未变），生成写在 `mkdtemp` 临时目录并即时删除 |

### 真输入夹具（一次性，未入库）

`/tmp/sd-c-drift-fixture/` = weapp 的 `src/services/gen` 整份拷贝 + `openapi-ts-request.config.js` + `api-docs.json` + `node_modules` 软链，
再往 `src/services/gen/index.ts` 末尾追加 `export const STALE = 1;` 伪装"生成物落后于快照"。
**共享 weapp 工作树未被改动**（扰动只发生在 /tmp 副本里）。
复跑命令（cwd=`/Users/yang/Desktop/Projects/emab`）：

```bash
node study-dev/scripts/contract-diff.mjs --base weapp/api-docs.json --head weapp/api-docs.json \
     --weapp /tmp/sd-c-drift-fixture --generated-drift
```

## 三次运行（node:test 侧）

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志文件 |
| --- | --- | --- | --- |
| 基线（隔离副本） | `node --test scripts/tests/contract-diff.test.mjs`（cwd=`/private/tmp/sd-mut-m4-generated-content-blind`） | 0；tests 12 / pass 11 / fail 0 / skip 1 | `logs/baseline.log` |
| 基线（工作树，未变异对照） | 同一命令（cwd=study-dev） | 0；tests 12 / pass 12 / fail 0 / skip 0 | `logs/baseline-worktree.log` |
| 变异后 | 副本内改 `scripts/contract-diff.mjs` 后同命令同目录 | 1；tests 12 / pass 10 / **fail 1** / skip 1 | `logs/mutant.log`、`mutation.patch` |
| 恢复后 | `cp` 回原字节 → `cmp` RESTORE-OK → 同命令同目录 | 0；tests 12 / pass 11 / fail 0 / skip 1 | `logs/restored.log`、`restore-cmp.txt` |

- 变异 diff 文件：`mutation.patch` —— `else if (readFileSync(a,"utf8") !== readFileSync(b,"utf8"))` 前置 `false &&`（源码第 464 行），等价于"② 只比文件名，不比内容"
- 预期捕获它的用例 / 断言：`② 生成物漂移：三类差异各归一类，相同两棵树报"无漂移"` 的 `assert.equal(diffs.length, 3, …)`（测试第 207 行）
- 实际失败断言与日志位置：`logs/mutant.log` → `contract-diff.test.mjs:207:10`，`2 !== 3`，断言消息里能看到只剩"新生成 / 不再生成"两条，`内容不同：svc/changed.ts` 消失
- 排除假红的证据：变异后 tests 仍 12，其余 10 条通过；"相同两棵树报无漂移"与"缺目录按空树比"两条未受影响，说明红的是内容比较分支本身
- 原字节恢复的 cmp 命令 / 结果：`restore-cmp.txt` = `RESTORE-OK`，随后副本 11 pass / 0 fail

## 真输入侧的配对运行（不是 runner 报告，是工具输出）

| 输入 | 工具 | ② 栏结论 | 日志 |
| --- | --- | --- | --- |
| 真实 weapp（未扰动）+ head=weapp 快照 | 交付版 | **一致**（两栏都一致） | `tool-run-real-repo.log` |
| 扰动夹具（gen/index.ts 多一行 STALE） | 交付版 | **有漂移**：`内容不同：index.ts` | `tool-run-perturbed-fixture.log` |
| 同一扰动夹具 | 本条变异版 | **一致** ← 真实假通过 | `tool-run-perturbed-fixture-mutated.log` |

第三行就是这条控制想钉住的东西：一个"只比文件名"的实现，对着确实过期的生成客户端会平静地报"一致"。

## 既有失败、跳过、覆盖缺口和证据缺口

- `③ 能按路径字面量与生成函数名定位消费点` 在副本内 skip（需要真实同级 `weapp/`），工作树那次通过。
- 一次性夹具在 `/tmp`，重建步骤只写在本文档；将来若把"过期生成物"做成仓库内最小夹具，应改由 `node --test` 直接驱动（现在兜住该分支的是 `diffGeneratedTrees` 的两条单测，不是这个 /tmp 夹具）。
- `--generated-drift` 走真生成器的端到端路径**没有**自动化覆盖：本轮共跑 3 次，全部为人工执行、日志留档；生成器启动失败时的 BLOCKED 分支未证伪。
- 后端新鲜度未验证：②只回答"生成物 vs 给定快照"，不给"快照 vs 运行中后端"。

## 验收结论

- 目标用例基线通过 → 目标行为改错后断言失败 → 恢复后通过：**成立**
- 实际交付版本与本证据一致：**是**（同批散列 `3f7d1b1d…` / `c2211c8e…`；② 的抽取即本次交付内容之一）
- 自动化验收：工作树 12/12
- 页面/真机回归：不涉及
- 未完成项及下一步：把仓库内"旧生成物"夹具补成正式用例；若连续两次契约变更都用不到 ②，按方案 §3 停止扩面条件收缩这一栏
