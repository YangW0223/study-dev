# FIX-BF032 / 变异 2：守卫写成「只给 `in()` 加条件参数」（**被杀**）

- 交付项：同 `../20260928T131838+0800-1-drop-empty-guard/record.md`
- 证据用途：实际交付的反向对照 —— **这一条不是为了杀变异，是为了杀掉我自己上一轮给出的那个错误改法**
- 执行者、时间及时区：Qoder agent，2026-09-28 13:18–13:21 +0800
- 身份与环境：见 `../README.md`

## 被变异文件与恢复判据

同变异 1：`study-biz/src/main/java/com/zongdiao/study/biz/study/knowledge/service/KnowledgeInfoServiceImpl.java`，
修复版字节 SHA-256 `2561cc48b20e4742ba21d1f4b7e70be43ec3ebd346cca5076122524a0fbd231b`。

## 变异内容

见 `mutation.patch`：把整段 `if (CollUtil.isNotEmpty(nodeIds)) { ... }` 换成

```java
List<KnowledgeInfo> knowledgePoints = list(Wrappers.<KnowledgeInfo>lambdaQuery()
    .in(CollUtil.isNotEmpty(nodeIds), KnowledgeInfo::getParentId, nodeIds));
```

这正是本次修复**最初被推荐的形式**（`in` 的 condition 重载 + 同文件 `getKnowledgePointNames:425-430` 的
`CollUtil.isNotEmpty` 约定）。它看起来对，实际是另一种错法：MyBatis-Plus 在 `condition=false` 时
**把整个子句丢掉**，于是那条查询变成 `SELECT ... FROM knowledge_info`（无 WHERE）—— 不报错了，
但一次捞回全表，再把全表 id 当成"这个节下面的知识点"聚合，统计数与掌握度全错。

施加方式与确认同变异 1（`git apply` 后 `sed -n '412,414p'` 读到 `.in(CollUtil.isNotEmpty(nodeIds), ...)` 那一行）。

## 三次运行

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | 同变异 1 | 0 / 7 条全过 | `../logs/baseline.log` |
| 变异后 | 同上 | **1** / `Tests run: 7, Failures: 2` | `logs/mutant.log`、`logs/mutant-surefire.txt` |
| 恢复后 | 同上 | 0 / `Tests run: 7, Failures: 0` | `logs/restored.log`、`logs/restored-surefire.txt` |

预期失败的用例：`节下全是知识点时不再发第二层查询`、`两层章直挂知识点时同样只发一次查询`。
实际失败读数（逐字）：

```text
[ERROR]   KnowledgePointIdsShapeTest.两层章直挂知识点时同样只发一次查询:156->lambda$setUp$2:126 查询没带 parent_id 条件，等于全表捞：
[ERROR]   KnowledgePointIdsShapeTest.节下全是知识点时不再发第二层查询:148->lambda$setUp$2:126 查询没带 parent_id 条件，等于全表捞：
```

冒号后面为空是**读数本身**：`getSqlSegment()` 返回空串，即这条 wrapper 一个 WHERE 片段都没有 ——
断言吃的是生产代码真正构造出来的式子，不是复制的期望串。

另外，用例 `空集合守卫必须整段跳过而不是只加条件参数` 不经过 service，直接问 MyBatis-Plus 要三段渲染结果，
把这条改法为什么不行钉成断言（在本变异下它仍绿，因为它测的是库行为、不是本文件；两变异下的读数见
`../20260928T131838+0800-1-drop-empty-guard/record.md` 与本条 `logs/`）：

- `in("parent_id", List.of())` → `(parent_id IN ())` —— BF-032 线上那条坏 SQL，库层面复现，不必依赖 error.log
- `in(false, "parent_id", List.of())` → 空串 —— 子句整个消失，即本变异的错法
- `in(true, "parent_id", List.of(47L))` → 正常带 `parent_id IN` —— 排除"库根本不渲染"的误读

## 恢复

同变异 1：`cp` 回修复版快照 + `cmp` 无输出，复跑 7/7 绿。

## 结论范围

单测层。这条的价值边界要说清：它证明的是「**我最初推荐的那行改法不能要**」，
不是「代码没问题」。HTTP 层仍未验（dev 后端还是修复前的字节码，且验它需要学员 token）。
