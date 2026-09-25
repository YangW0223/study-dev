# C-3 / required-param-not-breaking（新增必填参数 = 破坏性）

- 交付项：C（契约三栏报告 `study-dev/scripts/contract-diff.mjs`）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 2026-09-25 23:45:14 +0800
- 关联方案：《三端自动化测试实施方案》第一批 C 第 1 栏"参数（name + in）的增删/位置变化、必填集合变化……不能把所有新增都判兼容"
- 覆盖范围与不证明的内容：只证"新增必填参数判破坏、新增可选参数判兼容"这一对方向没被写反。**不证明** 参数位置（query/path/header）变化、也不证明真实后端没有加过必填参数。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study-dev` HEAD `81a052a`；被变异/测试的两个文件是未跟踪新文件；并行会话 `AGENTS.md` 改动未进副本 |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 不涉及 |
| 测试、被变异源码、夹具、配置路径与散列 | `scripts/contract-diff.mjs` `3f7d1b1d…`、`scripts/tests/contract-diff.test.mjs` `c2211c8e…`（见 `input-sha256.txt`）；夹具内联 |
| lock 文件散列、runner 与工具链版本 | 无 lock（零第三方依赖）；`node --test` / node v24.19.0 |
| OS / 容器镜像 / 非敏感测试配置 | macOS 26.7（arm64）；无容器、无网络、无凭据 |
| 隔离副本起始内容与目标工作树相同的证据 | `/private/tmp/sd-mut-m3-required-param`，`start-cmp.txt` = START-SAME-SOURCE / START-SAME-TEST |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志文件 |
| --- | --- | --- | --- |
| 基线（隔离副本） | `node --test scripts/tests/contract-diff.test.mjs`（cwd=`/private/tmp/sd-mut-m3-required-param`） | 0；tests 12 / pass 11 / fail 0 / skip 1 | `logs/baseline.log` |
| 基线（工作树，未变异对照） | 同一命令（cwd=study-dev） | 0；tests 12 / pass 12 / fail 0 / skip 0 | `logs/baseline-worktree.log` |
| 变异后 | 副本内改 `scripts/contract-diff.mjs` 后同命令同目录 | 1；tests 12 / pass 10 / **fail 1** / skip 1 | `logs/mutant.log`、`mutation.patch` |
| 恢复后 | `cp` 回原字节 → `cmp` RESTORE-OK → 同命令同目录 | 0；tests 12 / pass 11 / fail 0 / skip 1 | `logs/restored.log`、`restore-cmp.txt` |

- 变异 diff 文件：`mutation.patch` —— `level: headOp.params.get(id).required ? BREAKING : NON_BREAKING` → `level: NON_BREAKING`（源码第 316 行），即"参数新增一律算兼容"
- 预期捕获它的用例 / 断言：`① 请求参数新增必填 = 破坏性；新增可选 = 兼容` 的等级集合断言（测试第 119 行 `assert.deepEqual(..., ["query:page=兼容","query:strict=破坏性"])`）。第 118 行的"新增数量 = 2"先通过，保证红点是等级方向而不是漏报
- 实际失败断言与日志位置：`logs/mutant.log` → `contract-diff.test.mjs:119:10`，diff 显示 `query:strict` 由期望的 `破坏性` 变成实际的 `兼容`
- 排除编译/环境失败、零用例等假红的证据：变异后 tests 仍 12，其余 10 条通过；红点是目标断言
- 原字节恢复的 cmp 命令 / 退出码或散列结果：`restore-cmp.txt` = `RESTORE-OK`，随后副本 11 pass / 0 fail
- 共享工作树未被施加变异的核对结果：同 C-1（工作树 12/12；变异只在副本内）
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：① "参数删除""位置变化（query→header）"两条分支未单独立变异；② 副本内 skip 的消费点用例同 C-1
- 脱敏位置与保留范围：不涉及

## 验收结论

- 目标用例基线通过 → 目标行为改错后断言失败 → 恢复后通过：**成立**
- 实际交付版本与本证据一致：**是**（同批散列）
- 自动化验收：工作树 12/12
- 页面/真机回归：不涉及
- 未完成项及下一步：下一次后端快照变化时，把本工具的真实报告一并归档，验证"报告可读性"而不只是判定正确性
