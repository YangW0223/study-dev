# FIX-BF021 遗留 / 变异：silent-fallback（**被杀**）

- 交付项：weapp `learn.ts` 练习类型兜底收口（BF-021/BF-022 账上那条「遗留，不在本刀修」）
- 证据用途：实际交付的反向对照
- 执行者、时间：Qoder agent，2026-09-28 14:29–14:40 +0800
- 结论：**4 条失败（`Tests 4 failed | 30 passed (34)`）**

## 输入身份

- `weapp` 工作树只含本批 5 个文件（未混入并行会话的 WIP）；交付提交见 `git -C weapp log --oneline -1`
- 被变异文件 `src/utils/questionClassify.ts`，恢复后字节 SHA-256 `55c9b5d3aeb653251c129a5cb48cd908b0d086c29123c3247dfae3c543921cad`
- 用例：`tests/utils/questionClassify.test.ts`（5 条）+ `tests/services/learn.test.ts` 的映射层 1 条
  （基线合计 34 条；只跑 learn 那一个文件时是 29 条）
- 环境：macOS 26.7 arm64、Node v24.18.0、Vitest 4
- 命令（工作目录 `weapp/`）：`npx vitest run tests/utils/questionClassify.test.ts tests/services/learn.test.ts`

## 三次运行

| 阶段 | 结果 | 日志 |
| --- | --- | --- |
| 基线 | `Tests 34 passed (34)` | `logs/baseline.log` |
| 变异后 | 4 条失败（`Tests 4 failed | 30 passed (34)`） | `logs/mutant.log` |
| 恢复后 | 同基线复跑 `34 passed`，并用 `cmp` 证明文件与固定副本逐字节一致 | 本目录末段说明 |

## 变异内容

删掉 `console.warn(...)` 那三行，只保留静默兜底 —— 即「值给对了，但没人知道契约漂移了」

见 `mutation.patch`。施加前该文件与固定副本无差异；施加后先 `grep` 证改动真进了文件，再跑测试（防 NOT-APPLIED）。

## 这条变异说明什么

红的全是「有没有告警」与「告警里有没有题目 id」，而「兜底返回什么」那几条照过 —— 说明这批用例把两件事分开钉住了：值对不对、以及这件事是否可见。旧写法最坏的地方不是猜错值，而是猜错了还没人知道。

## 结论范围

- 只覆盖「练习类型取值收口」这一层：兜底值、空串处理、告警可见性，以及映射层是否真的走了这个函数。
- **未跑 E2E**：现有链路上后端都带 `question_classify`（2026-09-28 实测 `/question/list` 返回 `module`、
  错题本 VO 17 条为 `module×16 / special×1`、Milvus 空 classify 0 条），本次改动对真实数据**零行为差异**；
  且当时另一个会话的 `pnpm dev:weapp` 正持有 `../weapp-dist`，按 AGENTS.md 新增的「单点资源」规矩不插一次性构建。
- 页面/真机：不涉及（无 UI 变化）。
