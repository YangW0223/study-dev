# FIX-BF004 / 变异 `drop-report-callback-branch`（**被杀**，2 条）

- 交付项：study-dev BF-004 —— 模块练习题量不足提前结束时点「查看报告」，保存成功却切回第 1 题、
  报告没打开。本变异把 `src/utils/modulePractice.ts` 的 `resolveSubmitReviewIndex` 改成：
  去掉 `hasReportCallback` 判据（= BF-004 的修复没做过）
- 证据用途：实际交付的反向对照
- 执行者、时间及时区：Qoder agent，2026-09-29 11:30 +0800
- 身份与环境（五个变异共用，全文见 `../README.md`）：`weapp` HEAD `98e7c9e`，重构未提交；
  `modulePractice.ts` 修复版（= 恢复后）字节 SHA-256 `bfb4c666ea2a2f3487f1ac03051ecdfa9df93b8a06530538e6ba6735ed118ace`
- 命令（工作目录 `weapp/`）：`npx vitest run tests/utils/modulePractice.test.ts`
- 基线：34/34 通过（`../logs/baseline.log`）；变异后：`Tests 0 passed / 2 failed`，见 `logs/mutant.log`
- 失败读数（逐字）：`expected +0 to be 4；expected +0 to be 3`
- 这条读数说明什么：点「查看报告」后退回第 1 题 —— 正是 BF-004 登记的原症状
- 恢复：`cp` 快照 + `cmp` 无输出 + 散列一致（五个变异逐个查过），未用 `git checkout`（重构尚未提交）
- 结论范围：纯函数层证据。页面那一半由场景 12（48 条）与 14（47 条）承担，见 `../README.md`
  「为什么本批没有页面级变异」一节 —— **本轮试过页面级变异，因共享产物吃不到改动而作废**。
