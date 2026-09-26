# C / request-required-field-breaking（请求体新增必填字段被误判兼容）

- 交付项：C（契约三栏报告 `study-dev/scripts/contract-diff.mjs`）
- 证据用途：实际交付（2026-09-26 修订批次）
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 归档 20260926T100459+0800，运行时刻见 `logs/*.log` +0800
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第一批 C；直接起因是 2026-09-26 用户评审指出的 4 个漏报/误判 + 1 个崩溃（见 bugfix.md 无需新条目，属工具缺陷已修）
- 覆盖范围与不证明的内容：只证请求体新增必填字段被误判兼容。**不证明** 工具能吃下所有 OpenAPI（递归只到"交人工"为止），也不证明真实后端变更已被本工具跑过（今天只跑了 study/weapp 两份快照的只读比对）。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study-dev` HEAD `33e4c88` 之后的未提交修订（工具与测试文件本轮都改过，散列见 `input-sha256.txt`）；工作树另有并行会话的 `AGENTS.md` 改动与已暂存的《演示稿排序清单》，均与 C 无关、未进副本 |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 不涉及 —— 副本只带 `scripts/contract-diff.mjs` 与 `scripts/tests/contract-diff.test.mjs` 两个文件 |
| 测试、被变异源码、夹具、配置路径与散列 | 见 `input-sha256.txt`；夹具全部内联在测试文件里 |
| lock 文件散列、runner 与工具链版本 | 无 lock（零第三方依赖）；`node --test`（node v24.19.0） |
| OS / 容器镜像 / 非敏感测试配置 | macOS 26.7（arm64）；无容器、无网络、无凭据 |
| 隔离副本起始内容与目标工作树相同的证据 | `start-cmp.txt`（源码与测试两个文件 START-SAME） |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志文件 |
| --- | --- | --- | --- |
| 基线（隔离副本） | `node --test scripts/tests/contract-diff.test.mjs`（cwd=副本） | 0；tests 17 / pass 16 / fail 0 / skipped 1 | `logs/baseline.log` |
| 变异后 | 副本内施加 `mutation.patch` 后同命令同目录 | 1；tests 17 / pass 15 / **fail 1** / skipped 1 | `logs/mutant.log`、`mutant.txt`、`mutation.patch` |
| 恢复后 | `cp` 回原字节 → `cmp`（`restore-cmp.txt`）→ 同命令同目录 | 0；tests 17 / pass 16 / fail 0 / skipped 1 | `logs/restored.log` |

工作树（未变异）同一命令：tests 17 / pass 17 / fail 0 / skipped 0 —— 副本里 skip 的那条是「③ 能按路径字面量与生成函数名定位消费点」，它需要真实同级 `weapp/` 仓库，隔离副本内没有，属正常跳过。

- 变异内容：`level: requestSide && entry.required ? BREAKING : NON_BREAKING` → `level: NON_BREAKING`
- 预期捕获它的用例 / 断言：「① 请求体新增必填字段 = 破坏性；新增可选 = 兼容」（评审提出的第 1 个反例；修之前的代码是 `entry.required ? NON_BREAKING : NON_BREAKING`，两个分支同为兼容，属漏报）
- 结果：红 1 条
- 排除假红的证据：变异后 tests 仍 17，其余照常通过；红点落在目标断言，不是编译/加载失败
- 共享工作树未被施加变异的核对结果：变异只在 `/private/tmp/sd-mut-c2-*` 内执行

## 验收结论

- 目标用例基线通过 → 目标行为改错后断言失败 → 恢复后通过：**成立**
- 实际交付版本与本证据一致：**是**（本批 9 条同一次跑，散列同 `input-sha256.txt`）
- 自动化验收：`node --test study-dev/scripts/tests/contract-diff.test.mjs` 工作树 17/17
- 页面/真机回归：不涉及（离线脚本）
- 未完成项及下一步：同日 23:45 那批 4 份归档（夹具/实现均为修订前版本）已在各自目录标 `SUPERSEDED.md`，结论以本批为准；生成器端到端路径仍无自动化覆盖
