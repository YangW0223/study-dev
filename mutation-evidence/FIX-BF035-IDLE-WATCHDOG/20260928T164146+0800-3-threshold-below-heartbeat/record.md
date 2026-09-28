# FIX-BF035 / 变异 3：threshold-below-heartbeat（**被杀**）

- 交付项：weapp 模块取题流的**空闲看门狗**阈值（`src/services/learn.ts`）
- 证据用途：实际交付的反向对照
- 执行者、时间：Qoder agent，2026-09-28 16:42:12 +0800
- 结论：**2 条失败（`Tests 2 failed | 33 passed (35)`）：阈值区间那条 + 心跳不误判那条**

## 输入身份

- 仓库 `weapp`，HEAD `238d8fe`；被变异文件 `src/services/learn.ts` 恢复后 SHA-256
  `1c58e091a66f49e652c5d2eaec4bdc7e4f06d406aa7389a577e66e9c3e8b68d0`
- 用例文件 `tests/services/learn.test.ts`（35 条）SHA-256
  `40e897f7958b1b46225f2a108ea553cc5c90076b4002e0dc09cc07cb4086b3fa`
- 环境：macOS 26.7 arm64（Darwin 25.6.0）、Node v24.19.0、Vitest 4.1.11
- 命令（工作目录 `weapp/`）：`npx vitest run tests/services/learn.test.ts`
- 基线 16:41:46（35 条全绿）与其余三条变异共用同一次运行

## 三次运行

| 阶段 | 结果 | 日志 |
| --- | --- | --- |
| 基线 | `Tests 35 passed (35)` | `logs/baseline.log` |
| 变异后 | `Tests 2 failed \| 33 passed (35)` | `logs/mutant.log` |
| 恢复后 | 同命令复跑 `35 passed` | 批级 `../logs/restored.log` |

失败断言（摘自 `logs/mutant.log`）：

- `AssertionError: expected 15000 to be greater than 40000`（阈值区间用例，`tests/services/learn.test.ts:276`）
- `expected "vi.fn()" to not be called at all, but actually been called 1 times`（5 分钟心跳用例被以
  `request:fail idle timeout` 报错）

## 变异内容

`MODULE_STREAM_IDLE_TIMEOUT_MS` 从 `60_000` 改成 `15_000` —— 阈值低于一个心跳间隔（20 秒），
正常心跳还没到就先判死。

## 这条变异说明什么

阈值不是随便写的数：它和后端 `ModuleQuestionServiceImpl.HEARTBEAT_INTERVAL_SECONDS = 20` 是**耦合的**，
落在 `(2×心跳, 60 秒]` 之外就失去意义 —— 小于两帧会把活着链路判死（误报「已断开」），
超过 60 秒则用户等太久。这条变异同时打红「区间不变量」和「按 20 秒心跳跑满 5 分钟」，
两侧都红了才说明这层耦合真被测着。

## 结论范围

- 只钉阈值下限与心跳的耦合关系；上限 60 秒的另一侧（阈值改大于 60 秒）由同一条区间用例的第二个断言
  （`toBeLessThanOrEqual(60_000)`）覆盖，本批未单独做成变异。
- 后端把心跳间隔改成非 20 秒时，这条不变量会立刻红 —— 这是设计意图，见 `weapp/AGENTS.md` 新增的耦合规则。
