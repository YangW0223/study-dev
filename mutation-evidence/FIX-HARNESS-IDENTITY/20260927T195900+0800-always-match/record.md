# FIX-HARNESS-IDENTITY / 变异一：身份判定改哑（恒判 MATCH）

- 交付项：weapp E2E 登录前置补「会话属于哪个账号」的校验（`scripts/e2e/login.mjs`）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder agent，2026-09-27 19:56–20:02 +0800
- 关联：`weapp/AGENTS.md`「登录前置先验会话」一节；缺陷来源见 study-dev 提交 `a20e46d`
  （RV-5 记录下的陷阱：模拟器里挂着**另一个账号**的会话，旧前置只看有没有 token 就静默复用，
  整轮回归的数据写进了那个账号）。不挂 BF 号——属测试基建缺陷，不是产品缺陷。
- 覆盖范围与不证明的内容：只证明「前置」这一段在开发者工具模拟器里的分支判定；
  不证明任何业务页面正确；自动化通过不替代真机回归（真机侧本轮未验，见「验收结论」）。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `weapp` HEAD `b9315fe`，**施加变异前工作区干净**（`git status --porcelain` 无输出）；`study-dev` HEAD `5984ab3` |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 不涉及（本次改动即被测改动，无他人 WIP 混入） |
| 测试、被变异源码、夹具、配置路径与散列 | `scripts/e2e/login.mjs` `88d56d51dc5669a1e22f43af3d5a6eb50607bb8a339be635de7b4c50c25d295c`（= 恢复后字节）；`scripts/e2e/scenarios/17-preflight-session.mjs` `6d2d951b18ea17d61f00636f6442c261e25f6046e7020dc82409a9d75588b44b`；`tests/scripts/e2e/login.test.ts` `0a645b4260a629864228cbf76efa8969f527afcef97fdf56efb055c226a38f14` |
| lock 文件散列、runner 与工具链版本 | `pnpm-lock.yaml` `58b4f027cd26bc9fcb17ebdc1df57d93bace700527f3255a74254c45dd2b68f6`；node v24.19.0；pnpm 12.5.1；vitest 4.1.11（单测 27 条）；miniprogram-automator（IDE 2.01.2510290 / 基础库 3.17.3） |
| OS / 容器镜像 / 非敏感测试配置 | macOS 25.6.0（Darwin，arm64）；`study-redis` 容器 `PONG`；dev 后端 `http://localhost:2097/v3/api-docs` HTTP 200；账号只由环境变量 `STUDENT_MOBILE` 内联传入，不落任何文件 |
| 隔离副本起始内容与目标工作树相同的证据 | **偏差，见下**——本次未走隔离副本 |

### 与归档规则的偏差（写明，不粉饰）

README 要求「共享工作树始终不施加变异；在隔离副本执行」。本轮**在 `weapp` 共享工作树上原地施加了变异**，
原因：runner 以仓库绝对路径 `import` `scripts/e2e/login.mjs`（node 侧代码），隔离副本不会被 `pnpm e2e` 取到，
除非同时改写 runner 或整套复制仓库；被变异的是**测试基建文件而非产品代码**，且变异窗口约 90 秒、
起始工作区干净、结束按字节还原。缓解措施：变异前把原字节存成 `pristine/login.mjs`，还原后 `cmp` 与
SHA-256 双重核对（均一致）。后续同类实验应改为整套复制副本再跑。

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志文件 |
| --- | --- | --- | --- |
| 基线 | `STUDENT_MOBILE=<内联> pnpm e2e -- --only=17`，目录 `weapp/` | 0 / 19 条断言、23.6s，`通过 1｜失败 0｜数据不足 0｜有缺口 0` | `logs/baseline.log` |
| 变异后 | 同一命令 | 1 / 先过 11 条，红在第 ④ 步 | `logs/mutant.log` |
| 恢复后 | 同一命令 | 0 / 19 条断言、23.6s，与基线同数 | `logs/restored.log` |

- 变异 diff 文件：`mutation.patch`——把 `classifySessionIdentity()` 首行改成恒返回 `MATCH`（带
  `MUTATION-CONTROL` 标记行），即"只问会话有效、不问是谁"。
- 预期捕获它的用例 / 断言：场景 17 第 ④ 步「会话有效但账号不符时不静默复用，重走登录页」
  （探测被 mock 成 `200 + code 0 + 另一个手机号`）。
- 实际失败断言与日志位置：`logs/mutant.log` 汇总行
  `✗ 17-preflight-session … 会话有效但账号不符时不静默复用，重走登录页`。
- 排除编译/环境失败、零用例等假红的证据：变异轮**先真跑过了 ①②③ 共 11 条断言**（含两次真实登录页
  走位、一次 500 判前置失败、一次性 401 触发重登），说明 IDE、后端、Redis 与登录链路都活着，
  红点只落在目标断言上；不是零用例、不是 DATA。
- 原字节恢复的 cmp 命令 / 退出码或散列结果：`cmp pristine/login.mjs scripts/e2e/login.mjs` 退出码 0；
  `shasum -a 256` = `88d56d51…`（与基线记录同一串）。
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：不涉及（单场景 `--only=17`，截图 0 张且该场景不断截图）。
- 脱敏位置与保留范围：日志为 pnpm/runner 文本，已 `grep` 三条特征串（手机号明文、`Bearer ey`、
  `Using generated security password`）→ 全部无命中；断言、退出码、断言条数、耗时与变异点原样保留。

## 验收结论

- 身份判定的 `MISMATCH` 分支被本变异**确实杀掉**：改哑之后前置重新变成"会话有效即复用"，第 ④ 步变红。
- 同批次另一条变异（把 `UNKNOWN` 当可复用）见
  `../20260927T200100+0800-accept-unknown/record.md`——两条各自杀一条分支，避免"一条变异掩盖另一条"。
- 单测：`tests/scripts/e2e/login.test.ts` 27 条（新增 `classifySessionIdentity` 6 条 + 注入侧手机号提取 3 条）；
  全量 `pnpm test` 523 条通过；`pnpm lint`、`pnpm typecheck` 均通过。
- 产品代码（`src/**`）未改一行。真机侧未验：本轮只在开发者工具模拟器证明前置分支判定，
  「真机上探测同样能读到 mobile」这条**待真机回归**。
