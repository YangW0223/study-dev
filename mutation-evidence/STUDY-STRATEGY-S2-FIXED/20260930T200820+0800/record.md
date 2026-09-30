# STUDY-STRATEGY-S2-FIXED / 短信两条响应腿补测（**未改生产代码**）+ 五个变异全杀

- 交付项：把 `../../STUDY-STRATEGY/20260930T165959+0800/record.md` 里 **S2 存活** 那条缺口补成有判据。
  补测路线换了 —— 用户评审指出「明文假网关失败只排除了那一条测试路线」，改用 Mockito 5.7 的
  `mockStatic(AsyncClient.class)`（inline mock maker 是 Mockito 5 默认，**不需要** `mockito-inline` 依赖）
  把 SDK 客户端摆成可控回包。**因此不需要抽 seam、不需要动 `study-biz/src/main`。**
- 证据用途：实际交付（本目录 + `study` 工作树里那四条新用例）。
- 执行者、时间及时区：Qoder agent，2026-09-30 20:03–20:14 +0800

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD | `study` HEAD `4012ccc`（= `6bd2616` + 那笔注释如实化），工作树含本次新增的 4 条用例 |
| 测试类 SHA-256 | **交付版 `d53fd3dc9455138fb77d9afa2a73826c76b55877064b542bf8d6b102b4065c8e`**（6 条用例 + 定稿 javadoc），相对 HEAD 的完整 WIP 见 `delivery.patch`（已在 HEAD 版副本上 `patch --batch -p1` 实际应用并与交付文件逐字节核对）；**五个变异轮次时刻是 `dbc03c9eb035…09a674`**，与交付版只差那段 javadoc，用例逻辑逐字节相同。定稿后的复跑证据是 `logs/final-green-class.log`（6/6） |
| 被测源码 | `SendSmsMsgStrategyServiceImpl.java` SHA-256 `d810522a…264e71`，与 `../../STUDY-STRATEGY/` 里那次**同一个字节**（本轮未改生产码）；变异态 `475a40ba…01fac` 见 `../../STUDY-STRATEGY-S2B-SURVIVAL/` |
| 工具链 | openjdk 21.0.12-tem、Apache Maven 3.9.16，全程 `-o` 离线 |
| 隔离副本 | `/tmp/study-strategy-mut/study`（沿用上一批的副本，只把测试类同步为新版）；**变异只落副本** |
| 命令 | `mvn -o -B -pl study-biz -am test -Dtest=SendSmsMsgStrategyServiceImplTest -Dsurefire.failIfNoSpecifiedTests=false` |
| dev 后端 | 未干预（PID 30958）；本批不依赖运行中的后端或容器；旧 DNS 用例仍执行 SDK 网络异常路径，响应用例使用 mock 客户端，不调用真实短信网关 |

## 四条新用例断什么

1. `网关回OK时状态SUCCESS_验证码按5分钟写进短信验证码key` —— `Code=OK` → SUCCESS、`failReason` 为 null，
   并用 `ArgumentCaptor` 逐项钉写入：key `sms_verification_code:13800000000`、value **等于本次发出去的那个码**、TTL `5` + `MINUTES`。
2. `网关回业务失败码时状态FAIL_原因取网关原文且不落Redis` —— `Code=isv.SMS_SIGNATURE_ILLEGAL`、`Message=签名不合法`
   → FAIL + `failReason` 逐字等于网关原文 + `verify(never()).set(...)`。
3. `成功腿写Redis抛错仍按异步链收成FAIL_且确实尝试写过一次` —— **走完整 `sendMessage`**（不抽方法），
   让 `thenApplyAsync` 里的 Redis 写入抛错，断最终 `msgStatus=FAIL`、`failReason` 带上原因、且 `set` 确实被调过一次
   （证明我们站在响应腿上，而不是根本没进 lambda）。这条是按用户评审第 5 条补的：抽开来单测那段代码证不出这个传播关系。
4. `网关回小写ok仍算成功_成功判定是大小写不敏感的` —— 特征断言（按现状钉住）：判定走 `equalsIgnoreCase`，
   上游回 `ok` 也算成并写 Redis。

## 三次运行

| 阶段 | 退出码 / 数量 | 日志 |
| --- | --- | --- |
| 基线（新 6 条 = 旧 2 + 新 4） | 0 / `Tests run: 6, Failures: 0, Errors: 0` | `logs/baseline.log` |
| 变异后 ×5 | 全部 exit=1，见下表 | `logs/mutant-<名>.log` |
| 恢复（本类） | 0 / 6/6 | `logs/restored.log` |
| 恢复（javadoc 定稿后再跑） | 0 / 6/6 | `logs/final-green-class.log` |
| **恢复（全量单测）** | 0 / **`Tests run: 232, Failures: 0, Errors: 0, Skipped: 0`** | `logs/restored-full-suite.log` |

计数口径：上一批全量是 228，本批新增 **4 条独立用例** → **228 → 232**。变异不增加用例数（此前把"挪出 if 的反向对照"错算成一条用例，已更正）。

## 五个变异与各自咬到的用例

| 变异 | 改动 | 红了谁 | 逐字读数 |
| --- | --- | --- | --- |
| S2 | 摘掉 `Code!=OK` 分支的 `msgStatus.set(FAIL)`（**上一批存活的那条，现被杀**） | 用例 2 一条 | `expected: <FAIL> but was: <SUCCESS>` |
| S2b | 把 `redisService.set(key, code, 5, MINUTES)` 从 `if` 里挪到 `if` 外 = 失败也写验证码 | 用例 2 一条 | `Never wanted here … set(…) with arguments`（`logs/mutant-S2b-redis-set-hoisted.log`） |
| S2c | 成功判定 `equalsIgnoreCase` → `equals` | 用例 4 一条 | `expected: <SUCCESS> but was: <FAIL>` |
| S2d | 摘掉成功分支里的 Redis 写入（换成一条 log） | 用例 1、3、4 **三条** | 用例 1 红在 `Wanted but not invoked: redisService.set(<Capturing argument ×4>)`；用例 3 红在 `响应处理里的异常不许被当成本次发送成功 ==> expected: <FAIL> but was: <SUCCESS>`；用例 4 红在同类 `Wanted but not invoked` |
| S2e | TTL `CODE_VALID` → `CODE_VALID * 6`（5 分钟变 30 分钟） | 用例 1、4 **两条** | `expected: <5> but was: <30>` |

S2d 一次点亮三条，说明这三条确实在盯"这次发送到底有没有把凭证落到 Redis"，而不是各自碰巧断中一个稳定值。

## 一次没算数的尝试（如实记）

`S2e` 第一次跑出来是 **BUILD FAILURE**，不是杀死：替换串里带了一个 `\*`，`re.sub` 把它原样写进源码，
编译器报 `非法字符: '\'`。那一轮的日志**留在目录里**（`logs/mutant-S2e-ttl-thirty-minutes.log`，含三条编译错），
但按 `README.md:38`「编译失败不能算变异被杀」，它只是那次失败动作的留痕，**不作为杀死证据**；
修正为 `CODE_VALID * 6` 后重跑出的才是上表那条 `expected: <5> but was: <30>`（`logs/mutant-S2e-ttl-multiplied.log`）。

本目录 `logs/` 共 **10 份**：`baseline.log`、`S2`~`S2e` 五份 `mutant-*.log`、上面那次编译失败留痕
`mutant-S2e-ttl-thirty-minutes.log`、`restored.log`（本类 6/6）、`final-green-class.log`（javadoc 定稿后再跑 6/6）、
`restored-full-suite.log`（全量 232/232）。

## 用户 20:29 复核后修的四处（以及复核自身踩到的一次）

1. **哈希**：本目录原先只记了轮次态 `dbc03c9e…`。现 `sha256.txt` 同时记 **交付版 `d53fd3dc…`** 与轮次态，并补 `delivery.patch`
   （测试文件相对 HEAD `4012ccc` 的完整 WIP），已在 HEAD 版副本上跑 `patch --batch -p1` → rc=0 → 与交付文件 `cmp` 一致（此前记成 `-p6`，与当前 git diff 的路径不符，本次复核已更正）。
2. **S2b 存活批次的材料**：首版那份人工摘要 `.patch` 不合格，已删；`../../STUDY-STRATEGY-S2B-SURVIVAL/` 现为重做版
   （真实 `diff -u` + 基线/变异/恢复三段日志 + `inputs.txt`，三段都是 `Tests run: 2, Failures: 0`）。
3. **S2e 的干净日志**：第一次写 `logs/mutant-S2e-ttl-multiplied.log` 时，一条 `patch -q` 用法错误中断了那条命令，
   那份文件里混进了失败动作的输出、且当时 mvn 的退出码取自那次污染的管道（显示 exit=1 而计数 6/6）。
   现**重新施加 `CODE_VALID * 6` → 独立 mvn 运行 → `cp`+`cmp` 还原**，`logs/mutant-S2e-ttl-multiplied.log` 为
   `exit=1 / Tests run: 6, Failures: 2`，红在 `expected: <5> but was: <30>` 与小写 ok 那条；
   同时 `logs/final-green-class.log` 重跑为 `exit=0 / 6/6`（此前那份也被同一个错误污染过退出码）。
4. **javadoc 里的相对路径**：`study` 侧类注释指向证据目录时漏了一级（写成 `study-dev/…`，从 `study/` 出发应是 `../study-dev/…`），已改；
   也正是这次改动让交付版哈希从 `1125f5a7…` 变成 `d53fd3dc…`，所以第 1 条里的哈希是在这次修改之后重算的。
5. 20:29 独立复核材料原先保存在 Codex 的独立 worktree `/Users/yang/.codex/worktrees/4b82/study-dev/`，尚未同步到本主仓库。
   本次已将原始证据迁入 [STUDY-STRATEGY-S2-REVIEW](../../STUDY-STRATEGY-S2-REVIEW/20260930T202906+0800/record.md)，
   并附 [归档修正后的复查](../../STUDY-STRATEGY-S2-REVIEW/20260930T202906+0800/followup/record.md)；原复核对应 `1125f5a7…`，本次复查对应 `d53fd3dc…`，不混写验证版本。

## 与上一批的关系（口径更正）

- 上一批那句「把成功腿的写入条件改成无条件也不会红」**当时是推断**；已在 `../../STUDY-STRATEGY-S2B-SURVIVAL/` 实测：
  在旧的**两条**用例上确实存活（`Tests run: 2, Failures: 0`）。本目录证明的是**加了四条新用例之后**同一个变异会被杀。
- 上一批把 S2 的后果写成「记成 SUCCESS、**也不带失败原因**」不准确：变异只删状态赋值，`failReason.set(message)` 仍在，
  实际形状是 **SUCCESS + 网关失败原因** 一起写进发送记录（`SendMsgContext.executeStrategy` → `saveSysMsgInfo`），是一条自相矛盾的记录，不是缺字段。
- 「③网络异常腿 / ④构建期异常腿」的命名偏窄：③ 也接住响应处理里抛出的异常（本目录用例 3 就是打这一条），
  ④ 是整个 `try` 的同步兜底（含 `.get()` 被中断），不只客户端构建。
- DNS 解析失败仍属**真实网络异常**，旧用例注释错的地方只是"必然拒绝连接"这一句。

## 恢复与共享工作树核对

- 5 轮每轮 `cp` 回 `/tmp/study-strategy-mut/SendSms.pristine.java` 并 `cmp`，全部 `restored-ok`；
  收尾 `cmp` 共享工作树同一文件 → `clean`，`git -C study status` 只有测试类那笔新增（**生产码零改动**）。
- `S*.patch` 与 `../../STUDY-STRATEGY/` 同形态（`diff -u` 无 `a/ b/` 前缀、路径为 basename，只作记录不作 `git apply`）。
- 日志脱敏：本批不含 Spring 内嵌服务器口令行与假 JWT（该类不启容器），手机号只有测试假号 `13800000000`；
  `Using generated security password: [0-9a-f]` 与 `Bearer ey` 两条归零自检 0 命中。

## 验收结论

- 目标用例基线通过 → 五处改错分别打红 → 恢复后通过：**成立**（5/5 被杀）。
- 自动化验收：短信 `Code=OK` / `Code!=OK` / 响应处理内抛错 / 大小写容忍四条腿**现在都有判据**，
  「失败绝不写 Redis」这条安全性质不再只有异常腿的证据。
- 不证明的：真实阿里云网关的回包形状与真实 HTTPS 链路（mock 的是 SDK 客户端本体）；这部分仍属冒烟范围。
- 页面/真机：不涉及。
- 遗留：`SendEmailMsgStrategyServiceImpl` / `SendWxMpMsgStrategyServiceImpl` 两个桩体仍无判据（jacoco 各 2 行 0%），
  路由表那一侧由 `../../STUDY-STRATEGY/` 的 S1a/S1b 钉住；AI 上游 401（BF-040）与本批无关，仍待用户给可用 key。
