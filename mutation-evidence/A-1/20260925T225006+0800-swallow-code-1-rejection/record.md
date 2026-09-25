# A-1 / swallow-code-1-rejection

- 交付项：A-1（back `src/utils/request.ts` 请求层单测）
- 证据用途：**实际交付**（本目录是隔离副本补跑；原始轮次见下方"历史与合规偏差"）
- 执行者、日期、时间及时区：Qoder 会话 f3c…（weapp e2e 测试体系）· 2026-09-25 22:50 +0800
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第一批 A-1；BF-016 / BF-017（`../../../bugfix.md`）
- 覆盖范围与不证明的内容：只证 `request.ts` 两个拦截器在本机 jsdom 下的行为。**不证明**真实浏览器/服务端行为，也不证明后端确实接受该请求（网络适配层被替换）。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `back` HEAD `8509db6`；副本含 A-2 WIP：` M vitest.config.mts`、`?? tests/views/`（题目表单测试，未完成） |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 无生产代码 WIP；两处 WIP 均为测试侧，未参与本变异（变异只落在 `src/utils/request.ts`） |
| 被变异源码 SHA-256 | `src/utils/request.ts` = `9523ecafb466f9da9216f98fb508d51b6d6042022c2b11e5444f666f3f0cc43c` |
| 测试/配置 SHA-256 | `tests/utils/request.spec.ts` = `208cb30addff6b1727e240099655c72163af6b991ff1506ec41dc76d050d7f53`；`tests/setup.ts` = `3eb5182d6406baf753e24f596c67da920787c8d84468a8f2d658cf399824bad7`；`vitest.config.mts` = `40c2f71412995bd3acdaaaaeba54ac2cd248b80211219ec26f6a542e7ce2f0d4` |
| lock 与工具链 | `package-lock.json` = `856728327f3cd6b933ad5cc86b736c89434479deeeaac5bea1cdc838ef543ff2`；vitest 2.1.9、jsdom 26.1.0、node v24.19.0、npm 11.17.0 |
| OS / 镜像 / 测试配置 | macOS 26.7 arm64；无容器；`VITE_PWD_ENC_KEY` 只记"非空"，值取自项目 `.env`，不归档 |
| 隔离副本起始一致性 | 副本由 `rsync -a --exclude node_modules` 从 `/Users/yang/Desktop/Projects/emab/back/` 复制到 `/tmp/back-mut-a1/`，`node_modules` 软链回原仓库；`git status --porcelain` 与源工作树同为上述两行 |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志文件 |
| --- | --- | --- | --- |
| 基线 | `npx vitest run tests/utils/request.spec.ts --reporter=json --outputFile=…`（cwd `/tmp/back-mut-a1`） | 0 / 12 条全过 | `baseline.json`、`logs/baseline.log` |
| 变异后 | 同上 | 非 0 / 12 条中失败 1 条 | `mutant.json`、`logs/mutant.log`、`mutant-sha256.txt` |
| 恢复后 | 同上 | 0 / 12 条全过 | `restored.json`、`logs/restored.log` |

- 变异 diff 文件：`mutation.patch`（`if (data.code === 1) { throw data; } → 整段删除`）
- 预期捕获它的用例 / 断言：`back 请求层：响应侧 > 业务码 1 以响应体本身被拒绝（不是 Error 对象）`
- 实际失败断言：back 请求层：响应侧 业务码 1 以响应体本身被拒绝（不是 Error 对象）（另见 `failing-tests.txt`）
- 排除假红的证据：三条运行 `numTotalTests` 恒为 12（非零用例、非收集失败）；恢复后 12 条全过；日志内无编译/依赖错误
- 原字节恢复核对：`cp /tmp/orig_request.ts src/utils/request.ts && cmp …` → RESTORE-OK；恢复后源码散列回到 `9523ecafb466f9da9216f98fb508d51b6d6042022c2b11e5444f666f3f0cc43c`（见 `source-sha256-before.txt` 与 `mutant-sha256.txt`）
- 共享工作树未被施加变异的核对：全部写入都发生在 `/tmp/back-mut-a1`；`/Users/yang/Desktop/Projects/emab/back/src/utils/request.ts` 未出现在改动集中（见"历史与合规偏差"）
- 既有失败/跳过/数据不足：无
- 脱敏位置与保留范围：不涉及（本记录不含密钥、token 或真实手机号；密钥仅记"非空"）

## 历史与合规偏差（不粉饰）

21:38 的第一轮三条变异是在**共享工作树**上原地改 `back/src/utils/request.ts` 做的（备份到 `/tmp` + 每次 `cmp` 还原），当时依据是"back 无他人 WIP"。这违反 README 第 40 行「共享工作树始终不施加变异；在隔离副本执行」，且机器报告未留档 → 那一轮按第 5 条记为**归档待补**。本目录是 22:50 在隔离副本的**补跑**，输入版本为 HEAD `8509db6` + 当前测试侧 WIP，不冒充 21:38 的原始日志。

## 验收结论

- 目标用例基线通过 → 行为改错后目标断言失败 → 恢复后通过：**成立**
- 实际交付版本与本证据一致：一致（`src/utils/request.ts`、`tests/utils/request.spec.ts` 散列同 `8509db6` 落地内容）
- 自动化验收：通过（12/12）
- 页面/真机回归：不涉及（纯前端逻辑单测，无页面交互）
- 未完成项及下一步：A-2（题目表单）仍在实施，其"校验不过不提交"断言目前被 Element Plus 整表 `validate()` 在本 harness 下恒 resolve 挡住，原因未查清，未收口
