# E2E 全部关闭入口统一与 Node 侧失联诊断

- 日期：2026-09-30，Asia/Shanghai；实际交付 WIP，输入 HEAD、dirty、源码 / 测试 / lock 散列与环境见 inputs.json。delivery-wip.patch 与 untracked/ 补足未提交输入，不含 .env。
- 改动：计划隔离、探活失败、异常恢复和最终收尾统一先断本地 WebSocket，再仅用 CLI 关项目窗口；不调用 SDK close，阻止迟到的 App.exit / Tool.close 与后续新窗口重叠。必需关闭失败停止重连，最终收尾仅记录错误。
- 每轮生命周期记录场景、阶段、会话 ID、发起来源、CLI 结果与 WebSocket 关闭码；不记录 RPC 参数、响应或关闭 reason。live 失联仍保留原失败 / 已过断言 / Node 快照并标记 observationAvailable=false，不伪造请求记录。unexpected / unknown 只能表明没有观测到框架关闭意图，不能单独证明 IDE 根因。
- 49 文件 / 712 条单测通过；pnpm lint、pnpm typecheck 退出 0，真实输出见 logs/weapp-close-trace-{unit,lint,types}-final.log。工作目录 ../weapp；未改产品源代码、编译链路或后端接口，因此 build / gen:api / back 检查不涉及。
- 六个变异在独立 /tmp 副本执行，共享工作树始终不施加变异。精确命令、每次退出码与目标断言见 results.json；baseline / restored 均为 3 文件 / 32 条通过、退出 0。所有目标断言均实际失败，未以加载 / 编译失败充数。

| 变异 | 目标行为失败证据 |
| --- | --- |
| sdk-close-overlap | SDK close 被调用 1 次，违反禁止 SDK 关闭断言；另有缺少 close 的夹具失败，后者不作为有效判据 |
| cli-before-disconnect | CLI 失败时仅发生 cli-close，缺少应先发生的 disconnect |
| ignore-close-failure | 应立即传递 close failed，实际吞掉后继续尝试并抛两轮探活失败；另有非 Promise 夹具失败，不作为有效判据 |
| unexpected-as-expected | 无关闭意图的 1006 断连被错误标为 expected=true |
| dead-observation-available | live 失联后错误标为 observationAvailable=true |
| dead-assertions-reset | live 失联后已通过断言从 37 被清零 |

- 恢复后副本与共享工作树所有受测输入 SHA-256 均匹配；测试读取当前 WIP，先前十三个变异对应旧字节，不替代本次验证。
- E2E 使用独立已编译快照 /tmp/weapp-strict-stable-dist；IDE 2.01.2510290 / 微信 8.0.5 / 基础库 3.17.4 / automator 0.12.1。加载本地配置只记录非敏感设置：WEAPP_DIST、E2E_SHOTS_DIR；配置文件与凭据不归档。
- 单跑 `pnpm e2e -- --only=15 --strict`：1/1 业务通过、72 条、0 DATA；15 一条 nav 降级，strict 正常退出 1。没有 unexpected 关闭，没有 SDK close / App.exit / Tool.close，结束时本地断开后 CLI 成功，WebSocket 1000 / expected=true。
- 连续 `pnpm e2e -- --only=14,15,13 --strict`：3/3 业务通过、138 条、0 DATA；15 / 13 各一条 nav 降级，strict 正常退出 1。三个会话均无 unexpected 关闭或 SDK 关闭命令；不能把业务通过称为 strict 通过。
- 完整 `pnpm e2e -- --strict` 已执行全部 22 场景：21 通过 / 1 失败 / 0 DATA，通过断言 633 条，15 / 13 各一条 nav 降级，strict 正常退出 1。本轮 15 的 72 条通过，未复现意外断连；三次探活超时均关闭后重开成功，25 个会话没有 SDK 关闭命令或 unexpected 断连。不能据单轮未复现证明旧失联根因修复，也不能拼接定向结果宣称完整通过。
- 本轮失败转为 16：30 条后报练习按钮不存在，现场已进入本次报告且汇总一次、五条单题记录均 2xx。live 观测与失败 JSON 正常保存（observationAvailable=true）。原因是场景在收卷后追加 tapIfPresent，查按钮与真正派发之间页面完成跳转，属于测试脚本竞态；另登记 BF-042 修正和回归，不改判原完整轮失败。此前关闭诊断源码保持原字节，本归档对应该输入；后续场景修正使用新的归档。
- 付费 AI 和后端均未重启，测试 AI 使用既有受控响应；真实 AI / 真机未复验。产品行为与接口契约未变，双份产品规则、联调 D/E 和后端学习笔记无需更新。BF-041 继续待回归，BF-007 / BF-009 未关闭。
- E2E 文本日志定点脱敏手机号 / Bearer 值，保留原失败与降级；JSONL 为 runner 原始生命周期记录，校准 JSON 为 runner 原始结果。无截图证据缺口的定向轮不替代完整轮或真机。
