# FIX-BF035 / 变异 1：删掉 `getStudentStudyDetails` 的判空（**被杀**）

- 交付项：study BF-035 —— `GET /student/study_details/{knowledgeId}` 传不存在的 id 时在
  `knowledgeInfo.getParentId()` 上 NPE，被全局兜底收成 `HTTP 500「系统繁忙，请稍后重试」`。
  本目录只覆盖 **学习明细这一处判空** 的反向对照，另两处见 `../2-…/`、`../3-…/`，过度收口那条见 `../4-…/`
- 证据用途：实际交付的反向对照
- 执行者、时间及时区：Qoder agent，2026-09-28 23:16–23:19 +0800
- 身份与环境（四个变异共用，全文见 `../README.md`）：`study` HEAD `1d60b68`（修复与用例**均未提交**，工作树 dirty）；
  macOS 26.7 arm64、OpenJDK 21.0.12-tem、Apache Maven 3.9.16（`-o` 离线）；
  用例文件 `StudentInfoStudyQueryTest.java` SHA-256
  `f7527362d2dc39328f4d20a1d84bba1f5e82b3089c1060bf348e3640efc8cf7c`

## 被变异文件

- 路径：`study-biz/src/main/java/com/zongdiao/study/biz/study/student/service/StudentInfoServiceImpl.java`
- 修复版（= 恢复后）字节 SHA-256：`9cb0a36d678d369a337a166c3b15e30224c13c75b8f148b91c5e984979b7a481`

## 变异内容

见 `mutation.patch`：把 `getStudentStudyDetails` 里新加的
`if (ObjectUtil.isNull(knowledgeInfo)) { throw new ApiException("知识点不存在"); }` 整段删掉，
其余两处的判空、图谱那条、正向对照全部保留 —— **等价于这一处修复没做过**。

施加方式：python 按唯一锚点串替换（锚点在文件里 `count == 1` 才写入），施加后直接跑定向命令。

## 三次运行（命令都在 `study/` 目录下执行）

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `mvn -o -pl study-biz -am -Dtest=StudentInfoStudyQueryTest -Dsurefire.failIfNoSpecifiedTests=false test` | 0 / `Tests run: 7, Failures: 0` | 全量基线（含这 7 条）见 `../logs/baseline-full.log` |
| 变异后 | 同上 | **1** / `Tests run: 7, Failures: 1, Errors: 0` | `logs/mutant.log` |
| 恢复后 | `cp` 快照 + `cmp` 无输出 + 散列仍是 `9cb0a36d…` | 0 / `Tests run: 7, Failures: 0` | 恢复后的全量 162/162 见 `../logs/restored-full.log` |

预期失败的用例：`studyDetailsThrowsBusinessErrorWhenKnowledgeMissing`。
实际失败读数（`logs/mutant.log`，逐字）：

```text
[ERROR]   StudentInfoStudyQueryTest.studyDetailsThrowsBusinessErrorWhenKnowledgeMissing:102 Unexpected exception type thrown, expected: <com.zongdiao.study.common.core.exception.ApiException> but was: <java.lang.NullPointerException>
Caused by: java.lang.NullPointerException: Cannot invoke "com.zongdiao.study.api.study.knowledge.entity.KnowledgeInfo.getParentId()" because "knowledgeInfo" is null
```

读数里的 `getParentId() … "knowledgeInfo" is null` 与修复前 `error.log` 23:13:05 那条 NPE 文案逐字相同，
即变异真的把这一处退回了原缺陷形状，不是断言写歪。其余 6 条（含另两处判空与三条正向对照）照常绿。

## 偏差与结论范围

同 `../README.md`：变异施加在共享工作树原地、恢复用 `cmp` 而非 `git checkout`；
本变异是单测层证据，不替代 HTTP 实测与页面回归。
