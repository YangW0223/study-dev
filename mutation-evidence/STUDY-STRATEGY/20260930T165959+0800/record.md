# STUDY-STRATEGY / strategy 包 56 条用例的反向对照（9 个变异，**8 杀 1 活**）

- 交付项：`6bd2616 test(策略与后台): strategy 包 56 条单测补齐，路由/升降档/导入校验/短信失败分支全钉住`
  （15 个 strategy 测试类 52 条 + `SysMsgInfoServiceImplTest` / `SysUserInfoLoginTest` 各 2 条 = 56 条）。
  同日两笔工程化一起入账：`f904030`（`.githooks/pre-push` 两层本地合并门禁）、`3b0e9db`（`-Pcoverage` jacoco 度量口径）。
- 证据用途：**实际交付版本**。这批用例 09-30 15:02 进仓库后既没在《三端自动化测试实施方案.md》§6 记条目，也没有反向对照归档，
  按 `AGENTS.md:144`「源码/测试文件存在不代表已验收」与方案 `:77`「不以文件存在、用例很多验收」补这笔。
- 执行者、时间及时区：Qoder agent，2026-09-30 16:59–17:06 +0800
- 覆盖范围与不证明：本证据只证明 **message 路由表、短信收场、知识水平升降档、模块练习难度带、导入校验**这五族在**单测层**能被真实错误打动。
  不证明：真实阿里云短信网关行为（见 S2）、MySQL/Redis 落点（属 `ModuleReportMysqlIT`/`SecurityChainRedisIT`/`AiGenerationLockRedisIT` 三个 IT 脚本的范围）、页面与真机。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty | `study` HEAD `6bd26160ac7f5aea5d069a0454c7fa1b36657d15`；运行时 `git status --porcelain` 只有一个未跟踪日志 `study-biz/logs/2026-09/debug.2026-09-30.0.log.gz`（当天 16:4x 前工作树里还有别人一笔 `application-dev.yml` 未提交改动，本轮开始前已被其本人还原，与本交付无关） |
| 工具链 | openjdk 21.0.12（temurin，2026-07-21 LTS）、Apache Maven 3.9.16，全程 `-o` 离线 |
| 隔离副本 | `rsync` 工作树到 `/tmp/study-strategy-mut/study`，排除 `.git`、各模块 `target/`、`logs/`；`~/.m2` 只读共享 |
| 命令 | `mvn -o -B -pl study-biz -am test -Dtest=<类名> -Dsurefire.failIfNoSpecifiedTests=false`（`-am` 把 `study-common-*`/`study-api` 从**副本源码**编进 reactor，所以变异不需要 `mvn install`，也不碰 dev 后端） |
| 散列 | 见 `inputs.txt`：5 个被变异源码 + 5 个测试类 + lock 无关 |
| dev 后端 | 全程未重启未干预（PID 30958，16:34:44 起，`/v3/api-docs` 200） |

## 三次运行

| 阶段 | 范围 | 退出码 / 数量 | 日志 |
| --- | --- | --- | --- |
| 基线 | 5 个测试类（25 条） | 0 / `Tests run: 25, Failures: 0, Errors: 0` | `logs/baseline.log` |
| 变异后 ×9 | 每个变异跑它自己的类 | 见下表 | `logs/mutant-<名>.log` |
| 恢复 | 同基线 5 类 | 0 / 25/25 绿 | `logs/restored.log` |
| **恢复（全量单测）** | `mvn -o -B -pl study-biz -am test` | 0 / **`Tests run: 228, Failures: 0, Errors: 0, Skipped: 0`** | `logs/restored-full-suite.log` |

228 = 09-29 那批记录里的 172 条之后的增量（`6bd2616` +56、`1eb0ead` +1 等），本轮不重复计旧账。

## 九个变异与各自咬到的用例

| 变异 | 文件与改动 | 红了谁 | 逐字读数 |
| --- | --- | --- | --- |
| S1a | `content/SendMsgContext.java` 摘掉 `put(MsgTypeEnum.WX_MP, …)` 注册 | SendMsgContextTest > 邮件与公众号策略当前是返回null的桩_上下文原样透传给落库:115 | `NullPointer … because the return value of "java.util.Map.get(Object)" is null`（Errors: 1） |
| S1b | 同上，把 SMS 的注册键改成 EMAIL | SendMsgContextTest > 短信类型路由到短信策略并把发送结果落库:96 | 同上 NPE（Errors: 1） |
| S2 | `SendSmsMsgStrategyServiceImpl.java` 摘掉 **`Code!=OK` 分支**里的 `msgStatus.set(MsgStatusEnum.FAIL)` | **没有人红** —— `Tests run: 2, Failures: 0, Errors: 0` | 见下节「S2 存活说明」 |
| S3 | 同上，catch 分支 `MsgStatusEnum.NOT` → `FAIL` | SendSmsMsgStrategyServiceImplTest > 客户端构建异常时状态归NOT:70 | `expected: <NOT> but was: <FAIL>` |
| S4 | `KnowledgeLevelModelStrategyServiceImpl.java` GREEN 分支阈值判定改 `if (false)` | KnowledgeLevelModel…Test > 绿色不足3条什么都不做:92 | `NeverWantedButInvoked` — `updateStudentKnowledgeLevel(...) with arguments: [7, STUDY_CENTER]`（只答了 2 条也升了档） |
| S5 | 同上，GREEN 的「学霸已到顶不再升」守卫摘掉 | 同上类 > 学霸绿色3连已到顶_连计算标记也不清:124 | `NeverWantedButInvoked` — `… with arguments: [7, STUDY_STRONG]`（到顶还升） |
| S6 | 同上，RED 分支降级目标 `STUDY_GRASS` → `STUDY_CENTER` | 同上类 > 红色3连从学中降到学草_学草红3连不动:133 | `Argument(s) are different! Wanted: updateStudentKnowledgeLevel(7, STUDY_GRASS)` —— 该降成学草的降成了学中 |
| S7 | `ModuleQuestionStudyCenterStrategyServiceImpl.java` 学中首组难度带 `SEVEN` → `FOUR` | ModuleQuestionStrategyServiceImplTest > 学中_首组或当前错1题走L7L6L5:73 | `expected: <{5=2, 6=2, 7=1}> but was: <{4=1, 5=2, 6=2}>` |
| S8 | `ImportSysUserCheckStrategServiceImpl.java` 摘掉批内用户名重复校验 | ImportSysUserCheck…Test > 批内用户名重复时按行报错:76 | `Expected ApiException to be thrown, but nothing was thrown` |

杀死的 8 个里红数都是 1，且各自只红自己族里那一条 —— 其余同类用例照常绿，说明这些用例不是「一条改动全体抖」的弱断言。
S1a/S1b 的红形态是 **NPE 而不是断言不等**：路由表少一项，`Map.get(type)` 直接返回 null 再点 `sendMessage` 就炸。
这正是 `afterPropertiesSet()` 那段三兄弟 `if/else if` 的真实病灶（改键名、漏注册都表现为运行期空指针），
按 `README.md:38`「编译失败/依赖加载失败/零用例不算杀死」的口径复核过：这两条是**用例执行阶段**在生产代码里抛出的，
surefire 计 `Errors: 1`，`Tests run: 3` 非零，属于真杀死。

## S2 存活说明（这是本轮最有价值的一条）

摘掉 `Code!=OK` 分支的 `msgStatus.set(FAIL)` 之后，`SendSmsMsgStrategyServiceImplTest` 两条用例**仍全绿**。
定位（读源码 + 副本日志）：

1. `发送失败时状态FAIL_验证码已生成但不落Redis` 把端点写成 `http://127.0.0.1:1`，而这个串是**被 SDK 当 host 用的**
   （日志逐字：`java.net.UnknownHostException: http: nodename nor servname provided, or not known`），
   于是它打到的是 `.exceptionally()` 腿，不是 `body.getCode()!=OK` 腿；两条腿都写 `FAIL`，所以断言接得住、也测不到 S2。
   该用例原注释**错的那一处是「必然拒绝连接」**（实况是主机名解析失败）；注释里说它走"真实网络异常路径"这一点本身成立，
   DNS 解析失败就是真实网络异常。已随本轮把那句改准。
2. `Code==OK` 腿（唯一会 `redisService.set(短信验证码key, code, 5, MINUTES)` 的那条）在单测层同样没有判据。
   本轮试过用 JDK 自带 `com.sun.net.httpserver` 起本机假网关，实测接不进来：`ClientOverrideConfiguration` 虽有 `setProtocol`，
   但 `SendSmsMsgStrategyServiceImpl` 没有调用它，客户端默认 HTTPS，明文本机服务成不了它的端点。
   **当时据此写的「得先抽 seam（生产代码改动）」这条结论下早了** —— 用户评审指出：假网关失败只排除了那一条测试路线。
   实测可行且**不动生产代码**的路线是 `mockStatic(AsyncClient.class)`（Mockito 5.7 的 inline mock maker 默认支持），
   补测与随后的五个变异全杀见 **`../../STUDY-STRATEGY-S2-FIXED/20260930T200820+0800/record.md`**。
3. 「S2 的后果」这一处我原先写成「记成 SUCCESS 且**不带失败原因**」不准确：变异只删状态赋值，`failReason.set(message)` 仍在，
   实际形状是 **SUCCESS + 网关失败原因一起被写进发送记录**（`SendMsgContext.executeStrategy` → `saveSysMsgInfo`），
   是一条自相矛盾的记录，而不是缺字段。
4. 该批把腿命名为「③网络异常 / ④构建期异常」偏窄：`exceptionally()` 也接住响应处理内部抛出的异常（Redis 写入失败那一类），
   `catch` 是整个 `try` 的同步兜底（含 `.get()` 被中断），不只客户端构建。
5. 本轮**未实测**「无条件写 Redis」也不会红，那句当时只是推断；已在 **`../../STUDY-STRATEGY-S2B-SURVIVAL/`** 用同一副本实测确认为存活
   （旧两条用例下 `Tests run: 2, Failures: 0`）。

处置（本批当时的范围）：只把测试类注释改成如实（不动用例逻辑、不为了杀死 S2 而写空气断言），把缺口登记到 §6 待拍板。
补测不在本批范围内，见上面第 2 条指向的 S2-FIXED 目录；那批之后本类的覆盖面是四条腿齐全，计数 228 → **232**。

## 恢复与共享工作树核对

- 9 轮每轮 `cp` 回原字节 + `cmp`，全部 `restored-ok cmp`；恢复态 25/25、全量 228/228 绿。
- 收尾对 5 个被碰过的源码文件 `cmp` 共享工作树 vs 原字节，五个全 `clean` → **共享工作树未被施加变异**（`README.md:40` 这次做到了）。
- 变异之后共享树里唯一的源码改动是 `SendSmsMsgStrategyServiceImplTest.java` 的**注释如实化**（无逻辑变化，
  改后该类仍 2/2 绿）：旧 `7e7b6dba…` → 新 `6e8d3d8752570a365cc4526bbc75ffc63be33d215bff8f1d408ecb508b55ffa9`。

## 偏差（如实记）

1. 每轮只跑对应测试类（定向 `-Dtest`），不跑全量；只有基线恢复处跑了全量一次，避免 9 轮 × 全量的重复。
2. `S*.patch` 是 `diff -u 原字节 变异后`，路径为 basename、无 `a/ b/` 前缀，不能直接 `git apply`，与 `../BACK-PERM-CHAIN/` 同一形态。
3. S4/S5 落在同一个 `if` 表达式上（阈值 / 封顶守卫），是有意分两刀，为了分别证明两条守卫各自有判据。
4. S1a/S1b 的红是运行期 NPE（Errors 计数）而非断言不等；判据已在上文按 `README.md:38` 复核。
5. `inputs.txt` 里的测试类散列是**变异轮次时刻**（= HEAD 版本）；S2 之后做的注释如实化会改变该散列，已在上表登记新旧值。

## 验收结论

- 目标用例基线通过 → 改错对应生产行为后目标断言失败 → 恢复后通过：**8/9 成立**；S2 不成立，且**原因是覆盖面真缺**，不是环境噪音。
- 自动化验收：strategy 包这 56 条现在按方案 `:77` 有了反向对照，五族里四族（路由表、升降档、难度带、导入校验）证明能捕获真实错误；
  短信族在本批只证明了异常腿（后续批已补齐，见 `../../STUDY-STRATEGY-S2-FIXED/`）。
- 页面/真机：不适用（本包无页面腿）；模块练习与报告的页面回归仍记在 `bugfix.md` 的 BF-003/BF-022/BF-026 等条目与真机清单里。
- 未完成项（**本批口径，后续已部分补齐**）：① ~~短信 `Code!=OK` / `Code==OK` 两条腿需要抽 seam（待拍板）~~
  → 同日按 `mockStatic` 路线补齐，**未动生产代码**，见 `../../STUDY-STRATEGY-S2-FIXED/20260930T200820+0800/`；
  ② `SendEmailMsgStrategyServiceImpl`、`SendWxMpMsgStrategyServiceImpl` 两个桩实现本身仍是 0% 覆盖（jacoco 里各 2 行），它们的 S1a 反向对照只能证明路由表，不证明桩体本身；③ controller 层 0%（方案 `:343` 自列的 Web 切片待办）。
