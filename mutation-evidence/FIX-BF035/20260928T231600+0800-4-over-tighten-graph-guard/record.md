# FIX-BF035 / 变异 4：把图谱「空列表」也判成不存在（**被杀 · 过度收口方向**）

- 交付项：study BF-035。本目录不测「少改」，测的是**多改**：把新加的判空从「首元素为 null」扩成
  「列表为空也算不存在」。两种错法方向相反，缺一个都可能写出「看着更严谨、其实改坏了既有语义」的代码
- 证据用途：实际交付的反向对照（守 `getStudentStudyGraphInfo` 的空列表语义）
- 执行者、时间及时区：Qoder agent，2026-09-28 23:16–23:19 +0800
- 身份与环境：见 `../README.md`（`study` HEAD `1d60b68`，修复未提交；JDK 21.0.12-tem / Maven 3.9.16 `-o`）

## 被变异文件

- 路径：`study-biz/src/main/java/com/zongdiao/study/biz/study/student/service/StudentInfoServiceImpl.java`
- 修复版（= 恢复后）字节 SHA-256：`9cb0a36d678d369a337a166c3b15e30224c13c75b8f148b91c5e984979b7a481`

## 变异内容

见 `mutation.patch`：把

```java
if (CollUtil.isEmpty(knowledgeInfos)) {
    return CollUtil.newArrayList();      // 交付版：查不到子节点就是空列表
}
```

改成

```java
if (CollUtil.isEmpty(knowledgeInfos)) {
    throw new ApiException("知识点不存在");   // 变异：并成同一件事
}
```

`knowledgePointFlag=false` 时走的是 `list(parent_id = knowledgeId)`，**id 存在但下面没挂知识点**与
**id 根本不存在**返回的是同一个空列表，接口层面区分不出来。把它判成「不存在」会让课程详情/图谱里
「这一节暂时没题」的正常空态变成业务错误，所以这条语义必须单独钉住。

## 三次运行（命令都在 `study/` 目录下执行）

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `mvn -o -pl study-biz -am -Dtest=StudentInfoStudyQueryTest -Dsurefire.failIfNoSpecifiedTests=false test` | 0 / `Tests run: 7, Failures: 0` | 全量基线见 `../logs/baseline-full.log` |
| 变异后 | 同上 | **1** / `Tests run: 7, Failures: 0, Errors: 1` | `logs/mutant.log` |
| 恢复后 | `cp` 快照 + `cmp` 无输出 + 散列一致 | 0 / `Tests run: 7, Failures: 0` | 全量 162/162 见 `../logs/restored-full.log` |

预期失败的用例：`studyGraphStillReturnsEmptyListWhenNoKnowledgePoint`。
实际失败读数（`logs/mutant.log`，逐字）：

```text
[ERROR]   StudentInfoStudyQueryTest.studyGraphStillReturnsEmptyListWhenNoKnowledgePoint:132 » Api 知识点不存在
com.zongdiao.study.common.core.exception.ApiException: 知识点不存在
	at com.zongdiao.study.biz.study.student.service.StudentInfoServiceImpl.getStudentStudyGraphInfo(StudentInfoServiceImpl.java:356)
```

形态说明：这条记成 **Errors 而不是 Failures**（异常从 `assertTrue(...isEmpty())` 之前抛出，
不是断言本身失败）。判定仍成立 —— 目标用例没有通过，且只有它没通过（其余 6 条绿）。

## 与 HTTP 实测的呼应

修复后的真实接口读数里 `GET /student/study_graph/999999/false` 回的是 **`200 + code=0` + 空数组**，
即交付版**没有**把 flag=false 这条收进判空 —— 这是有意保留的残留，已写进
`产品业务逻辑与规则.md` 3.2 与 `bugfix.md` BF-035 的「残留」行。本变异正是为了让后来者不把那次保留
误读成"漏改"时才做的。

## 偏差与结论范围

同 `../README.md`。单测层证据，不替代 HTTP 实测与页面回归。
