# FIX-BF026 / 变异 5：模拟题入口丢掉发布闸门（**被杀**）

- 交付项：study BF-026 —— 五个 C 端取题入口按 `publish_status` 过滤；本目录只覆盖 **模拟题** 这一条入口
- 证据用途：实际交付的反向对照
- 执行者、时间及时区：Qoder agent，2026-09-28 12:01–12:03 +0800
- 身份与环境（同批次五项共用，全文见 `../README.md`）：`study` HEAD `6c6363f`；
  macOS 26.7 arm64、OpenJDK 21.0.12-tem、Maven 3.9.16（`-o` 离线）；
  用例文件 `QuestionPublishFilterTest.java` SHA-256 `9b324e57ab59001cc140645c5dce221d2ee7610e3dfe35305bb2847807a05296`

## 被变异文件

- 路径：`study-biz/src/main/java/com/zongdiao/study/biz/study/question/service/SimulationQuestionServiceImpl.java`
- 恢复后（=HEAD 版本）字节 SHA-256：`a6e5455589216d9d62f841d66d4d9ebd2abbcda62dddb8a96022adb2a28aecec`

## 变异内容

见 `mutation.patch`：把这一条入口里的 `QuestionUtil.publishedFilter()` 换成
`"question_id != \"\""`（管理端列表用过的无害兜底式），**等价于这条入口的闸门没装**。
其余四条入口、业务谓词与 `and` 连接一律不动，所以本变异只应、也只红在自己那一条用例上。
施加前后各做一次确认：施加前该文件与 HEAD 无差异；施加后 `grep 'question_id != '` 命中（防"没改上却宣布杀掉"）。

## 三次运行（命令都在 `study/` 目录下执行）

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `mvn -o -B -q -pl study-biz -am test -Dtest=QuestionPublishFilterTest -Dsurefire.failIfNoSpecifiedTests=false` | 0 / 6 条全过 | `../../logs/baseline-surefire.txt` |
| 变异后 | 同上 | **1** / `Tests run: 6, Failures: 1` | `logs/mutant-surefire.txt`、`logs/mutant.log` |
| 恢复后 | 同上 | 0 / `Tests run: 6, Failures: 0` | `logs/restored-surefire.txt`、`logs/restored.log` |

预期失败的用例：`模拟题取题只下发已发布题`。实际失败读数（`logs/mutant-surefire.txt` 里的 `AssertionFailedError` 那一行，逐字）：

```text
org.opentest4j.AssertionFailedError: 模拟题 的过滤式没带发布闸门，未发布题照样会下发：question_classify == "simulation" and simulation_difficulty == "L5" and question_id != "" and course_code == "math" ==> expected: <true> but was: <false>
```

读数字符串就是被捕获的**实际过滤式** —— 断言吃的是生产代码传给 Milvus 的那个入参，不是复制的期望串。

## 恢复

`git show HEAD:study-biz/src/main/java/com/zongdiao/study/biz/study/question/service/SimulationQuestionServiceImpl.java > study-biz/src/main/java/com/zongdiao/study/biz/study/question/service/SimulationQuestionServiceImpl.java`，随后 `git diff --exit-code -- study-biz/src/main/java/com/zongdiao/study/biz/study/question/service/SimulationQuestionServiceImpl.java` 退出码 0（字节与 HEAD 一致），
再复跑同一条命令得 6/6 绿。**共享工作树未施加任何破坏性 git 操作**（无 reset/checkout/clean/stash）。

## 结论范围

- 本目录只证明「模拟题这条入口的闸门由那一条用例钉住、去掉必红」。
- 真实 Milvus 上闸门确实挡住未发布题，由 `../README.md` 的「运行时前后对照」承担（重启前 13/24 题为未发布，重启后 0/18）。
- 未连 Milvus、未跑真机。
