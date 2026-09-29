# FIX-BF035 / 变异 2：删掉 `getStudentStudyKnowledgePointInfo` 的判空（**被杀**）

- 交付项：study BF-035 —— `GET /student/study_knowledge_point/{knowledgePointId}` 传不存在的 id 时在
  `knowledgeInfo.getKnowledgeName()` 上 NPE → `HTTP 500「系统繁忙」`。本目录只覆盖**知识点信息这一处判空**
- 证据用途：实际交付的反向对照
- 执行者、时间及时区：Qoder agent，2026-09-28 23:16–23:19 +0800
- 身份与环境：见 `../README.md`（`study` HEAD `1d60b68`，修复未提交；JDK 21.0.12-tem / Maven 3.9.16 `-o`）

## 被变异文件

- 路径：`study-biz/src/main/java/com/zongdiao/study/biz/study/student/service/StudentInfoServiceImpl.java`
- 修复版（= 恢复后）字节 SHA-256：`9cb0a36d678d369a337a166c3b15e30224c13c75b8f148b91c5e984979b7a481`

## 变异内容

见 `mutation.patch`：删掉该方法开头新加的 `if (ObjectUtil.isNull(knowledgeInfo)) { throw … }`，
另两处判空不动。锚点串用 `getById(knowledgePointId)` + 后续 `vo.setKnowledgePointId` 夹住，
保证不会误咬 `getStudentStudyDetails` 里那条同形判空（两条判空在文件里只差变量名）。

## 三次运行（命令都在 `study/` 目录下执行）

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `mvn -o -pl study-biz -am -Dtest=StudentInfoStudyQueryTest -Dsurefire.failIfNoSpecifiedTests=false test` | 0 / `Tests run: 7, Failures: 0` | 全量基线见 `../logs/baseline-full.log` |
| 变异后 | 同上 | **1** / `Tests run: 7, Failures: 1, Errors: 0` | `logs/mutant.log` |
| 恢复后 | `cp` 快照 + `cmp` 无输出 + 散列一致 | 0 / `Tests run: 7, Failures: 0` | 全量 162/162 见 `../logs/restored-full.log` |

预期失败的用例：`studyKnowledgePointThrowsBusinessErrorWhenKnowledgeMissing`。
实际失败读数（`logs/mutant.log`，逐字）：

```text
[ERROR]   StudentInfoStudyQueryTest.studyKnowledgePointThrowsBusinessErrorWhenKnowledgeMissing:111 Unexpected exception type thrown, expected: <com.zongdiao.study.common.core.exception.ApiException> but was: <java.lang.NullPointerException>
Caused by: java.lang.NullPointerException: Cannot invoke "com.zongdiao.study.api.study.knowledge.entity.KnowledgeInfo.getKnowledgeName()" because "knowledgeInfo" is null
```

与修复前 error.log 里那条 `getKnowledgeName()` NPE 同形。这条接口是知识点页**唯一会读名称**的请求，
所以它同时也是 BF-033 方案乙落地后仍留在接口侧的那个口子（类型校验未做，登记在 BF-033 未采纳候选）。

## 偏差与结论范围

同 `../README.md`。单测层证据，不替代 HTTP 实测与页面回归。
