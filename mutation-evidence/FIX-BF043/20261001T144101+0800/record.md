# FIX-BF043 第二轮 / 补护栏漏口 + 覆盖更新分支 + 五个变异（全杀）

- 交付项：BF-043 修复的自动化部分，按用户 2026-10-01 复核的三条修正重做：
  ① 源码护栏漏掉**逐题练习**那处（它走 `buildAdvice(...)` 不是 `persistXxx(...)`）；
  ② "覆盖更新的等值 WHERE 会因亚秒失配"这条**推断不成立**，撤销归因；
  ③ D48 文档与代码现状冲突，同步更新。
- 与上一轮的关系：`../20261001T141643+0800/` 保留但**已被本目录取代**（那轮的"三个变异全杀"成立，
  "五处都受护栏保护"不成立；连带那条错误归因也在本目录纠正）。
- 执行者、时间及时区：Qoder agent，2026-10-01 14:41–15:0x +0800

## 输入与恢复材料

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD | `study` HEAD `143d669`；修复与工作树状态由 `delivery.patch` 承载（34312 字节 / 18 hunks，13 个文件） |
| patch 可还原性 | 在 `git archive HEAD` 解出的纯净副本上 `patch -s -p1` **rc=0**，随后 13 个文件与当前工作树**逐字节一致** |
| 交付态散列 | 见 `sha256.txt`（**最后一次改动之后重算**，含护栏与 IT 的新版本） |
| 工具链 | openjdk 21.0.12-tem、Maven 3.9.16、`-o` 离线；IT 用独立临时 MySQL（36 张表） |
| 隔离副本 | `/tmp/bf043-mut2/study`（备份改用 `$SRC` 绝对路径，且备份为空即 `exit 1`；还原 `cmp` 失败即 `exit 1`） |

## 判据现在的形状

1. `AiClockTest`（2 条）：200 次采样 `nano==0` + 截断语义。
2. `AiGeneratedAtSourceGuardTest`（3 条，**两道判据**）：
   ① 落库/组实体方法实参里不许出现裸 `LocalDateTime.now()`，方法名同时覆盖 `persist\w*\(` 与 `build\w*\(`
   —— 只匹配 `persist` 就是上一轮的漏口；② 五个文件里必须仍能找到 `AiClock.nowSecondPrecision()` 调用点
   —— 否则"把时间实参整个删掉"能绕过第①道。
3. `StudyReportAdviceTimestampMysqlIT`（**4 条**，真 MySQL 走真实服务）：
   同一指纹的"新生成→落库→复用"（首次 `reused=false`、第二次 `reused=true`、`chat` 恰好一次、`nano==0`、独立连接回读与两次响应一致、格式化字符串一致）；
   **首次响应值拿去等值查库必须命中**（钉"响应值与库值同一点"，**不再声称**这等于生产覆盖更新会失败）；
   **报告统计变化 → 走真实覆盖更新分支**（`reused=false` 重新生成、时间整秒、`advice_id` 不变、该学员仍只有一行、`chat` 两次）；
   `.900000` 进位机制直插库证明。

## 运行与变异

| 阶段 | 退出码 / 数量 | 日志 |
| --- | --- | --- |
| 基线 定向 | 0 / 5/5 | `logs/baseline-units.log` |
| 基线 IT | 0 / **4/4** | `logs/baseline-it.log` |
| 基线 全量单测 | 0 / **237/237** | `logs/full-baseline.log` |
| 恢复 定向 / IT / 全量 | 0 / 5/5、**4/4**、**237/237** | `logs/restored-*.log` |

| 变异 | 改动 | 红了谁 | 逐字读数 |
| --- | --- | --- | --- |
| M1 | `AiClock` 去掉 `.truncatedTo(SECONDS)` | 定向 2 红；IT **3 红** | `expected: <0> but was: <809499000>` 型；覆盖更新分支那条同样红 |
| M2 | 报告那处退回裸 `now()` | 定向 1 红（护栏）；IT **3 红** | 护栏点名 `StudyReportAdviceService.java:…` |
| M3 | 阶段通知那处退回裸 `now()`（IT 覆盖不到） | 定向 1 红（护栏）；**IT 4/4 绿** | `违规处：[StudyStageNoticeService.java:100 把裸 LocalDateTime.now() 传给落库/组实体方法, …里已经找不到 AiClock.nowSecondPrecision() 的调用点]` |
| **M4** | **逐题练习那处退回裸 `now()`（上一轮的漏口）** | 定向 **1 红**（护栏抓到，漏口已补）；IT 不参与 | `违规处：[study/doquestion/service/DoQuestionResultAiAdviceService.java:115 把裸 LocalDateTime.now() 传给落库/组实体方法, …里已经找不到 AiClock.nowSecondPrecision() 的调用点]` |
| M5 | 把那处 `AiClock` 调用整个换成固定时间 | 定向 1 红（第②道判据） | `…必须走 AiClock.nowSecondPrecision()… ==> expected: <true> but was: <false>` |

上一轮"三个变异全杀"里 **M4 是不成立的**（当时护栏抓不到逐题练习那处）；本轮 M1–M5 五个各红自己该咬的范围，
其余用例照常绿，恢复态三档复跑全绿，四个被碰过的源码文件与共享工作树 `cmp` 全部 `clean`。

## 撤销的错误归因（本轮主要更正）

上一轮我写"连带形状：覆盖更新的 `WHERE generated_at = ?` 用内存里那个带亚秒的值 → 匹配不到 → 0 行更新 → 走兜底"。
核对源码后**撤销**：`StudyReportAdviceService:227` 的等值条件取的是 `previousAdvice.getGeneratedAt()`，
即**库里回读**的值，本来就是整秒；与本次新生成的内存值不是同一来源。
因此 IT 里"首次响应值拿去等值查库"那条红只说明"内存值与库值不同点"，**不能**当作生产覆盖更新会失败的证据。
要验覆盖更新就得真的走进那个分支 —— 已补"报告统计变化 → 覆盖更新"这条用例（`advice_id` 不变、仍只有一行）。
同步撤掉的地方：`AiClock` 类注释、`study/AGENTS.md`、`bugfix.md` BF-043、《三端自动化测试实施方案.md》§6、
以及《小程序联调差距分析.md》D48（该条同时从 `[ ]` 改 `[x]` 并补"仍未闭环"两条腿）。

## 一次没算数的尝试（如实记）

M5 第一次施加时我漏了一个右括号（`LocalDateTime.of(2026, 1, 1, 0, 0)` 后少一个 `)`），副本编译失败
（`需要')'或','`）。按 `README.md:38`「编译失败不能算变异被杀」，那一轮日志已删除、不作证据；
保留的 `logs/mutant-M5-clock-call-removed.log` 是修正语法后的重跑（exit=1 / 定向 1 红）。
备份与还原这次都带 `exit 1` 硬失败，就是为了不再出现上一轮那种"静默还原失败"。

## 验收结论与未闭环

- 三层判据齐全且各自能被真实错误打动（5 个变异全杀）；BF-043 在**自动化层**闭环。
- 仍**不关闭**：真实冒烟要先重启 dev 后端（共享资源，等用户点头），且必须先证明首包是真新生成
  （旧缓存能同时骗过首包与复用两条断言）；weapp 侧 AI 卡片 `generatedAt` 展示待页面回归。
- 新 IT 未接进 `.githooks/pre-push` 重层与 CI（接进去每次重层多约 40s 起库），待用户决定。
- 不证明的：真实网关回包形状、锁的原子语义（分别属冒烟与 `AiGenerationLockRedisIT`）。
