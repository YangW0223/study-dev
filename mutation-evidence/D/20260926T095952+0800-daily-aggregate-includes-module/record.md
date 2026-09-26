# D-3v2 / daily-aggregate-includes-module（夹具 v2 口径）

- 交付项：D（模块练习「逐题提交 → 提交本次报告 → 落库后读回」MySQL 对账 IT）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 20260926 09:59 归档；运行时刻以各 `logs/*.log` 里的 `Finished at` 为准（本目录名是归档时刻）+0800
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第一批 D；夹具口径 v1→v2 的来龙去脉见 bugfix.md BF-020
- 覆盖范围与不证明的内容：只证 当天汇总把模块练习算进知识点口径。**不证明** 页面展示与真机（待页面回归），也不证明 dev 库真实历史数据满足同样口径。

## 为什么这一批是重跑的

同日 00:51 / 00:58 / 00:59 那三份归档用的是夹具 v1。v1 把未答题按「计入汇总、算 error」构造（6 题 / 50% / 红），
而模块练习页面实际传 `unansweredAsError={false}`（`weapp/.../exercise/index.tsx:313`），
`buildQuestionResults`（`src/utils/exerciseResult.ts:30-49`）在该口径下不为未答产出条目 ——
未答既不进汇总也不进单题记录。那是**夹具与业务不一致**，不是产品缺陷；
v2 按页面真实口径重建（5 题计分 / 3 对 / 60% / 黄），三条控制因此全部重跑。
旧目录保留并已标 `SUPERSEDED.md`，避免有人拿旧口径的绿跑当现状。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study` HEAD `cb620bb`（本次夹具与 IT 的改动尚未提交时拍摄，见 `input-sha256.txt` 的逐文件散列）；工作树 dirty 部分属并行会话（`RedisService.java`、`AiGenerationLockService.java`、`AGENTS.md`、`ModuleQuestionServiceImplTest.java` 等），整体随副本带走、未回提 |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 副本 `rsync -a --exclude .git --exclude target/ study/ /tmp/study-mut-d2`（43MB，含上述 WIP）；WIP 本体仍在共享工作树，`git -C study diff` 可取回 |
| 测试、被变异源码、夹具、配置路径与散列 | 见 `input-sha256.txt`（三个 IT 文件 + `module-report-attempt-v2.json` + 被变异文件 + weapp 夹具副本） |
| lock 文件散列、runner 与工具链版本 | 无 lock 文件；Maven 离线 `-o`、JDK 21、surefire 3.5.4、JUnit 5、node v24.19.0（weapp 侧 5 条夹具断言） |
| OS / 容器镜像 / 非敏感测试配置 | macOS 26.7（arm64）、Docker 29.7.2、`mysql:8`（本地镜像，不联网）；独立容器 `--rm`、仅 127.0.0.1 动态端口、随机 root 口令、不挂 dev 数据卷、退出即删 |
| 隔离副本起始内容与目标工作树相同的证据 | `start-cmp.txt`：XML、Service、夹具、IT 四项 START-SAME-*（这一项是上一批 v1 归档缺的，本次补上） |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志文件 |
| --- | --- | --- | --- |
| 基线（隔离副本，未变异） | `bash scripts/test-report-mysql.sh -o`（cwd=`/tmp/study-mut-d2`） | 0；Tests run 6 / Failures 0 / Errors 0 | `logs/baseline.log`、`logs/baseline-copy.log` |
| 变异后 | 副本内施加 `mutation.patch` 后同命令同目录 | 1；Tests run 6 / **Failures 1** / Errors 0 | `logs/mutant.log`、`mutation.patch` |
| 恢复后 | `cp` 回原字节 → `cmp` 退出码 0（`restore-cmp.txt`）→ 同命令同目录 | 0；6 / 0 / 0 | `logs/restored.log` |

- 变异内容：`getStudentDoQuestionResultInfos` 的 `and question_classify = 'knowledge_point'` → `in ('knowledge_point', 'module')`
- 预期捕获它的用例 / 断言：`dailyAggregateStaysSeparateFromThisReport` 第 321 行「当天汇总批次数」
- 实际失败断言与日志位置：`expected: <1> but was: <2>` —— 本次模块练习混进了只看知识点的当天汇总（完整堆栈在 `logs/mutant.log`）
- 排除假红的证据：变异后 Tests run 仍为 6（非零用例、无编译/上下文失败），其余 5 条照常通过，红的是目标断言本身
- 原字节恢复：`restore-cmp.txt` = `RESTORE-OK`，随后副本重跑回到 6/0/0
- 共享工作树未被施加变异的核对结果：变异只在 `/private/tmp/study-mut-d2`；副本收尾再 `cmp` 两个被测文件仍 SAME
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：
  ① IT 只跑 `-Dtest=ModuleReportMysqlIT`，study 默认单测与并行 WIP 未纳入，不能读成整仓全绿；
  ② 未答那题走的是 `POST /module_question`（不落库、只驱动组末决策），不在本 IT 口径内 —— 那一段由 weapp E2E 场景 18/19 覆盖；
  ③ 窗口查询 `getStudentKnowledgePointRecentResultStats` 未单独立变异：它只取最近 3 批，多一条干扰行不改变条数，要换干扰行的时间位置才有信号；
  ④ 夹具把干扰批次 X1 播在运行日 00:01，整轮跨过本地 00:00 时当天汇总会漂红 —— IT 自身的日期边界脆弱点，未改成相对 `now` 播种；
  ⑤ 页面/真机：待页面回归
- 脱敏位置与保留范围：不涉及真实凭据 —— 容器口令随机生成、只经环境变量传入，日志与仓库里都没有它；夹具手机号是 `it-d-<id>` 合成值

## 验收结论

- 目标用例基线通过 → 目标行为改错后断言失败 → 恢复后通过：**成立**
- 实际交付版本与本证据一致：**是**（散列见 `input-sha256.txt`，三条同批）
- 自动化验收：`bash study/scripts/test-report-mysql.sh -o` 6/6；`cd weapp && npx vitest run tests/utils/moduleReportFixture.test.ts` 5/5；`node --test study-dev/scripts/tests/contract-diff.test.mjs` 与本条无关
- 页面/真机回归：**待页面回归**
- 未完成项及下一步：错题本页面的知识点名称回填（Milvus）不在此 IT 内；掌握度窗口混 classify、级别窗口不分课程、当天汇总排除模块练习，见 bugfix.md BF-021 / BF-022 待产品核对
