# FIX-Q3B / 变异一：把当天汇总的**批次**窗口改窄回 `knowledge_point`

- 交付项：BF-022 口径 B —— `/do_question_result/study_analysis` 的当天统计覆盖全部练习类型
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder agent，2026-09-27 21:52–21:58 +0800
- 关联：`study-dev/bugfix.md` BF-022；规则落在 `study-dev/产品业务逻辑与规则.md` 4.1.1 第三条
- 覆盖范围与不证明的内容：证明**批次数（以及同源的绿黄红、学习时长）**这条 SQL 是真实被测点；
  不涉及逐题那条（那是变异二），也不证明页面展示（页面回归另计）。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD | `study` HEAD `cb05ea8`（本次改动未提交时施加变异）；工作区仅本次 Phase 4 的文件 |
| 被变异源码 | `study-biz/src/main/resources/mapper/duquestion/DoQuestionResultInfoMapper.xml`（修复后版本随本目录 `mutation.patch` 的 `-` 行可还原） |
| 夹具 | `study-biz/src/test/resources/it/report/module-report-attempt-v2.json`，本轮更新后 SHA-256 `094094bf328096171ecb7a4ad970f5b6036984b68de22c0131e039bb7a855c91`（与 `weapp/tests/fixtures/` 下同名副本字节一致，两侧 pin 同步更新） |
| runner | `bash scripts/test-report-mysql.sh -o`（独立 `mysql:8` 临时容器，动态本机端口，退出即删）；JDK 21 + Maven 离线 |
| 变异施加位置 | 共享工作树原地（同前两批 record 里披露过的偏差；结束按字节 `cmp` 还原） |

## 三次运行

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `bash scripts/test-report-mysql.sh -o` | 0 / IT 6/6 | `logs/baseline.log` |
| 变异后 | 同一命令 | **1** / 6 条中 1 失败 | `logs/mutant.log` |
| 恢复后 | 同一命令 | 0 / IT 6/6 | `logs/restored.log` |

- 变异 diff：`mutation.patch` —— 只在 `getStudentDoQuestionResultInfos` 加回
  `and question_classify = 'knowledge_point'`（逐题那条不动）。
- 预期捕获它的用例：`ModuleReportMysqlIT.dailyAggregateCoversAllClassifies` 的第一个断言（原
  `dailyAggregateStaysSeparateFromThisReport`，本轮随口径改名）。
- 实际失败：`当天汇总批次数 … expected: <2> but was: <1>`（`ModuleReportMysqlIT.java:323`），
  其余 5 条照常通过 —— 是目标断言红，不是环境/加载失败。
- 恢复核对：`cmp` 原字节通过 + 同命令复现 6/6。
- 脱敏：日志入库前已按 `mutation-evidence/README.md` 第 7 条清洗两类一次性凭据形状值，
  归零自检见提交说明；断言、退出码、用例数、时间戳原样保留。

## 结论

BF-022 的两条硬编里，**批次/时长**那条现在有了自己的反向对照。
（旧归档 `mutation-evidence/D/20260926T005912+0800-daily-aggregate-includes-module/` 与
`D/20260926T095952+0800-...` 当年只放宽过这一条，逐题那条从未被测 —— 由变异二补上。）
