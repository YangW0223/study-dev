# A-2v2 / confirm-guard-removed（必填守卫被去掉）

- 交付项：A-2（back 题目编辑表单组件测试）· 2026-09-26 修订批次
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话 · 归档 20260926T101309+0800 +0800（运行时刻见 `logs/*.json`）
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第一批 A-2；bugfix.md BF-018（归因已更正为测试依赖加载配置问题，并已修复）
- 覆盖范围与不证明的内容：只证这条断言就是 BF-018 期间一直写不出来的那条 —— 如今既能写、也确实会红。**不证明** 必填红字的视觉呈现与真实浏览器交互（仍待页面回归）。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `back` HEAD `8509db6`；本轮工作树改动：`vitest.config.mts`、`tests/views/course/question/form.spec.ts`、新增 `tests/views/form-validation/el-form-validate.spec.ts`、删除 `tests/known-limitations/jsdom-ep-form-validate.spec.ts`（三条"按观察到的错行为断言"的特征测试随归因更正一并撤掉） |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 不含他人 WIP；副本 `rsync -a --exclude node_modules --exclude .git --exclude dist --exclude tests/known-limitations back/ /tmp/back-mut-bf18/`，`node_modules` 软链复用、不新装 |
| 测试、被变异源码、夹具、配置路径与散列 | 见 `input-sha256.txt`；被变异文件 `src/views/course/question/form.vue` |
| lock 文件散列、runner 与工具链版本 | `pnpm-lock.yaml` 未变动（无新增依赖）；vitest 2.1.9 + jsdom 26.1.0 + element-plus 2.14.0；node v24.19.0 |
| OS / 容器镜像 / 非敏感测试配置 | macOS 26.7（arm64）；无容器、无网络、无凭据 |
| 隔离副本起始内容与目标工作树相同的证据 | `start-cmp.txt`：`form.vue` 与 `vitest.config.mts` 均 START-SAME |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志 |
| --- | --- | --- | --- |
| 基线（副本） | `npx vitest run --reporter=json --outputFile=…`（cwd=`/tmp/back-mut-bf18`） | 0；通过 20 / 失败 0 | `logs/baseline.json`、`logs/baseline.log` |
| 变异后 | 施加 `mutation.patch` 后同命令同目录 | 1；红 1 条（正是这一条），其余 19 条照常通过 | `logs/mutant.json`、`logs/mutant.log`、`mutation.patch` |
| 恢复后 | `cp` 回原字节 → `cmp` 退出码 0 → 同命令同目录 | 0；通过 20 / 失败 0 | `logs/restored.json`、`restore-cmp.txt` |

- 变异内容：`clickConfirm` 里的 `if (!valid) { return false; }` → `if (false && !valid)`，校验结果不再拦提交
- 预期捕获它的用例 / 断言：「清掉必填题面后点确定：不发保存请求、不关窗、不刷新，并显示行内错误」
- 排除假红的证据：变异前后用例总数不变（20 条），红点集中在目标断言，不是加载/编译失败；`logs/mutant.log` 里还留着 async-validator 的原始 stderr
- 原字节恢复：`restore-cmp.txt` = `RESTORE-OK`
- 共享工作树未被施加变异的核对结果：变异只在 `/tmp/back-mut-bf18`；收尾对两个被变异文件再 `cmp` 均 SAME
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：① 副本 rsync 排除了旧 `tests/known-limitations/`，所以基线就是修订后的 20 条；② 本批未重跑 `pnpm lint`/`tsc`（工作树层面已跑，见方案 §6 A-2 修订段）；③ 页面回归待办不变（红字视觉、真实 focus/blur 时序）

## 验收结论

- 基线通过 → 目标行为改错后断言失败 → 恢复后通过：**成立**
- 实际交付版本与本证据一致：**是**（同批两条，散列见 `input-sha256.txt`）
- 自动化验收：`cd back && npx vitest run` 20/20
- 页面回归：待页面回归（只指红字视觉与真实交互，不再是"写不出断言"）
- 未完成项及下一步：其他高风险表单沿用同一配置补测；升级 element-plus 后本批两条控制要重跑，确认那行内联配置仍然必要
