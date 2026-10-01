# FIX-BF043 / AI 建议 generatedAt 秒精度：修复 + 三层判据 + 三个变异全杀

- 交付项：`bugfix.md` BF-043（学习报告 AI 建议首次生成与复用返回的 `generatedAt` 不一致，P2，2026-09-30 真实冒烟 11/12 暴露）。
- 证据用途：**实际交付工作态**。`study` HEAD `143d669`，修复与测试都在**未提交的工作树**里；
  完整 WIP 由本目录 `delivery.patch` 承载 —— 已在 `git archive HEAD` 解出的纯净副本上实测：
  `patch -s -p1` rc=0，13 个文件与当前工作树**逐字节一致**（脚本输出"全部一致 ✓"）。
- 执行者、时间及时区：Qoder agent，2026-10-01 14:16–14:2x +0800

## 根因（比登记时多两环）

登记写的是"首次返回内存对象、复用从库里回读"。核对后补两环：

1. **MySQL 的 `DATETIME`（秒精度）对亚秒是四舍五入，不是截断**。写 `…:52.900000` 落库成 `…:53`，
   写 `…:52.100000` 落库成 `…:52` —— 所以这个差只在亚秒 ≥ 0.5 时暴露。
   本轮把这件事做成**不依赖时钟运气**的判据（IT 第三条：同一张表直插 `.900000`，回读必须 `+1s`）。
2. **HTTP 序列化也只保留秒**：`study-common-core/.../jackson/JavaTimeModule.java:42` 用
   `DatePattern.NORM_DATETIME_FORMATTER`（`yyyy-MM-dd HH:mm:ss`）序列化 `LocalDateTime`。
   所以首次响应是"内存值舍掉小数"，复用响应是"库值进位后的秒"，接口上表现为差一秒的字符串；
   登记里"约半数概率"这个说法只在亚秒均匀分布时成立，本轮不再当结论用。

五处产生点（`StudyReportAdviceService:131`、`ErrorBookAiAdviceService:152`、`KnowledgePointAiAdviceService:141`、
`DoQuestionResultAiAdviceService:116`、`StudyStageNoticeService:101`）形状相同：把同一个 `LocalDateTime.now()`
既交给落库又交给响应。**实际失败证据只有报告类**，另外四类是同形风险，本轮不声称它们已经实测出错。

还查到一个连带形状（本次未单独立用例，按推断记着）：`persistCurrentAdvice` 走覆盖更新时，
`updateCurrentAdviceIfUnchanged` 的 `WHERE generated_at = ?` 用的是内存里那个带亚秒的值，
秒精度列匹配不到 → 影响 0 行 → 落进 `affected != 1` 的兜底分支。IT 第二条钉的是"首次响应的值必须能在库里等值命中"，
M1/M2 变异下它确实红（`expected: <1> but was: <0>`），所以这个形状不是空谈。

## 改法

- 新增 `com.zongdiao.study.biz.common.ai.AiClock`：`nowSecondPrecision()` = `LocalDateTime.now().truncatedTo(SECONDS)`，
  类注释写明"为什么必须整秒"。
- 五处产生点全部改走 `AiClock`，**没有动**列类型、没有加 Clock 注入口、没有改任何响应形状。
- 判据三层：
  1. `AiClockTest`（2 条）：200 次采样 `nano==0` + 截断语义等价。
  2. `AiGeneratedAtSourceGuardTest`（3 条）：扫这五个 service 的源码，落库调用里出现裸 `LocalDateTime.now()` 就红；
     清单文件必须存在；`AiClock` 自身截秒。**IT 只能钉住它走过的那条服务路径，另外四类靠这条护栏** —— 这是本轮的取舍，
     新增第六张 AI 结果表时必须把这个清单加进去（清单本身即评审触点）。
  3. `StudyReportAdviceTimestampMysqlIT`（3 条，真 MySQL + `scripts/test-ai-timestamp-mysql.sh`）：
     走真实 `StudyReportAdviceService` 的**新生成 → 落库 → 再请求复用**，断言首次 `reused=false`、
     第二次 `reused=true`、`aiChatService.chat` 恰好一次、首次响应 `nano==0`、
     独立第二条连接读回的 `generated_at` 与两次响应逐字相等、且格式化后的字符串相同；
     第三条把"DATETIME 对 `.900000` 进位"这个机制钉在库里（不等运气）。
     装配边界写死在 `AiAdviceItApplication` 类注释：HTTP/安全链缺席（直接放 `StudentUser`）、
     报告聚合与 `AiChatService` 是 mock → **本 IT 不消耗大模型额度，也不替真实网关回包形状背书**；
     `RedisService` 是 mock，锁的原子语义仍由 `AiGenerationLockRedisIT` 负责。

## 三次运行（隔离副本 `/tmp/bf043-mut/study`，共享工作树未施加变异）

| 阶段 | 退出码 / 数量 | 日志 |
| --- | --- | --- |
| 基线（全量单测） | 0 / **`Tests run: 237, Failures: 0`** | `logs/full-baseline.log` |
| 基线（定向 2 个类） | 0 / 5 / 5 | `logs/baseline-units.log` |
| 基线（IT，真 MySQL 36 表） | 0 / **3 / 3** | `logs/baseline-it.log` |
| 变异后 ×3 | 见下表，全部红 | `logs/mutant-*.log` |
| 恢复（定向 / IT / 全量） | 0 / 5-5、**3-3**、**237/237** | `logs/restored-units.log`、`restored-it.log`、`restored-full.log` |

## 三个变异

| 变异 | 改动 | 红了谁 | 逐字读数 |
| --- | --- | --- | --- |
| M1 | `AiClock` 去掉 `.truncatedTo(SECONDS)` | 定向 2 红（`AiClockTest` + 护栏的截秒断言）；IT 2 红 | `生成时间必须整秒…：2026-10-01T14:17:04.…` / `expected: <0> but was: <109434000>` / IT：`交给落库与响应的生成时间必须是整秒…实际 2026-10-01T14:17:38.809499 ==> expected: <0> but was: <809499000>`；IT 等值那条 `expected: <1> but was: <0>` |
| M2 | 报告服务那处产生点退回裸 `LocalDateTime.now()` | 定向 1 红（护栏）；**IT 2 红** | 护栏：`AI 结果的 generated_at 必须走 AiClock.nowSecondPrecision()…违规处：StudyReportAdviceService.java:…`；IT 同 M1 两条 |
| M3 | **IT 覆盖不到的那处**（阶段通知）退回裸 `now()` | 定向 1 红（护栏）；IT 仍 3/3 绿 | 正是护栏的独立价值 —— 没有它，这一处回退不会有任何测试变红 |

三个变异各红自己该咬的范围，其余用例照常绿；恢复后 237/237 与 IT 3/3 复跑通过。
`cp`+`cmp` 逐轮还原，收尾对 `AiClock.java`、`StudyReportAdviceService.java`、`StudyStageNoticeService.java`
三个文件核对共享工作树 → 全部 `clean`。

## 偏差与弯路（如实记）

1. **第一版 harness 整个作废**：脚本里备份原始文件的 `cp "$f" …` 用了相对路径，而脚本没有 `cd` 到仓库根，
   三份 pristine 备份全部没生成 → 每个变异后的"还原"静默失败，副本被连续变异污染；
   那一轮的日志（含 `MODIFIED-IN-SHAREDTREE` 的假告警和 `restored … Failures: 3` 的假恢复）已删除、未留档。
   共享工作树**没有被碰到**（变异目标一直是 `$ISO/…`；事后逐行核对五处产生点与 `AiClock` 内容无残留）。
   教训：还原步骤必须 `cmp` 失败即 `exit 1`，不能只 `echo`；已写进第二版脚本。
2. **IT 头两次失败不是判据问题，是我的接线问题**：① `create_by cannot be null` —— `StudentUser` 只设了 `studentId`，
   生产审计填充器取的是 `authentication.getName()`，必须给合成手机号（照 `ModuleReportMysqlIT.login()` 的写法）；
   ② 机制探针那条 `No value specified for parameter 1` —— 我把 `setLong` 写在 `executeQuery()` 之后。
   两次都是先红后修，不留"当时其实没测通过"的模糊说法。
3. **基线 IT 日志当时没留**：harness 只跑了恢复态 IT，所以事后在同一个副本（`cmp` 确认 `AiClock` 与共享树一致）
   补跑一次存成 `logs/baseline-it.log`，它是**补跑**，不是当时同轮的产物。
4. `-Dtest=A+B` 不是 surefire 语法（要用逗号），第一版定向跑因此取不到计数。
5. 三个变异的 `.patch` 与既有各批同形态：`diff -u pristine 变异后`、路径为 basename，只作记录、不承诺 `git apply`。
6. 日志脱敏：本 IT 不含真实手机号（合成 `13800000000`）、不含密钥；`Bearer ey` 与 Spring 口令行两条归零自检 0 命中。

## 验收结论与未闭环

- 目标用例基线通过 → 三处改错分别打红 → 恢复后通过：**成立**。
- 自动化验收：BF-043 的机制、五处产生点、真实服务的"新生成→落库→复用"三层都有判据，且都不依赖大模型。
- **不据此关闭 BF-043**：登记里明确要求覆盖真实冒烟与相关页面回归。
  `ai-smoke.sh` 复跑要真调一次大模型并写 AI 结果表（消耗额度），且必须先证明首包确实是新生成
  （旧缓存能同时骗过首包与复用两条断言，所以"12/12"本身不可信 —— 不能只凭冒烟关闭）；
  另外 dev 后端目前跑的是**本修复之前**的字节码（PID 24247，早于这次工作树改动），
  真实冒烟复跑需要先重启 dev 后端（共享资源，等用户点头）。
- 页面/真机：AI 建议卡片展示的 `generatedAt` 文案未复测，属 weapp 侧，待页面回归。
- 门禁接入：新 IT 未加进 `.githooks/pre-push` 的重层清单（那会让每次重层 push 多一次 MySQL 容器，约 +40s），
  这条也要用户决定。
