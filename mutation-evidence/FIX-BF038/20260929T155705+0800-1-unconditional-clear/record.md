# FIX-BF038 / 变异 1：异常清理改成无条件 `clearSessionInfo`（**被杀**）

- 交付项：study BF-038 —— 模块取题在 emitter 注册之后抛异常时不清会话。
  本目录覆盖的是**改法里那条归属判断**的反向对照：为什么 catch 里用
  `clearSessionInfoIfCurrent(studentId, emitter)` 而不是 `clearSessionInfo(studentId)`
- 证据用途：实际交付的反向对照
- 执行者、时间及时区：Qoder agent，2026-09-29 15:52–15:57 +0800
- 身份与环境（全文见 `../README.md`）：`study` HEAD `7b15924`（修复未提交，工作树 dirty）；
  macOS 26.7 arm64、OpenJDK 21.0.12-tem、Maven 3.9.16（`-o`）；
  被变异文件修复版 SHA-256 `546c93e692df058bdc9eb9894b29e77dbd6fdfc48b50c61a1574e5526a0abecb`

## 被变异文件

- 路径：`study-biz/src/main/java/com/zongdiao/study/biz/study/question/service/ModuleQuestionServiceImpl.java`
- 位置：`getModuleQuestions` 的 `catch (RuntimeException | Error e)` 块（修复后位于 :163-168 附近）

## 变异内容

见 `mutation.patch`：把 catch 里的 `clearSessionInfoIfCurrent(studentId, emitter)` 换成
`clearSessionInfo(studentId)` —— **仍然会清理会话**，所以三条"孤儿必须被清掉"的用例照样绿；
被抹掉的是**只清自己那条**这一半语义。

施加方式：`git apply mutation.patch`（工作树先 `cmp` 确认等于修复版字节）。
确认落地**不用 `grep -c clearSessionInfo`**：`clearSessionInfo` 是 `clearSessionInfoIfCurrent` 的前缀，
命中数看不出改了哪一处，按行号读原文才算。

## 三次运行（命令都在 `study/` 目录下执行）

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线（修复后） | `mvn -o -B -pl study-biz -am test -Dtest=ModuleQuestionEarlyFailureTest -Dsurefire.failIfNoSpecifiedTests=false` | 0 / 4 条全过 | `logs/restored.log`（恢复后同读数）、`../logs/02-after-fix-green.log` |
| 变异后 | 同上 | **1** / `Tests run: 4, Failures: 1` | `logs/mutant.log` |
| 恢复后 | 同上 + 全量 | 0 / 4 条全过；全量 **171/171** | `logs/restored.log`、`../logs/04-restored-full-suite.log` |

预期失败的用例：`清理只能清「自己那条」：中途被新连接顶替时，不得把新会话抹掉`。
实际失败读数（逐字）：

```text
[ERROR]   ModuleQuestionEarlyFailureTest.cleanupMustNotWipeAReplacedSession:152 异常清理要按 emitter 认归属，
          无条件 clearSessionInfo 会连新会话一起删掉（那正是 BF-011 那一族的形状）
          ==> expected: <SseEmitter@1deceb67> but was: <null>
```

其余 3 条（取知识点抛异常要清、Milvus 抛异常要清、空池路径本来就干净）在本变异下**照常绿** ——
变异只咬"归属"这一半，不会顺带打死别的分支，也不会被别的分支冒名顶替。

## 为什么这条变异值得做

无条件清理看起来更"安全"（反正都清了），但模块流的状态是**按学员**存的
（`emitterMap`/`questionsMap`/`questionModuleMap` 都以 studentId 为键），并发顶替时清错对象
就是 BF-011 那一族的形状：新连接的 emitter 被旧请求抹掉，新页面永远等不到首组。
没有这条变异，"用 `IfCurrent` 还是不用"就只是措辞选择，红不出来。

## 恢复

`cp /tmp/bf038.fixed.java <被变异文件>` 后 `cmp` 无输出，`shasum -a 256` 回读同一哈希，
再跑同一命令 4/4 绿 + 全量 171/171。**未用 `git checkout --`**（修复未提交）。

## 偏差

- 变异施加在共享工作树原地（理由与 `../README.md` 第 1 条同形）。
- 本条**没有** HTTP/页面/真机证据：触发点是服务端内部抛运行时异常，没有自然入口，
  所以台账里 BF-038 记的是「待回归」而不是「回归通过」。
