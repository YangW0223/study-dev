# FIX-BF035 / 模块取题流的客户端空闲看门狗（四条变异，全部被杀）

- 交付项：weapp `src/services/learn.ts` —— 真机 RV-11 暴露的 BF-035「真断网无感知」修复
- 证据用途：**实际交付**（生产代码已改）+ 反向对照
- 批次记录：本文件；每条变异的逐项材料在同目录下的 `20260928T164146+0800-<n>-<slug>/`

## 问题从哪来

2026-09-28 真机 RV-11（飞行模式掐模块取题流）：用户等了近三分钟页面上**什么都没发生** —— 没有断流提示、
按钮状态不变。同期后端 dev 日志（`/tmp/study-dev-restart.log`，那台进程 13:34:27–16:24:37）显示服务端
**下一次心跳就写不出去**：

```text
16:02:56.142 DEBUG [e-sse-heartbeat] ModuleQuestionServiceImpl :
  模块题推送失败，客户端可能已断开（学员 33）：AsyncRequestNotUsableException:
  ServletOutputStream failed to flush: Broken pipe
```

（同一形态在 13:38:18.454 也出现过一次，学员 37。）紧跟在后面的
`UT005023: Exception handling request to /module_question/1/study_grass` **不是**死亡判据 —— 它的
`Caused by` 是 `AccessDeniedException: Access Denied` + "response is already committed"，即链路已死之后
async 重 dispatch 撞上的下游症状；本批初稿一度把它写成死亡证据，已随这条注释一并更正。
归因依据是**时间窗**（16:02:56 落在用户报"飞行模式后没提示"的那次操作窗口内），不是学员 id 比对。

差别在于：

- 后端有心跳写失败的死亡检测，客户端**没有任何**空闲检测；
- 这条流的请求超时被 BF-028 抬到 `101 * 60_000`（为了不被"学员在一道题上想久了"误判断流），
  真断网时它就是一座没人看的钟；
- 真断网（飞行模式/走出 Wi-Fi）通常不会有人回 RST，所以也等不到 `fail` 回调。

修法：以**心跳字节**为判据的空闲看门狗 —— 每收到任何 chunk 就重新计时，连续 `MODULE_STREAM_IDLE_TIMEOUT_MS`
（60 秒）无字节即判链路已死，置 `closed` → `task.abort()` → 报一次 `request:fail idle timeout`，
文案与离页/交卷路径共用的既有断流提示一致。阈值区间 `(2×心跳, 60 秒]` 由用例钉住，
与后端 `ModuleQuestionServiceImpl.HEARTBEAT_INTERVAL_SECONDS = 20` 耦合（规则已写进 `weapp/AGENTS.md`）。

## 输入身份

- `weapp` HEAD：`238d8fe`（变异跑完之后才落库为 `85078b1`，所以基线本身是 WIP 状态，见下方「恢复」）
- 被变异文件 `src/services/learn.ts` 在**三次运行时**的字节 SHA-256
  `1c58e091a66f49e652c5d2eaec4bdc7e4f06d406aa7389a577e66e9c3e8b68d0`
- 更正这段引证之后（17:04:20，只改文件头注释、逻辑零变化）该文件 SHA-256 变为
  `f0627c83b2bd3ca4806c9a51ed0f10032ddab3b35f2200a1ae87d312e9c14232`；`git diff` 只有注释行，
  四条变异的红/绿结论与该次更正无关，复跑基线仍是 35 绿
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
`cmp src/services/learn.ts /tmp/bf035-learn-fixed.ts` 通过，文件 SHA-256 与「输入身份」记的
`1c58e091…` 一致（这份 `/tmp` 副本已随 17:04 的注释更正作废，新的对账基准是
`/tmp/bf035-learn-fixed-v2.ts` = `f0627c83…`）。
17:05:02 又按新字节复跑一次同命令：`Tests 35 passed (35)`，`eslint` 与 `tsc --noEmit` 均通过。
教训照旧：**恢复基准要从 git 取，不要长期依赖 `/tmp`**（09-27 那次 `/tmp` pristine 副本被清导致工作树带变异过夜）。

## 这条变异集**没有**覆盖什么

- **E2E 不可达**：看门狗用的是小程序运行时的真实 `setTimeout`，automator 快进不了它；受控推流能决定什么时候
  发包，却不能替运行时把 60 秒跳过去 —— 要在 E2E 里断这条就得每条场景真等满 60 秒。因此这 6 条只在单测层，
  台账里 BF-035 不挂 E2E 断言条数，别去场景里找它。
- **真机侧只验过一次**：2026-09-28 16:24 后端重启后，设备约 10 秒内弹出「取题连接已断开，已加载题目可继续
  作答或提前交卷」、题面保留、答完直接出报告。看门狗阈值 60 秒 vs 实测 10 秒说明真机走的是**运行时自己回
  的 fail**（有 RST），不是看门狗到点 —— 看门狗补的是"没有 RST"那一类（飞行模式），那一类还需按新包复测。
- 后端把心跳间隔改成非 20 秒时，区间用例只保证客户端这侧红；后端那侧没有对应的守卫（记为已知约束）。
