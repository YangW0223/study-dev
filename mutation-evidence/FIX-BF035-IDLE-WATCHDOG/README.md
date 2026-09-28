# FIX-BF035 / 模块取题流的客户端空闲看门狗（四条变异，全部被杀）

- 交付项：weapp `src/services/learn.ts` —— 真机 RV-11 暴露的 BF-035「真断网无感知」修复
- 证据用途：**实际交付**（生产代码已改）+ 反向对照
- 批次记录：本文件；每条变异的逐项材料在同目录下的 `20260928T164146+0800-<n>-<slug>/`

## 问题从哪来

2026-09-28 真机 RV-11（飞行模式掐模块取题流）：用户等了近三分钟页面上**什么都没发生** —— 没有断流提示、
按钮状态不变。同期后端 dev 日志里那条连接 20–40 秒内就被 Undertow 判死了（`UT005023: Failed to process
request … /module_question/…`，16:02:16 与 16:02:56 两次）。差别在于：

- 后端有心跳写失败的死亡检测，客户端**没有任何**空闲检测；
- 这条流的请求超时被 BF-028 抬到 `101 * 60_000`（为了不被"学员在一道题上想久了"误判断流），
  真断网时它就是一座没人看的钟；
- 真断网（飞行模式/走出 Wi-Fi）通常不会有人回 RST，所以也等不到 `fail` 回调。

修法：以**心跳字节**为判据的空闲看门狗 —— 每收到任何 chunk 就重新计时，连续 `MODULE_STREAM_IDLE_TIMEOUT_MS`
（60 秒）无字节即判链路已死，置 `closed` → `task.abort()` → 报一次 `request:fail idle timeout`，
文案与离页/交卷路径共用的既有断流提示一致。阈值区间 `(2×心跳, 60 秒]` 由用例钉住，
与后端 `ModuleQuestionServiceImpl.HEARTBEAT_INTERVAL_SECONDS = 20` 耦合（规则已写进 `weapp/AGENTS.md`）。

## 输入身份

- `weapp` HEAD：`238d8fe`（本批 WIP 未提交部分 = 看门狗代码 + 6 条用例，落库提交见 `git -C weapp log`）
- 被变异文件 `src/services/learn.ts` SHA-256
  `1c58e091a66f49e652c5d2eaec4bdc7e4f06d406aa7389a577e66e9c3e8b68d0`
- 用例文件 `tests/services/learn.test.ts` SHA-256
  `40e897f7958b1b46225f2a108ea553cc5c90076b4002e0dc09cc07cb4086b3fa`
- 无夹具参与；不读写后端与数据库（全 fake timers + mock `Taro.request`）

## 环境

- 2026-09-28 16:41–16:42 +0800；macOS 26.7 arm64（Darwin 25.6.0）；Node v24.19.0；Vitest 4.1.11
- 命令（工作目录 `weapp/`）：`npx vitest run tests/services/learn.test.ts`
- 四条变异共用同一次基线（16:41:46，`Tests 35 passed (35)`），每个子目录里的 `logs/baseline.log` 是同一份拷贝

## 基线（未施加任何变异）

`tests/services/learn.test.ts` **35 条全绿**，其中本批新增的 6 条为：

| # | 用例 | 钉住什么 |
| --- | --- | --- |
| 1 | 阈值必须落在 (2×心跳, 60 秒] | 与后端 20 秒心跳的耦合区间 |
| 2 | 一个字节都不来：到阈值即判连接已死，abort 并只报一次 onError | 判死 + 释放请求 + 不重复上报 |
| 3 | 心跳按 20 秒一帧到达时跑满 5 分钟也不误判 | 续期真的由字节驱动（BF-028 的教训） |
| 4 | 服务端已正常关闭之后继续静默，不再补一次 onError | success 收尾后不许再报 |
| 5 | end 事件已到、连接尚未 complete：静默到阈值也不许补报 onError | 另一种收尾路径（本批补用例的产物） |
| 6 | 页面主动断开（卸载/隐藏）后计时器被清掉 | 离页后不许再弹提示 |

## 四条变异

| 子目录 | 改法 | 结果 |
| --- | --- | --- |
| `…-1-no-rearm-on-chunk` | 删掉 `onChunkReceived` 里的 `armIdleWatch()`（收到字节不续期） | `1 failed \| 34 passed (35)` —— 红在 5 分钟心跳用例 |
| `…-2-ignore-closed-flag` | 删掉计时器回调的 `if (closed) return`（已收尾仍报错） | `1 failed \| 34 passed (35)` —— 红在 end 事件用例；**第一次施加时存活，见该目录 record** |
| `…-3-threshold-below-heartbeat` | 阈值 `60_000` → `15_000`（低于一个心跳） | `2 failed \| 33 passed (35)` —— 区间不变量 + 心跳用例一起红 |
| `…-4-no-abort-on-fire` | 删掉计时器回调的 `task.abort()`（只报错不断流） | `1 failed \| 34 passed (35)` —— 红在 `abort` 调用次数 |

每条子目录含 `mutation.patch`、`record.md`、`logs/{baseline,mutant}.log`。施加前后都用 `grep` + SHA 确认改动
确实进了工作树文件（**共享工作树，只在这一个文件上动手，改完立刻还原**），不做"看代码应该红"的推断。

## 恢复

批级 `logs/restored.log`：16:42:13 复跑 `Tests 35 passed (35)`，退出码 0；
`cmp src/services/learn.ts /tmp/bf035-learn-fixed.ts` 通过，文件 SHA-256 与「输入身份」记的一致。

## 这条变异集**没有**覆盖什么

- **E2E 不可达**：看门狗用的是小程序运行时的真实 `setTimeout`，automator 快进不了它；受控推流能决定什么时候
  发包，却不能替运行时把 60 秒跳过去 —— 要在 E2E 里断这条就得每条场景真等满 60 秒。因此这 6 条只在单测层，
  台账里 BF-035 不挂 E2E 断言条数，别去场景里找它。
- **真机侧只验过一次**：2026-09-28 16:24 后端重启后，设备约 10 秒内弹出「取题连接已断开，已加载题目可继续
  作答或提前交卷」、题面保留、答完直接出报告。看门狗阈值 60 秒 vs 实测 10 秒说明真机走的是**运行时自己回
  的 fail**（有 RST），不是看门狗到点 —— 看门狗补的是"没有 RST"那一类（飞行模式），那一类还需按新包复测。
- 后端把心跳间隔改成非 20 秒时，区间用例只保证客户端这侧红；后端那侧没有对应的守卫（记为已知约束）。
