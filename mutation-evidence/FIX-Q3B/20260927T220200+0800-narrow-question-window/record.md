# FIX-Q3B / 变异二：把当天汇总的**逐题**窗口改窄回 `knowledge_point`

- 交付项：BF-022 口径 B（同 `../20260927T215500+0800-narrow-result-window/record.md`）
- 证据用途：实际交付 + **补旧账**
- 执行者、日期、时间及时区：Qoder agent，2026-09-27 22:00–22:05 +0800

## 为什么单独立一份

`getStudentDoQuestionInfos`（当天做题数 / 答对数 / 答题率）这条 `question_classify = 'knowledge_point'`
硬编**从来没有被任何反向对照钉过**：09-26 两批 `daily-aggregate-includes-module` 的 `mutation.patch`
都只改了 `DoQuestionResultInfoMapper.xml`。也就是说 BF-022 原先那句"反向对照 D-3 证明这条硬编码
确实是被测点"只覆盖了批次数与时长那一半，逐题那一半当时是断言空转区。本份把它补上。

## 输入与环境

与同批变异一完全一致：`study` HEAD `cb05ea8`、同一夹具版本（SHA-256
`094094bf328096171ecb7a4ad970f5b6036984b68de22c0131e039bb7a855c91`）、同一 runner
（`bash scripts/test-report-mysql.sh -o`，独立 `mysql:8` 容器）、同样在共享工作树原地施加并按字节还原。
被变异源码：`study-biz/src/main/resources/mapper/duquestion/DoQuestionInfoMapper.xml`。

## 三次运行

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `bash scripts/test-report-mysql.sh -o` | 0 / IT 6/6 | `logs/baseline.log` |
| 变异后 | 同一命令 | **1** / 6 条中 1 失败 | `logs/mutant.log` |
| 恢复后 | 同一命令 | 0 / IT 6/6 | `logs/restored.log` |

- 变异 diff：`mutation.patch` —— 只在 `getStudentDoQuestionInfos` 加回
  `and question_classify = 'knowledge_point'`（批次那条不动）。
- 实际失败：`当天汇总题数 ==> expected: <7> but was: <2>`（`ModuleReportMysqlIT.java:327`）。
  **关键点是它红在哪一条**：这一轮 `dailyAggregateCoversAllClassifies` 的第一个断言（批次数）照常通过，
  只有题数断言红 ⇒ 两条 SQL 各自有各自的反向对照，互不遮蔽。
- 排除假红/假绿：变异前后都是 6 条用例真实执行（有建表、灌夹具、走服务层），非零用例。
- 恢复核对：`cmp` 通过 + 同命令 6/6。
- 脱敏：日志入库前按 README 第 7 条清洗两类一次性凭据形状值，断言与数量原样保留。

## 结论

BF-022 的两条硬编码现在各有一条独立的"改窄必红"对照；口径 B 的后端行为由 D 项 IT 完整钉住。
仍未做的：报告页数字的**页面回归**（模拟器场景 03 走这条链路）与真机 —— 见 BF-022 修复记录。
