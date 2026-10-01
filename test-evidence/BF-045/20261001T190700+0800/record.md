# BF-045：AI 正向态进门禁（场景 24）与重层耗时实测

日期：2026-10-01（Asia/Shanghai）。本目录记录整轮 E2E 读数、一次真实门禁红的现场、harness 修复的反向对照，以及 study 重层四个脚本的 `time` 实测。不是变异实验（反向对照那节除外）。

## 结论与边界

- **含场景 24 的完整 `--gate` 轮第一次跑通**：**23/23 通过、705 条断言、0 失败、0 DATA、0 缺口场景、退出码 0**（[logs/gate-round-B-green-705.log](logs/gate-round-B-green-705.log)）。676（旧 22 场景口径）+ 29（24）= 705，逐场景相加对得上，不是估的。
- **第一次跑是红的**，而且红得有价值：[logs/gate-round-A-24-red.log](logs/gate-round-A-24-red.log) 里 24 在第三页（学习报告服务层两连读）失败 —— `学习报告 AI 读取没成功（HTTP 无｜code=NaN）`，现场 [failure-scene/24-real-ai-pages--result.json](failure-scene/24-real-ai-pages--result.json) 记的是 `GET /student/study_report_ai_advice → request:fail timeout`。**这不是产品缺陷，也不是 AI 挂了**，是我那个场景自己写的超时太短（下面第 2 节）。
- **24 进门禁的真实代价（订正我先前的说法）**：单跑 19.7s、四页全 `reused=true`；**在完整轮里 139.6s，并触发 2 次真实生成**（`student_study_report_advice` 19:06:35、`student_error_book_ai_advice` 19:05:36 落在 24 的执行窗内）。原因是前序场景（03/04/23）会改掉报告与错题的指纹，所以"复用"只在单跑成立。**我先前写的"边际成本接近 0"是按单跑说的，对整轮不成立**，已按实测订正。
- **study 重层实测**：四脚本 `-o` 合计 **33.13s**；把两个 MySQL IT 合到同一个容器一次跑是 **12.32s**（两个类 **11/11 全绿，夹具不撞**），**省 13.02s**。台账里原先写的"+约 40s 起库"是估计，实测 **12.16s**，高估约 3 倍。

## 1. 整轮读数（两轮分开记，不合并成"已验收"）

| 轮 | 时间窗 | 结果 | 24 |
| --- | --- | --- | --- |
| A | 18:36–18:53 | 合计 23：通过 22｜**失败 1**｜676 条｜门禁判「新增缺口：回归失败 24」 | 18 条已过 / 22.6s 后红在第三页 |
| B | 18:54–19:07 | 合计 23：**通过 23｜0 失败｜0 DATA｜705 条**｜退出码 0 | **29 条 / 139.6s 通过**，3 处截图证据缺口 |

轮 B 的 9 处证据缺口分布在 5 个场景，全是截图通道（`screenshot 超时`），不影响断言结论；这是 BF-041 旁边那条未归因的间歇，不当成本轮红因。

**落库增量（学员 33，轮 B 窗口 18:54→19:07）**：`do_question_result_ai_advice` 254 → **262（+8）**、`student_knowledge_point_ai_advice` 19:00:12、`student_study_stage_notice` 19:01:56、`student_error_book_ai_advice` 19:05:36、`student_study_report_advice` 19:06:35。前 4 项与 24 无关（**整轮本来就在打上游**，这正是 BF-045 的原始读数）；后 2 项落在 24 执行窗内，算 24 加的。基线快照见 [logs/ai-baseline-before-gate.txt](logs/ai-baseline-before-gate.txt) 与 [logs/ai-baseline-before-gate-b.txt](logs/ai-baseline-before-gate-b.txt)。

## 2. 修掉的 harness 盲区：`requestFromApp` 的跨进程上限（反向对照）

`scripts/e2e/observe.mjs` 的 `requestFromApp` 原本用 `this.#t(...)`，上限固定取 observer 自身的 `timeoutMs`（即 `callTimeoutMs`，默认 **30s**），而它自己的 `timeoutMs` 参数默认只有 **8s** —— 两层都短于真实 AI 生成（09-30 冒烟实测 6~39s，产品侧 `src/services/request.ts:44` 给的是 `AI_REQUEST_TIMEOUT = 200000`）。结果：**"还在生成"被读成"请求失败"**。

修法：上限改成 `Math.max(this.timeoutMs, timeoutMs + 5000)`，场景侧把两连读的 `timeoutMs` 对齐产品的 200s，页面判据的等待上限也从 90s 提到 200s（比产品自己的超时短就会在"产品还会成功"的地方先红）。

反向对照（`tests/scripts/e2e/observe.test.ts` 新增 2 条，fake timers 确定性）：

- 修复后：81/81 绿（含新 2 条）。
- **把上限退回 `this.timeoutMs`（变异态）→ 两条都红**：一条是"长请求被 1000ms 上限掐断"，另一条是"封顶值算错（实际 超时 1000ms，期望 超时 5100ms）"。
- 变异只在共享工作树里存在了一次命令的时间：改前 `cp` 绝对路径备份、改后 `cp` 还原并 `cmp` 逐字节一致（输出「还原后逐字节一致」）。这里没有用隔离副本，因为 E2E 场景要跑就得连着 `../weapp-dist` 与 `node_modules`，复制整仓的代价大于收益 —— 备份/还原都带硬失败，且该文件当时只有我一方在改。

三绿（修完复跑）：51 文件 / **765** 条单测、lint、typecheck。

## 3. 重层耗时实测（本机 warm、四个脚本都带 `-o`）

| 脚本 | real | IT |
| --- | --- | --- |
| `test-report-mysql.sh` | 13.18s | 7 绿 |
| `test-ai-timestamp-mysql.sh` | 12.16s | 4 绿 |
| `test-security-redis.sh` | 4.92s | 7 绿 |
| `test-ai-lock-redis.sh` | 2.87s | 7 绿 |
| **四脚本合计** | **33.13s** | 25 条 |
| **合并版（两个 MySQL 类同库一次跑）** | **12.32s** | **11 绿** |

原始 `time` 输出：[logs/t-report.log](logs/t-report.log)、[logs/t-ai.log](logs/t-ai.log)、[logs/t-test-security-redis.log](logs/t-test-security-redis.log)、[logs/t-test-ai-lock-redis.log](logs/t-test-ai-lock-redis.log)、[logs/t-merged.log](logs/t-merged.log)。合并版脚本原件见 [scripts/merged-mysql-it.sh](scripts/merged-mysql-it.sh)（与 `test-report-mysql.sh` 只差两行：`project_dir` 钉死 + `-Dtest=A,B`），**没有落进仓库**。

**边界**：这些数都是 `-o` 离线 + 本地 `~/.m2` 与 `mysql:8` 镜像已缓存的条件；`.githooks/pre-push` 实际不带 `-o`，冷缓存会更慢，但**四个脚本之间的相对占比成立**。旧文档里"重层全程约 1.5 分钟"在这个条件下不成立（实测 33s），已从 `study/AGENTS.md` 换成带条件的实测数。

**决定：维持四个脚本，不合并。** 省的是 13s，代价是把并行会话那个脚本的身份从"report IT"改成"MySQL IT 总入口"，外加两个 IT 从此永久共用一个库（今天不撞，不代表以后加第三个类时不撞）。红的时候归因更干净值这 13s。要改随时能做，合并版已经验证可用。

## 4. 脱敏自查

- 无 key、无 token、无 Bearer（`grep Bearer ey` / `access_token` 全目录 0 命中）。
- 无 IT 随机口令泄漏（`it-<rand>` 形状 0 命中）。
- 手机号形状（`1[3-9]` + 9 位）命中 **19 处，全部逐条核过是 epoch 毫秒**：`attemptId=attempt-1790852605824-…`（1 处）、observer 记录里的 `"at": 1790851496833` 等（14 处）、Nacos `ConfigureOnChangeTask(born:1790853116661)`（4 处）。**不是手机号**，写在这里是为了下次扫描器再报时不用重查。
- 测试账号只以 `学员 33` 出现（`student_info` 实测归属，见 `../BF-040/20261001T180404+0800/record.md`）。

## 5. 状态

- BF-045：关闭（判据进常规场景 + 进 `--gate`，整轮 23/23 实测）。
- 顺带修掉的 `requestFromApp` 上限：登记在 BF-045 名下，不另开编号（它只在 24 这种慢接口场景下可达，之前 `requestFromApp` 只被 05 用来打收藏接口）。
- 未做：把两个 MySQL IT 合并（决定不做，理由见第 3 节）；24 的真机半边（归 RV-7 / RV-12）。
