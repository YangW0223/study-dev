# FIX-BF038 反向对照批次

- 缺陷：`../../bugfix.md` 的 **BF-038** —— `ModuleQuestionServiceImpl.getModuleQuestions` 在
  `emitterMap.put`（:117）与心跳挂载（:120）之后、`onCompletion/onTimeout` 注册（:157-158）之前
  抛异常，会留下一个永不交回 Spring 的 emitter 与一条继续在单线程调度器上 tick 的心跳。
  发现路径是 BF-032 的收尾：那 59 个 id 走的就是这段窗口，修完之后窗口本身还在。
- 交付：把 :124–:158 整段包进 `try`，`catch (RuntimeException | Error e)` 里
  `clearSessionInfoIfCurrent(studentId, emitter)` 后**原样重抛**（不改 HTTP 收场，500 仍是 500）。
  新增用例 `study-biz/src/test/java/com/zongdiao/study/biz/study/question/service/ModuleQuestionEarlyFailureTest.java`（4 条）
- 复现与判据（同一命令，工作目录 `study/`）：

| 阶段 | 命令 | 读数 | 日志 |
| --- | --- | --- | --- |
| 修复前（3 条用例） | `mvn -o -B -pl study-biz -am test -Dtest=ModuleQuestionEarlyFailureTest -Dsurefire.failIfNoSpecifiedTests=false` | **1** / `Tests run: 3, Failures: 2` | `logs/01-before-fix-red.log` |
| 修复后 | 同上 | 0 / `Tests run: 4, Failures: 0` | `logs/02-after-fix-green.log` |
| 变异 1（无条件清理） | 同上 | **1** / `Tests run: 4, Failures: 1` | `logs/03-mutant.log` |
| 恢复后（全量） | `mvn -o -B -pl study-biz -am test` | 0 / **`Tests run: 171, Failures: 0`** BUILD SUCCESS | `logs/04-restored-full-suite.log` |

修复前那两条红的读数（逐字）：

```text
expected: <null> but was: <SseEmitter@7b6860f9>   # 取知识点抛异常（BF-032 那批 id 就是这条路径）
expected: <null> but was: <SseEmitter@35267fd4>   # Milvus 抛异常（同一段窗口的第二种触发方式）
```

变异 1 只红第 4 条用例（`expected: <SseEmitter@1deceb67> but was: <null>`），其余 3 条照常绿 ——
说明"按归属清理"这件事只有它管，别的用例不会顺带把它打死，也不会替它背书。

## 共用身份与环境

- 仓库：`study`，HEAD `7b15924`（2026-09-29）。**修复本身未提交**，工作树 dirty：
  `M ModuleQuestionServiceImpl.java`、`M web/WebParamAndEnvelopeTest.java`（同日 BF-032 收尾的 +2 条切片用例）、
  `?? ModuleQuestionEarlyFailureTest.java`
- 系统：macOS 26.7 arm64；OpenJDK 21.0.12-tem；Apache Maven 3.9.16，全程 `-o` 离线
- 被变异文件（修复版 = 恢复版）SHA-256：
  `546c93e692df058bdc9eb9894b29e77dbd6fdfc48b50c61a1574e5526a0abecb`（见 `sha256.txt`）
- 心跳间隔 20 秒、`newSingleThreadScheduledExecutor` —— 本批次**不依赖计时**，
  判据只看"异常之后会话表干不干净"，所以没有 sleep、也没有假时钟。

## 施加与恢复

- 施加：`git apply 20260929T155705+0800-1-unconditional-clear/mutation.patch`（施加前 `cmp` 工作树 == 修复版快照）；
  施加后按行号读原文确认落到了文件上（不用 `grep -c clearSessionInfo` 这类计数确认 ——
  同文件里 `clearSessionInfo` 与 `clearSessionInfoIfCurrent` 是**前缀包含**关系，命中数看不出改了哪一处）
- 恢复：`cp /tmp/bf038.fixed.java <文件>` + `cmp` 无输出 + `shasum` 回读同一哈希，再跑全量 171/171
- **不用 `git checkout --` 恢复**：修复未提交，checkout 会把修复一起抹掉；恢复判据是与修复版快照的 `cmp`

## 偏差（如实记）

1. 变异施加在**共享工作树原地**，与 `../FIX-BF032/README.md`、`../FIX-BF026/README.md` 记过的偏差同形。
   施加—恢复窗口内不穿插其他写入，每轮 `cmp` 验字节。
2. **本条没有 HTTP 层、页面层或真机证据**：触发点是"服务端内部抛运行时异常"，模拟器与真机都没有自然入口
   （要验得停 Milvus 或注入故障，代价大于收益）。所以本条只到"单测 + 变异"这一层，
   台账里写的是**待回归**而不是回归通过。
3. 当前 dev 后端（java PID 44497）跑的是**修复前**的字节码。跨模块签名未动，重启 `study-biz` 即生效，
   不需要 `mvn install`；接口契约零变化，`pnpm gen:api` 与 back 都不涉及。
