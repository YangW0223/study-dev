# BF-009/007 族计数门禁反向对照

- 执行时间：20260930T154843+0800（本机时区）；实际交付工作态，包含用户留下的 WIP。
- 输入：`inputs.json` 保存 HEAD、dirty 状态、源码/测试/config/lock 的 SHA-256；`delivery.patch` 保存涉及代码相对 HEAD 的完整 WIP。
- 环境：见 `inputs.json`；使用仓库已安装的 Vitest，isolated 副本共享 node_modules，仅修改副本的源码。
- 精确命令：`node <weapp>/node_modules/vitest/vitest.mjs run tests/scripts/e2e/report.test.ts tests/scripts/e2e/context.test.ts tests/scripts/e2e/artifacts.test.ts`，cwd 是复制当前 scripts/e2e、三个测试文件和 vitest.config.mts 的临时目录；src 和 node_modules 链接当前仓库。
- 基线与恢复：见 `results.json` 和 `logs/baseline.log`、`logs/restored.log`；每个变异后恢复原始字节并与共享工作树核对，共享源码未施加变异。
- 变异：上限 > 改 >=（5 条边界）、跨场景合计改覆盖（漏算）、忽略未知形态、移除非法计数保护、移除真实导航兜底族标记、失败归档丢计数、重跑抹掉首轮族计数。各自 patch 与日志保留；必须是实际行为断言失败，不以加载/编译失败算杀死。
- 结论范围：只证明 node 侧门禁判定、导航模拟与失败归档；完整开发者工具/真机回归待执行。本机 Docker daemon 未运行、2097 后端不可达，环境自检失败；不重建小程序产物。

- 最终结果：94 条定向测试基线/恢复全绿；七个实际源码变异分别红 3/3/5/5/1/1/1 条。全量 664 条测试、lint、typecheck 通过。此前两次未完成轮次保留工具选点错误和真实测试漏项，最终轮补断言后导航标记变异被杀。环境自检原始输出见 `logs/environment-check.log`，仅对手机号形状值做脱敏（输出实际未含手机号）。

- 后续真实页面验证（2026-09-30）：环境恢复后完整 `--gate` 已执行，21/22 通过、1 失败（场景 17），导航族 4/5 条符合门禁策略。场景 17 定向复跑 19 条全绿但原全量不改判。详见 [完整 E2E 记录](full-e2e-20260930T155638+0800/record.md)，BF-039 已登记；真机未验。
