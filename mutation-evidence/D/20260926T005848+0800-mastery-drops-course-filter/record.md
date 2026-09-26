# D-2 / mastery-drops-course-filter（掌握度统计丢掉课程过滤）

- 交付项：D（模块练习「逐题提交 → 提交本次报告 → 落库后读回」MySQL 对账 IT）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 2026-09-26 00:58:48 +0800
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第一批 D 的反向对照；口径差登记在 bugfix.md BF-020
- 覆盖范围与不证明的内容：只证 `getStudentKnowledgePointResultStats` 的 `course_code` 过滤确实在起作用（跨课程干扰行不漏进掌握度）。**不证明** 页面展示与微信端渲染（待页面回归），也不证明 dev 库里的真实历史数据满足同样口径。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study` HEAD `47e3c6d`；工作树 dirty 且属并行会话（`RedisService.java`、`AiGenerationLockService.java`、`AGENTS.md`、`ModuleQuestionServiceImplTest.java`、两个测试文件的删除/移动、`.gitlab-ci.yml`）。本次闭环主链 `doquestion/**`、`study-api/**/doquesiton/**` 无未提交改动 |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 副本 `rsync -a --exclude .git --exclude target/ study/ /tmp/study-mut-d`（43MB，整体包含上述 WIP，未回提也不替他人提交）；WIP 本体仍在共享工作树，`git -C study diff` 可随时取回 |
| 测试、被变异源码、夹具、配置路径与散列 | 逐文件 SHA-256 见 `input-sha256.txt`（三个 IT 文件 + `module-report-attempt-v1.json` + 被变异文件） |
| lock 文件散列、runner 与工具链版本 | 无 lock 文件；Maven 离线 `-o`、JDK 21、surefire 3.5.4、JUnit 5 |
| OS / 容器镜像 / 非敏感测试配置 | macOS 26.7（arm64）、Docker 29.7.2、`mysql:8`（本地镜像，不联网拉取）；独立容器 `--rm`、仅绑 127.0.0.1 动态端口、随机 root 口令、不挂 dev 数据卷、退出即删 |
| 隔离副本起始内容与目标工作树相同的证据 | 未变异副本基线 6 条全过：`logs/baseline-copy.log`；交付版工作树绿跑：`logs/delivery-green-worktree.log`（同一条命令） |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志文件 |
| --- | --- | --- | --- |
| 基线（工作树，交付版未变异） | `bash scripts/test-report-mysql.sh -o`（cwd=`study`） | 0；Tests run 6 / Failures 0 / Errors 0 | `logs/delivery-green-worktree.log` |
| 基线（隔离副本） | 同上（cwd=`/tmp/study-mut-d`） | 0；6 / 0 / 0 | `logs/baseline.log`、`logs/baseline-copy.log` |
| 变异后 | 副本内施加 `mutation.patch` 后同命令同目录 | 1；Tests run 6 / **Failures 1** | `logs/mutant.log`、`mutant.txt` |
| 恢复后 | `cp` 回原字节 → `cmp -s` 退出码 0 → 同命令同目录 | 0；6 / 0 / 0 | `logs/restored.log`、`restore-cmp.txt` |

- 变异内容：`DoQuestionResultInfoMapper.xml` 的 `getStudentKnowledgePointResultStats` 删掉 `and r.course_code = #{courseCode}` 整行，即掌握度全量统计不分课程
- 预期捕获它的用例 / 断言：`masteryReadBackMatchesFixture` 里"KP-A 的总批次数"（`ModuleReportMysqlIT.java:286`）；夹具专门放了同学员、另一课程（cn）的绿色批次 X-COURSE 作为判别行
- 实际失败断言与日志位置：`logs/mutant.log` 与 `mutant.txt` → `expected: <5> but was: <6>`
- 排除假红的证据：变异后仍是 Tests run 6（非零用例、无编译/上下文失败），其余 5 条照常通过，红的是目标断言本身
- 原字节恢复：`restore-cmp.txt` = `RESTORE-OK`（`cmp -s` 退出码 0），随后同命令同副本回到 6/0/0
- 共享工作树未被施加变异的核对结果：变异只在 `/tmp/study-mut-d` 内；`study` 工作树 `git status` 前后一致，`input-sha256.txt` 里被变异文件的散列即工作树当前值
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：① 本次只跑 `-Dtest=ModuleReportMysqlIT`，study 默认单测与并行 WIP 未纳入，不能读成"整仓全绿"；② 首版变异锚点按整段 SQL 匹配，缩进差一格即 NOT-APPLIED（那不是"变异被杀"也不是"变异存活"）；本目录存的是修好锚点、确认文件真被改过之后那次确实红，早期未生效的运行已丢弃且没记成通过；③ 页面/真机：待页面回归
- 脱敏位置与保留范围：不涉及真实凭据 —— 容器口令由脚本运行时随机生成、只经环境变量传入，日志与仓库里都没有它；夹具手机号是 `it-d-<id>` 合成值，不含真实手机号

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
- 实际交付版本与本证据一致：**是**（同批三条记录共用同一次基线；输入散列见 `input-sha256.txt`）
- 自动化验收：D 绿 6/6；weapp 侧共用夹具断言 5/5；新文件 `tsc --noEmit`、`eslint` 均 0 问题
- 页面/真机回归：**待页面回归**
- 未完成项及下一步：窗口查询 `getStudentKnowledgePointRecentResultStats` 未单独立变异：它只取最近 3 批，多一条干扰行不改变条数，要换干扰行的时间位置才有信号 —— 记为下一步
