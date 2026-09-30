# 严格 E2E 覆盖缺口反向对照

- 日期：2026-09-30，Asia/Shanghai；实际交付工作态，含会话已有的门禁 WIP（见 inputs.json 与 input-wip.patch）。
- 独立副本运行；共享工作树未施加变异。每个变异施加前取当前字节，恢复后核对散列。
- 基线与恢复：同一命令 5 文件 / 59 用例通过，退出码 0。
- 十三个变异均使目标行为断言失败：错题业务 id 绑定、订正后移除、保留标记、响应题目 id、失败业务码保留、场景间重建、旧探针复用、在途探针、错误课程目标、重复远端关闭、连接泄漏、启动超时值和致命错误退出码。
- 精确命令、输入散列及退出码见 inputs.json；真实 runner 报告见 logs/。
- 结论边界：这里只证明 harness 纯逻辑；开发者工具的全量严格回归结果另记录在 weapp/doc/test-cases.md。本次未修改产品源码，真机未重复测试。

- Current delivery checks: 48 files / 699 tests, lint and typecheck exit 0 (logs/delivery-*).
- Previous full strict attempt completed 14 scenarios / 358 assertions before new-session probes failed. The remaining 8-scene attempt failed during startup. Neither is a complete strict run; raw logs and clearly labelled extraction are in trials/.
- Planned isolation uses local disconnect and one CLI window close. Failed closes stop progression. Remote-close failures still detach local transport. Entire launch has a 180-second deadline; fatal exit code 1 verified in a real child process. IDE navigation itself is still unverified after recovery.
- Earlier page checks and nine mutants are in ../20260930T173436+0800/. Navigation degradation previously appeared in 13/15; BF-007/009 stay open.
- Environment, compiled snapshot, lock and delivery WIP hashes are in inputs.json. No real account configuration archived; phone and Bearer values are redacted without dropping assertions or errors.

- Lifecycle supplement: initial nine mutants plus four additional lifecycle mutants, all 13 killed; separate lifecycle-baseline/restored logs each pass 59 tests. Actual supplement time is in inputs.json.
