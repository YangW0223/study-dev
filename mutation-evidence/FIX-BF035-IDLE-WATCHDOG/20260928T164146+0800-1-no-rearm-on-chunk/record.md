# FIX-BF035 / 变异 1：no-rearm-on-chunk（**被杀**）

- 交付项：weapp 模块取题流的**空闲看门狗**（`src/services/learn.ts`，真机 RV-11 暴露的 BF-035）
- 证据用途：实际交付的反向对照
- 执行者、时间：Qoder agent，2026-09-28 16:41–16:42 +0800
- 结论：**1 条失败（`Tests 1 failed | 34 passed (35)`）：`心跳按 20 秒一帧到达时跑满 5 分钟也不误判`**

## 输入身份

- 仓库 `weapp`，HEAD `238d8fe`；工作树含本批 WIP（看门狗代码 + 6 条用例），未提交部分见交付提交本身
- 被变异文件 `src/services/learn.ts`，变异前后与恢复后字节 SHA-256
  `1c58e091a66f49e652c5d2eaec4bdc7e4f06d406aa7389a577e66e9c3e8b68d0`（与 `/tmp/bf035-learn-fixed.ts` `cmp` 逐字节一致）
- 用例文件 `tests/services/learn.test.ts`（35 条，含本批新增的 6 条），SHA-256
  `40e897f7958b1b46225f2a108ea553cc5c90076b4002e0dc09cc07cb4086b3fa`
- 环境：macOS 26.7 arm64（Darwin 25.6.0）、Node v24.19.0、Vitest 4.1.11
- 命令（工作目录 `weapp/`）：`npx vitest run tests/services/learn.test.ts`
- 基线是四条变异共用的同一次运行（16:41:46，`35 passed`），各目录 `logs/baseline.log` 为同一份拷贝

## 三次运行

| 阶段 | 结果 | 日志 |
| --- | --- | --- |
| 基线 | `Tests 35 passed (35)` | `logs/baseline.log` |
| 变异后 | `Tests 1 failed \| 34 passed (35)` —— 红在「心跳按 20 秒一帧到达时跑满 5 分钟也不误判」 | `logs/mutant.log` |
| 恢复后 | 同命令复跑 `35 passed`、`cmp` 与固定副本一致 | 批级 `../logs/restored.log` |

## 变异内容

删掉 `task.onChunkReceived` 开头的 `armIdleWatch()` —— 即「只在发起请求时计时一次，收到字节不再重新计时」。
施加后先 `grep` 证改动真进了文件（NOT-APPLIED 不算被杀）。

## 这条变异说明什么

心跳帧会被当成「链路还活着」的证据，但如果看门狗不随每个 chunk 重新计时，那 20 秒一帧的 `:ping` 就毫无作用：
第一次计时到点就报错，学员在一道题上想久了（或后端思考久一点）会被误判断流 —— 这正是 BF-028 踩过的坑。
红的那条用例跑的是「15 帧心跳、共 5 分钟」，看门狗不续期就在中途报错，因此必红。

## 结论范围

- 只覆盖「续期」这一条：证明阈值计时确实由收到的字节驱动，不是只在连接建立时算一次。
- 单测层面用 fake timers，不碰真网络；真机侧的弹提示（后端重启后约 10 秒）记在 `../study-dev/真机回归清单.md`
  RV-11，那是运行时自己回的 `fail`（有 RST）；服务端侧对**无 RST**那一类的证据是
  `[e-sse-heartbeat] 模块题推送失败，客户端可能已断开…Broken pipe`（16:02:56.142，见批级 README）。
- 未跑 E2E：看门狗用的是小程序运行时的真实 `setTimeout`，automator 快进不了它 —— 受控推流能决定什么时候发包，
  却不能替运行时把 60 秒跳过去，要断这条就得每条场景真等满 60 秒。所以这条路径只在单测层（记为口径，不算缺口）。
