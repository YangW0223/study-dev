# FIX-BF035 / 变异 3：删掉图谱的「首元素为 null」判空（**被杀**）

- 交付项：study BF-035 —— `GET /student/study_graph/{knowledgeId}/true` 传不存在的 id 时在
  `knowledgeInfos.get(0).getCourseCode()` 上 NPE → `HTTP 500「系统繁忙」`。
  本目录覆盖**图谱这一处**，它与另两处的形状不同：拿到的不是 null 实体，而是**只含一个 null 的列表**
- 证据用途：实际交付的反向对照
- 执行者、时间及时区：Qoder agent，2026-09-28 23:16–23:19 +0800
- 身份与环境：见 `../README.md`（`study` HEAD `1d60b68`，修复未提交；JDK 21.0.12-tem / Maven 3.9.16 `-o`）

## 被变异文件

- 路径：`study-biz/src/main/java/com/zongdiao/study/biz/study/student/service/StudentInfoServiceImpl.java`
- 修复版（= 恢复后）字节 SHA-256：`9cb0a36d678d369a337a166c3b15e30224c13c75b8f148b91c5e984979b7a481`

## 变异内容

见 `mutation.patch`：删掉 `getStudentStudyGraphInfo` 中 `CollUtil.isEmpty` 之后新加的那段
（含两行解释「`getKnowledgePoints(id, true)` 走 `CollUtil.newArrayList(getById(id))`，
id 未命中会得到只含一个 null 的列表」的注释 + `if (ObjectUtil.isNull(knowledgeInfos.get(0))) { throw … }`）。

为什么必须判**首元素**而不是判列表：`KnowledgeInfoServiceImpl.getKnowledgePoints:361-365` 在
`knowledgePointFlag=true` 时直接 `CollUtil.newArrayList(getById(knowledgeId))`，ArrayList 允许 null 元素，
于是 `CollUtil.isEmpty` 为假、`get(0)` 为 null。这一处是本条里最容易「以为已经防住了」的形态。

## 三次运行（命令都在 `study/` 目录下执行）

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `mvn -o -pl study-biz -am -Dtest=StudentInfoStudyQueryTest -Dsurefire.failIfNoSpecifiedTests=false test` | 0 / `Tests run: 7, Failures: 0` | 全量基线见 `../logs/baseline-full.log` |
| 变异后 | 同上 | **1** / `Tests run: 7, Failures: 1, Errors: 0` | `logs/mutant.log` |
| 恢复后 | `cp` 快照 + `cmp` 无输出 + 散列一致 | 0 / `Tests run: 7, Failures: 0` | 全量 162/162 见 `../logs/restored-full.log` |

预期失败的用例：`studyGraphThrowsBusinessErrorWhenFirstElementIsNull`。
实际失败读数（`logs/mutant.log`，逐字）：

```text
[ERROR]   StudentInfoStudyQueryTest.studyGraphThrowsBusinessErrorWhenFirstElementIsNull:122 Unexpected exception type thrown, expected: <com.zongdiao.study.common.core.exception.ApiException> but was: <java.lang.NullPointerException>
Caused by: java.lang.NullPointerException: Cannot invoke "com.zongdiao.study.api.study.knowledge.entity.KnowledgeInfo.getCourseCode()" because the return value of "java.util.List.get(int)" is null
```

读数 `because the return value of "java.util.List.get(int)" is null` 与修复前 error.log 那条逐字一致，
证明测试桩造出的形状就是线上形状。相邻那条「空列表仍返回空列表」在本变异下照常绿 ——
两条各守一个方向，见 `../4-over-tighten-graph-guard/record.md`。

## 偏差与结论范围

同 `../README.md`。单测层证据，不替代 HTTP 实测与页面回归。
