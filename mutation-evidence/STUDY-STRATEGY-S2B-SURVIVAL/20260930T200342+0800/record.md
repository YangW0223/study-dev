# S2b / 「把 Redis 写入挪成无条件」在既有两条用例上的存活（**实测，非推断**）

- 交付项：给 `../../STUDY-STRATEGY/20260930T165959+0800/record.md` 里那句**当时只是推断**的话补实测。
  原话是「把成功腿的写入条件改成无条件也不会红」—— 本目录把它跑出来了。
- 证据用途：只读复核既有测试的覆盖面，**不属实际交付**（交付是补上的那 4 条用例，见 `../../STUDY-STRATEGY-S2-FIXED/20260930T200820+0800/`）。
- 执行者、时间及时区：Qoder agent。**20:03:42 首跑**（只有变异轮日志 + 一份人工摘要 patch，材料不足）；
  **20:36 重做**（本目录现为重做版：真实 `diff -u` + 基线/变异/恢复三段日志 + `inputs.txt`）。
  触发原因是用户 20:29 的独立复核指出首版材料不齐 —— 那份人工摘要 `.patch` 已从目录删除，不留在仓里冒充 diff。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD | `study` HEAD `4012ccc`；本轮**刻意使用 HEAD 那份只有两条用例的测试文件**，不用工作树里新加的四条 |
| 测试文件（两条用例版）SHA-256 | `6e8d3d8752570a365cc4526bbc75ffc63be33d215bff8f1d408ecb508b55ffa9` |
| 被测源码 未变异 / 变异后 | `d810522a…264e71` / `475a40ba…01fac` |
| 工具链 | openjdk 21.0.12（temurin）、Apache Maven 3.9.16，全程 `-o` 离线 |
| 隔离副本 | `/tmp/study-strategy-mut/study`；共享工作树未施加变异（收尾 `cmp` 同一文件一致，`git status` 只有新用例那笔） |
| 命令 | `mvn -o -B -pl study-biz -am test -Dtest=SendSmsMsgStrategyServiceImplTest -Dsurefire.failIfNoSpecifiedTests=false` |

逐字材料见 `inputs.txt`。

## 变异内容

`S2b-redis-set-hoisted-out-of-if.diff`（真实 `diff -u`，`@@ -90,10 +90,10 @@`）：
把 `redisService.set(短信验证码 key, code, CODE_VALID, TimeUnit.MINUTES)` 连同 `key` 的取值与成功日志一起
从 `if (Code=="OK")` **块内挪到块外**，`if` 留空 —— 即"不管网关回什么，验证码都写进 Redis"。
这是「失败绝不把验证码写进 Redis」那条安全性质的反向对照。

## 三段运行

| 阶段 | 退出码 | 数量 | 日志 |
| --- | --- | --- | --- |
| 基线（旧两条用例 + 未变异源码） | 0 | `Tests run: 2, Failures: 0, Errors: 0` | `logs/baseline.log` |
| 变异后（同一测试文件） | **0** | `Tests run: 2, Failures: 0, Errors: 0` | `logs/mutant-S2b-existing-two-tests.log` |
| 恢复（`cp` 原字节 + `cmp` 无输出后同命令） | 0 | `Tests run: 2, Failures: 0, Errors: 0` | `logs/restored-two-tests.log` |

## 结论与边界

- **存活成立**：该变异在旧两条用例下三轮全绿，说明「失败绝不写 Redis」当时确实只有异常腿的证据 ——
  两条用例分别打 `exceptionally()`（响应处理根本没执行）与 `catch`（更早），都进不到被改的这段，
  所以 `verify(redisService, never()).set(...)` 在写入变无条件后依然成立。
- 不证明当前生产实现有故障：写入现在确实还在 `if` 里。这条只证明**判据缺失**。
- 同一变异在补上 4 条用例后**被杀**（红在用例 2 的 `Never wanted here`），见 `../../STUDY-STRATEGY-S2-FIXED/20260930T200820+0800/`。
- 脱敏：本目录不含 Spring 口令行与假 JWT（该类不启容器），手机号只有测试假号 `13800000000`。
