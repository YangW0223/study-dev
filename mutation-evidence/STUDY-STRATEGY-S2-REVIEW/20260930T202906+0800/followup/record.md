# 归档修正后的复查（2026-09-30）

结论：交付版输入可恢复，S2b 存活归档已补齐，S2e 的两条目标失败与恢复通过再次实测成立。复查中发现的还原命令和跨批次引用错误已同步更正。生产和测试源码均未修改，未提交。

## 输入与还原核对

- 生产源码：`d810522a89a86034c008a4259d86e6c036785f33abd61fbd6965d256ee264e71`，原仓库复查前后相同。
- 最终测试：`d53fd3dc9455138fb77d9afa2a73826c76b55877064b542bf8d6b102b4065c8e`，与 FIXED 的 `sha256.txt` 一致。
- 与上次独立复核版 `1125f5a7…` 比较，只改一行 javadoc：`study-dev/mutation-evidence/` → `../study-dev/mutation-evidence/`。所有测试、mock 与断言代码逐字节相同。
- FIXED 的 `delivery.patch` 为 11203 字节、3 hunks，属于带 `a/`、`b/` 前缀的 git diff。在 HEAD `4012ccc` 副本执行 `patch --batch -p1` 返回 0，还原结果与交付文件逐字节一致。`-p6` 会找不到目标文件并跳过三个 hunks，因此同步修正 record 和散列说明里的命令。
- S2b 存活批次已使用真实 unified diff，旧测试散列为 `6e8d3d87…`。该 diff 实际应用后源码散列为 `475a40ba5b4b09438071d06253137770f2dca26c975db947f10533320bd01fac`，与 `inputs.txt` 一致。基线、变异、恢复日志均为 2/2、BUILD SUCCESS。
- 命令、实际退出码、patch 输出及还原散列见 `reconstruction.json`。测试 WIP 和存活 diff 另存于本目录，可追溯本次验证输入。

## 最终交付版再次实跑

在原独立隔离副本 `/private/tmp/study-s2-review.j1Z0MG/study` 中只替换为最终测试字节，以同一命令运行：

```text
mvn -o -B -pl study-biz -am test -Dtest=SendSmsMsgStrategyServiceImplTest -Dsurefire.failIfNoSpecifiedTests=false
```

| 阶段 | 退出码 | Tests / Failures / Errors / Skipped | 日志 |
| --- | --- | --- | --- |
| 最终版基线 | 0 | 6 / 0 / 0 / 0 | `logs/delivery-baseline.log` |
| S2e：CODE_VALID * 6 | 1 | 6 / 2 / 0 / 0 | `logs/delivery-S2e.log` |
| 恢复原生产字节 | 0 | 6 / 0 / 0 / 0 | `logs/delivery-restored.log` |

S2e 两条失败分别为 OK 用例的 `expected: <5> but was: <30>` 和小写 ok 用例的写入参数不符；不是编译失败，也没有 patch 命令混入 Maven 日志。结果和输入散列见 `results.json`，实际脚本见 `revalidate.py`。脚本只在隔离副本施加变异，finally 恢复，最后核对共享源码和测试均未变。

本次未重复全量和其余四个变异。测试逻辑与上次复核版逐字节相同，之前 [独立复核](../record.md) 的五变异红数 1/1/1/3/2、旧两条 S2b 存活及全量 232/232 仍按其原运行时刻和输入版本保留，不倒填成最终字节的全量复跑。

## 原修正材料及文档核对

- FIXED 现有 10 份日志。初次 S2e 编译失败日志仍保留且明确不计为杀死；最终成功与 S2e 两条失败日志无 patch 用法错误输出。S2d 的失败摘要已改为未调用 Redis 的实际类别。
- 两个新证据 record 的同级证据族引用仍有少一级 `../`，已统一补为 `../../STUDY-STRATEGY…/`；散列说明引用旧批次材料改为实际存在的 `inputs.txt`。
- 方案中最初补账与 20:14 新增四条测试已区分；仍留着的“只改注释”联动说明已限定两轮各自范围。
- 上次复核归档实际位于 Codex 独立 worktree `/Users/yang/.codex/worktrees/4b82/study-dev/`。本次将原证据与本次复查一起复制到主仓库 `/Users/yang/Desktop/Projects/emab/study-dev/mutation-evidence/STUDY-STRATEGY-S2-REVIEW/20260930T202906+0800/`，并同步方案和 FIXED 的引用，不再写作主仓库中不存在。
- 未修改生产源码、测试源码、`bugfix.md` 或其他交付项，未操作 git index，未访问 AI 上游。日志敏感形状值归零检查通过。
