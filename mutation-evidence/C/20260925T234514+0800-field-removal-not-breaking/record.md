---
名称：C-1 / 响应字段删除被降级为兼容
---

# C-1 / field-removal-not-breaking（响应字段删除 = 破坏性）

- 交付项：C（契约三栏报告 `study-dev/scripts/contract-diff.mjs`）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 2026-09-25 23:45:14 +0800
- 关联方案：《三端自动化测试实施方案》第一批 C 第 1 栏"字段类型/可空/删除"；无 BF 关联
- 覆盖范围与不证明的内容：只证"删掉响应字段会被判破坏性"这一条分类规则被断言盯住。**不证明** ②③ 栏正确（另三条见同级目录），也不证明真实后端某次提交没有删字段。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study-dev` HEAD `81a052a`；工作树 dirty：并行会话的 `AGENTS.md` 改动（与 C 无关，未进副本），本交付的 `scripts/contract-diff.mjs`、`scripts/tests/contract-diff.test.mjs` 是**未跟踪新文件**（HEAD 里没有） |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 不涉及 —— C 不依赖任何 WIP；副本只复制上面两个文件 |
| 测试、被变异源码、夹具、配置路径与散列 | `scripts/contract-diff.mjs` `3f7d1b1d…`、`scripts/tests/contract-diff.test.mjs` `c2211c8e…`（完整值见 `input-sha256.txt`）；夹具全部内联在测试文件里，无外部夹具 |
| lock 文件散列、runner 与工具链版本 | **无 lock 文件**：study-dev 无 package.json，工具只用 node 内置模块 + `node:test`；runner = `node --test`（node v24.19.0） |
| OS / 容器镜像 / 非敏感测试配置 | macOS 26.7（arm64）；无容器、无网络、无凭据；`--generated-drift` 本条不跑（见 C-4） |
| 隔离副本起始内容与目标工作树相同的证据 | `/private/tmp/sd-mut-m1-field-removal`，起始 `cmp` 见 `start-cmp.txt`（START-SAME-SOURCE / START-SAME-TEST） |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志文件 |
| --- | --- | --- | --- |
| 基线（隔离副本） | `node --test scripts/tests/contract-diff.test.mjs`（cwd=`/private/tmp/sd-mut-m1-field-removal`） | 0；tests 12 / pass 11 / fail 0 / **skip 1** | `logs/baseline.log` |
| 基线（工作树，未变异对照） | 同一命令（cwd=`/Users/yang/Desktop/Projects/emab/study-dev`） | 0；tests 12 / **pass 12** / fail 0 / skip 0 | `logs/baseline-worktree.log` |
| 变异后 | 副本内改 `scripts/contract-diff.mjs` 后同命令同目录 | 1；tests 12 / pass 10 / **fail 1** / skip 1 | `logs/mutant.log`、`mutation.patch` |
| 恢复后 | `cp` 回原字节 → `cmp` RESTORE-OK → 同命令同目录 | 0；tests 12 / pass 11 / fail 0 / skip 1 | `logs/restored.log`、`restore-cmp.txt` |

- 变异 diff 文件：`mutation.patch` —— 字段删除分支 `level: BREAKING` → `level: NON_BREAKING`（源码第 255 行）
- 预期捕获它的用例 / 断言：`① 响应字段删除 = 破坏性` 的等级断言 `assert.equal(found[0].level, "破坏性")`（测试第 55 行）。它前一行的"finding 数量 = 1"故意先通过，红点是**等级判错**而不是"找不到条目"
- 实际失败断言与日志位置：`logs/mutant.log` → `contract-diff.test.mjs:55:10`，`AssertionError: '兼容' !== '破坏性'`
- 排除编译/环境失败、零用例等假红的证据：变异后 tests 仍 12，其余 10 条照常通过（skip 那条基线里也 skip），退出码 1 来自目标断言
- 原字节恢复的 cmp 命令 / 退出码或散列结果：`restore-cmp.txt` = `RESTORE-OK`（cmp 退出码 0），随后副本重跑回到 11 pass / 0 fail
- 共享工作树未被施加变异的核对结果：工作树基线 `logs/baseline-worktree.log` 12/12 通过；本批四条变异只在 `/private/tmp/sd-mut-m{1,2,3,4}-*` 内执行
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：① `③ 能按路径字面量与生成函数名定位消费点` 在副本内**显式 skip**（需要真实同级 `weapp/`），只有工作树那次有信号；② "字段类型变化/可空性变化"由同栏另一条用例覆盖，本轮未单独为它立变异；③ 见 C-2 的"组合 schema"缺口与 C-4 记录的 ② 覆盖率问题
- 脱敏位置与保留范围：不涉及 —— 日志只有 node:test 输出与内联夹具，无 token/手机号/密钥
- 同目录另存一份真实输入运行：`logs/tool-run-real-snapshot.log`，命令
  `node study-dev/scripts/contract-diff.mjs --base ../study/docs/api-docs.json --head ../weapp/api-docs.json --weapp ../weapp --back ../back`（cwd=study-dev，未加 `--generated-drift`，故 ② 第一栏写"未执行"是原样输出）。它跑出的"operation 新增 GET /content/wx/subjects"即 bugfix.md BF-019 的证据
- 历史说明：本目录 23:30 的第一次尝试只改了 finding 的 `kind` 标签，红在"数量=1"，属浅层红，按 README"目标行为断言必须真正失败"作废；过程与行号口径见 `superseded-weak-attempt.txt`

## 验收结论

- 目标用例基线通过 → 目标行为改错后断言失败 → 恢复后通过：**成立**
- 实际交付版本与本证据一致：**是** —— `scripts/contract-diff.mjs` `3f7d1b1d…` + 测试 `c2211c8e…`，与本批另外三条记录同一次跑
- 自动化验收：`node --test scripts/tests/contract-diff.test.mjs` 工作树 12/12
- 页面/真机回归：不涉及（离线脚本，无 UI）
- 未完成项及下一步：四类判定尚未挂进任何自动流程（用户明确本轮不做 CI），目前口径是"发版前人跑一次并留报告"
