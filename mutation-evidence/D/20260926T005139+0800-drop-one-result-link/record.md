# D-1 / drop-one-result-link（批次与逐题记录的关联少挂一条）

- 交付项：D（模块练习「逐题提交 → 提交本次报告 → 落库后读回」MySQL 对账 IT）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 2026-09-26 00:51:39 +0800
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第一批 D；反向对照对象是方案点名的"漏写一次结果与题目关联"
- 覆盖范围与不证明的内容：只证 `do_question_result`（批次↔逐题记录）的行级归属被 IT 盯住。**不证明** 错题本、掌握度窗口、当天汇总的过滤正确性（另见同批 D-2/D-3），也不证明页面展示（待页面回归）。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study` HEAD `47e3c6d`；工作树 dirty 且属并行会话：`RedisService.java`、`AiGenerationLockService.java`、`AGENTS.md`、`ModuleQuestionServiceImplTest.java`、两个测试文件的删除/移动、`.gitlab-ci.yml`。本次闭环主链 `doquestion/**` 与 `study-api/**/doquesiton/**` 无未提交改动，副本仍整体包含上述 WIP（未回提、未替他人提交） |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 副本为 `rsync -a --exclude .git --exclude target/ study/ /tmp/study-mut-d`（43MB，含上述 WIP）；WIP 本体仍在共享工作树里，可随时 `git -C study diff` 取回，不在本目录复制 |
| 测试、被变异源码、夹具、配置路径与散列 | 见 `input-sha256.txt`：三个 IT 文件 + `module-report-attempt-v1.json` 夹具 + 被变异的 `DoQuestionResultServiceImpl.java` 逐文件 SHA-256 |
| lock 文件散列、runner 与工具链版本 | 无 lock 文件；Maven 离线（`-o`，复用本地缓存）、JDK 21、surefire 3.5.4、node v24.19.0（weapp 侧共用的 5 条夹具断言用 `npx vitest run`，本机同版本） |
| OS / 容器镜像 / 非敏感测试配置 | macOS 26.7（arm64）、Docker 29.7.2、`mysql:8`（本地已有镜像，不拉网络）；独立容器 `--rm`、仅 127.0.0.1 动态端口、随机 root 口令、不挂 dev 数据卷、退出即删；库名 `study_system`（与生产同名但在隔离实例内） |
| 隔离副本起始内容与目标工作树相同的证据 | 副本由工作树整体 rsync 得到；未变异的副本基线 `logs/baseline-copy.log` = 6 条全过（与交付版工作树绿跑 `logs/delivery-green-worktree.log` 同口径） |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志文件 |
| --- | --- | --- | --- |
| 基线（工作树，交付版、未变异） | `bash scripts/test-report-mysql.sh -o`（cwd=`/Users/yang/Desktop/Projects/emab/study`） | 0；Tests run 6 / Failures 0 / Errors 0 | `logs/delivery-green-worktree.log` |
| 基线（隔离副本） | 同上（cwd=`/tmp/study-mut-d`） | 0；6 / 0 / 0 | `logs/baseline-copy.log`、`logs/baseline.log` |
| 变异后 | 同上（副本内已施加 `mutation.patch`） | 1；Tests run 6 / **Failures 1** | `logs/mutant.log`、`mutant.txt`、`mutation.patch` |
| 恢复后 | `cp` 回原字节 → `cmp` 退出码 0 → 同命令同副本 | 0；6 / 0 / 0 | `logs/restored.log`、`restore-cmp.txt` |

- 变异内容：`DoQuestionResultServiceImpl.saveDoQuestionResults` 里 `doQuestionIds.forEach(...)` → `doQuestionIds.stream().limit(size-1).forEach(...)`，即批次少挂最后一条逐题记录
- 预期捕获它的用例 / 断言：`reconcilesRowLevelAttributionAfterSubmit` 中"本次批次挂上的逐题记录条数"（`ModuleReportMysqlIT.java:199`）；同一用例里"批次挂的做题 id 集合等于本次提交的 5 条"是第二道
- 实际失败断言与日志位置：`mutant.txt` 与 `logs/mutant.log` → `expected: <5> but was: <4>`
- 排除假红的证据：变异后仍是 Tests run 6（非零用例、非编译失败），其余 5 条照常通过，红的是目标断言本身
- 原字节恢复：`cp` + `cmp -s` 输出 `RESTORE-OK`（`restore-cmp.txt`），随后同命令同副本回到 6/0/0
- 共享工作树未被施加变异的核对结果：变异只发生在 `/tmp/study-mut-d`；`study` 工作树的 `git status` 前后不变（本目录 `input-sha256.txt` 里被变异文件的散列即工作树当前值）
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：
  1. 基线不是"全绿的历史"—— study 的默认单测与并行 WIP 未纳入本次运行，本 IT 只跑 `-Dtest=ModuleReportMysqlIT`；
  2. 夹具与 weapp 共用一份（`weapp/tests/fixtures/`，两侧各自断言同一个 SHA-256），但**没有**跨仓库自动比对，改一侧忘改另一侧要靠两侧的散列断言各自红；
  3. 未答补报的落库口径差（报告 3 错、错题本只多 2 条）与掌握度窗口不区分 classify 这两条只被"钉住现状"，是否正确属产品待定（见 bugfix.md BF-020）；
  4. 页面/真机：待页面回归（本 IT 只证明落库与读回口径）。

- 夹具字节漂移的现场证据（顺带说明"两侧互钉散列"不是形式）：提交 weapp 副本时 lint-staged 的
  `prettier --write` 重排了副本字节，`tests/utils/moduleReportFixture.test.ts` 第一条断言当场红
  （`expected '8c1790…' to be '92490c…'`）。处理办法是让 study 侧采用同一份 prettier 规范化字节、
  两侧常量重钉新值并重跑交付版绿跑。本目录三条变异运行发生在规范化之前（夹具 92490c…），
  `logs/delivery-green-worktree.log` 是规范化之后（8c1790…）的重跑，两次结论一致：6 条全过。

- 本轮自记的两条证据缺口（不是产品缺陷，别读成已完备）：
  1. **缺 `start-cmp.txt`**：C 批次每条都有"副本起始字节与工作树相同"的 `cmp` 留档，D 这边只有
     `restore-cmp.txt` + 未变异副本 6/6 基线 + 同命令的工作树绿跑三条间接证据；副本 `/tmp/study-mut-d`
     已随归档清理，现在无法再补一次逐字节 `cmp`。下次跑 D 控制时先 `cmp` 再动手。
  2. **跨零点的运行窗口**：夹具把干扰批次 X1 播在"运行日 00:01:00"，本次提交用 `now`。
     若一次运行正好跨过本地 00:00（播种算作前一天、提交算作后一天），`当天汇总批次数` 会从 1 变 0 而报红；
     这是 IT 自身的日期边界脆弱点，不是后端口径问题。目前**没有**改成"相对 now 播种"或加运行前日期断言，
     先记在此；重跑请避开 23:59–00:02。
  3. `--generated-drift` 之外，D 也没碰 Milvus/AI/Redis：错题本页面那层的知识点名称回填、
     题目正文回填都在范围外（见 record.md 的"范围外如实记"）。

## 验收结论

- 目标用例基线通过 → 目标行为改错后断言失败 → 恢复后通过：**成立**
- 实际交付版本与本证据一致：**是**（同批三条记录共用这一次基线运行，输入散列见 `input-sha256.txt`）
- 自动化验收：D 绿（6/6）；weapp 侧夹具断言 5/5；`tsc --noEmit` 与 `eslint` 对新文件均 0 问题
- 页面/真机回归：待页面回归
- 未完成项及下一步：错题本页面的知识点名称回填（Milvus 侧）不在本 IT 内，需另立范围
