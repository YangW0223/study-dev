# C-2 / opaque-goes-to-manual（组合 schema 必须交人工，不许判兼容）

- 交付项：C（契约三栏报告 `study-dev/scripts/contract-diff.mjs`）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 2026-09-25 23:45:14 +0800
- 关联方案：《三端自动化测试实施方案》第一批 C"首版裁剪线"——未支持的 schema 变化一律进"需人工确认"，不得因没解析就漏报或判兼容
- 覆盖范围与不证明的内容：只证"解析不动的结构（oneOf/anyOf/allOf、未落地引用）会被拦进人工桶"这条护栏存在且被断言盯住。**不证明** 工具真能理解这些结构（它不理解，这正是设计），也不证明人工确认队列有人跟进。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study-dev` HEAD `81a052a`；被变异/测试的两个文件是未跟踪新文件；并行会话的 `AGENTS.md` 改动未进副本 |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 不涉及 |
| 测试、被变异源码、夹具、配置路径与散列 | `scripts/contract-diff.mjs` `3f7d1b1d…`、`scripts/tests/contract-diff.test.mjs` `c2211c8e…`（见 `input-sha256.txt`）；夹具内联 |
| lock 文件散列、runner 与工具链版本 | 无 lock（零第三方依赖）；`node --test` / node v24.19.0 |
| OS / 容器镜像 / 非敏感测试配置 | macOS 26.7（arm64）；无容器、无网络、无凭据 |
| 隔离副本起始内容与目标工作树相同的证据 | `/private/tmp/sd-mut-m2-opaque`，`start-cmp.txt` = START-SAME-SOURCE / START-SAME-TEST |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志文件 |
| --- | --- | --- | --- |
| 基线（隔离副本） | `node --test scripts/tests/contract-diff.test.mjs`（cwd=`/private/tmp/sd-mut-m2-opaque`） | 0；tests 12 / pass 11 / fail 0 / skip 1 | `logs/baseline.log` |
| 基线（工作树，未变异对照） | 同一命令（cwd=study-dev） | 0；tests 12 / pass 12 / fail 0 / skip 0 | `logs/baseline-worktree.log` |
| 变异后 | 副本内改 `scripts/contract-diff.mjs` 后同命令同目录 | 1；tests 12 / pass 10 / **fail 1** / skip 1 | `logs/mutant.log`、`mutation.patch` |
| 恢复后 | `cp` 回原字节 → `cmp` RESTORE-OK → 同命令同目录 | 0；tests 12 / pass 11 / fail 0 / skip 1 | `logs/restored.log`、`restore-cmp.txt` |

- 变异 diff 文件：`mutation.patch` —— `if (before && (before.meta.opaque || entry.meta.opaque))` 前置 `false &&`（源码第 208 行），即"不再识别解析不动的 schema，直接往精细判定里走"
- 预期捕获它的用例 / 断言：`① 组合 schema 与未解析引用一律交人工，不乱判兼容` 的 `assert.ok(findings.some(f => f.level === "需人工确认"))`（测试第 158 行）
- 实际失败断言与日志位置：`logs/mutant.log` → `contract-diff.test.mjs:158:10`；断言消息本身把被放出来的两条伪精判打了出来：`字段类型变化（组合 schema（oneOf/anyOf/allOf） → string）` 与 `可空性变化（undefined → false）`，都标着"破坏性"
- 排除编译/环境失败、零用例等假红的证据：变异后 tests 仍 12，其余 10 条通过；红的是目标断言而非加载/编译错误
- 原字节恢复的 cmp 命令 / 退出码或散列结果：`restore-cmp.txt` = `RESTORE-OK`，随后副本 11 pass / 0 fail
- 共享工作树未被施加变异的核对结果：同 C-1（工作树 12/12；变异只在副本内）
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：① `① 只有顺序变化不算差异` 与"枚举扩缩""operation 增删"未各自立变异；② 该用例的第二半（未解析引用要打 `未解析引用` 标记）断言的是 `flatten` 的元信息，变异只打到前半，后半本轮未单独证伪；③ 副本内 skip 的消费点用例同 C-1
- 脱敏位置与保留范围：不涉及

## 验收结论

- 目标用例基线通过 → 目标行为改错后断言失败 → 恢复后通过：**成立**
- 实际交付版本与本证据一致：**是**（同批散列）
- 自动化验收：工作树 12/12
- 页面/真机回归：不涉及
- 未完成项及下一步：真实快照里出现 oneOf/多态时，需要人工确认可扩容性变化要不要单独成类（记在方案 §6 C 的踩坑里）
