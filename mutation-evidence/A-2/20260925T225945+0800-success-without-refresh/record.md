# A-2 / success-without-refresh

- 交付项：A-2（back 题目编辑表单 `src/views/course/question/form.vue` 组件测试）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 2026-09-25 22:59–23:01 +0800
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第一批 A-2；BF-018（本 harness 的 el-form 校验不可用，见下）
- 覆盖范围与不证明的内容：只证"回填 / 输入保留 / 失败不关不刷新 / 成功关并恰好一次 refresh"。**不证明**必填拦截 —— 整表 `validate()` 在 jsdom + element-plus 2.14 下对空必填也 resolve，最小复现固化在 `back/tests/known-limitations/jsdom-ep-form-validate.spec.ts`；也不证明真实浏览器渲染与上传链路。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `back` HEAD `8509db6` + 本会话测试侧改动（A-1 已入库，A-2 测试与 eslint 范围扩展未入库）；无他人 WIP |
| 被变异源码 SHA-256 | `src/views/course/question/form.vue` = `7ea34ef1b88a4ab95129c0ad80eba2e255b1b3165de2f5a683d5784d9dad8fb7` |
| 测试/配置 SHA-256 | `tests/views/course/question/form.spec.ts` = `a08d99bf21cd69ad02da5e92bb46bfe19367de5588b33da73ddb2233033e03cc`；`tests/setup.ts` = `d89e94cbfdc1d7398ff1019554a584d51e9e92f827e63dedc66ccd204b25ea92`；`vitest.config.mts` = `40c2f71412995bd3acdaaaaeba54ac2cd248b80211219ec26f6a542e7ce2f0d4` |
| lock 与工具链 | `package-lock.json` = `856728327f3cd6b933ad5cc86b736c89434479deeeaac5bea1cdc838ef543ff2`；vitest 2.1.9、jsdom 26.1.0、node v24.19.0、npm 11.17.0 |
| OS / 镜像 / 测试配置 | macOS 26.7 arm64；无容器；无密钥（element-plus 组件为真实实现，仅 `vue-mathjax-editor` 用带真实 v-model 的 textarea 替身、`/@/api/*` 与 `/@/hooks/*` 为边界 mock） |
| 隔离副本 | `/tmp/back-mut-a2`，`rsync -a --exclude node_modules` 同步自工作区（含 A-2 测试），`node_modules` 软链回原仓库；共享工作树全程未施加变异 |

## 三次运行

| 阶段 | 精确命令（cwd `/tmp/back-mut-a2`） | 退出码 / 用例数 | 报告与日志 |
| --- | --- | --- | --- |
| 基线 | `npx vitest run --reporter=json --outputFile=…` | 0 / 18 条全过（3 文件） | `baseline.json`、`logs/baseline.log` |
| 变异后 | 同上 | 非 0 / 18 条中失败 1 条 | `mutant.json`、`logs/mutant.log`、`failing-tests.txt` |
| 恢复后 | 同上 + `cmp /tmp/a2_orig.vue src/views/course/question/form.vue` | 0 / 18 条全过 | `restored.json`、`logs/restored.log` |

- 变异内容：成功分支删掉 emit("refresh")
- 预期捕获它的用例：`题目编辑表单 > 保存失败时弹窗不关、不发 refresh、输入保留，只提示一次错误（重试成功段）`
- 实际失败断言：题目编辑表单 保存失败时弹窗不关、不发 refresh、输入保留，只提示一次错误
- 排除假红：三次 `numTotalTests` 恒为 18（非零用例、无收集/编译失败）；恢复后 18 条全过
- 恢复核对：`cmp` 通过（RESTORE-OK）

## 验收结论

- 基线通过 → 改错目标行为后目标断言失败 → 恢复后通过：**成立**
- 自动化验收：A-2 三条用例通过；必填拦截一条按 BF-018 记为覆盖缺口，不写成通过
- 页面/真机回归：**待页面回归**（表单弹窗视觉、真实上传、必填红字均需人工在浏览器确认）
