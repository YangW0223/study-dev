# FIX-BF021 遗留 / 变异：learn-reverts-to-nullish（**被杀**）

- 交付项：weapp `learn.ts` 练习类型兜底收口（BF-021/BF-022 账上那条「遗留，不在本刀修」）
- 证据用途：实际交付的反向对照
- 执行者、时间：Qoder agent，2026-09-28 14:29–14:40 +0800
- 结论：**1 条失败（`Tests 1 failed | 28 passed (29)`）：`练习类型由映射层收口`**

## 输入身份

- `weapp` 工作树只含本批 5 个文件（未混入并行会话的 WIP）；交付提交见 `git -C weapp log --oneline -1`
- 被变异文件 `src/services/learn.ts`，恢复后字节 SHA-256 `7b055f4aad54452123d9b7d8e0a130ab70491d525f6b6e9a60a442bdd3dd0f63`
- 用例：`tests/utils/questionClassify.test.ts`（5 条）+ `tests/services/learn.test.ts` 的映射层 1 条
  （基线合计 34 条；只跑 learn 那一个文件时是 29 条）
- 环境：macOS 26.7 arm64、Node v24.18.0、Vitest 4
- 命令（工作目录 `weapp/`）：`npx vitest run tests/utils/questionClassify.test.ts tests/services/learn.test.ts`

## 三次运行

| 阶段 | 结果 | 日志 |
| --- | --- | --- |
| 基线 | `Tests 34 passed (34)` | `logs/baseline.log` |
| 变异后 | 1 条失败（`Tests 1 failed | 28 passed (29)`）：`练习类型由映射层收口` | `logs/mutant.log` |
| 恢复后 | 同基线复跑 `34 passed`，并用 `cmp` 证明文件与固定副本逐字节一致 | 本目录末段说明 |

## 变异内容

把映射层改回修复前的 `vo.questionClassify ?? 'knowledge_point'`（纯函数与它的用例都不动）—— 测的是「接线」而不是纯函数自己

见 `mutation.patch`。施加前该文件与固定副本无差异；施加后先 `grep` 证改动真进了文件，再跑测试（防 NOT-APPLIED）。

## 这条变异说明什么

读数 `expected [ 'module', 'knowledge_point', '' ] to deeply equal [ 'module', 'knowledge_point', 'knowledge_point' ]` —— 第三个空串就是旧写法原样放行的那道题。这条变异是三条里最值钱的：纯函数自己绿不等于页面真的在用它。

## 结论范围

- 只覆盖「练习类型取值收口」这一层：兜底值、空串处理、告警可见性，以及映射层是否真的走了这个函数。
- **未跑 E2E**：现有链路上后端都带 `question_classify`（2026-09-28 实测 `/question/list` 返回 `module`、
  错题本 VO 17 条为 `module×16 / special×1`、Milvus 空 classify 0 条），本次改动对真实数据**零行为差异**；
  且当时另一个会话的 `pnpm dev:weapp` 正持有 `../weapp-dist`，按 AGENTS.md 新增的「单点资源」规矩不插一次性构建。
- 页面/真机：不涉及（无 UI 变化）。
