# FIX-BF032 反向对照批次

- 缺陷：`study-dev/bugfix.md` 的 **BF-032** —— `KnowledgeInfoServiceImpl.getKnowledgePointIds` 第二层查询
  在 `nodeIds` 为空时拼出 `parent_id IN ()`，MySQL 语法错 → `GET /student/study_details/{id}` 500。
  dev 库受影响 id 共 **59 个**（41 个节 + 18 个"章直挂知识点"的两层章），2026-09-28 实测口径见 bugfix 条目
- 交付：`KnowledgeInfoServiceImpl.java:412-416` 用 `if (CollUtil.isNotEmpty(nodeIds)) { ... }` 整段跳过第二层查询；
  新增用例 `study-biz/src/test/java/com/zongdiao/study/biz/study/knowledge/service/KnowledgePointIdsShapeTest.java`（7 条）
- 两个变异各自一问（同一份用例、同一命令）：

| 目录 | 变异 | 结果 |
| --- | --- | --- |
| `20260928T131838+0800-1-drop-empty-guard/` | 去掉守卫，回到缺陷原码 | **被杀**（`Failures: 2`，读数含真实渲染出的 `(parent_id IN ())`） |
| `20260928T131838+0800-2-in-condition-only/` | 改成 `.in(CollUtil.isNotEmpty(nodeIds), ...)` | **被杀**（`Failures: 2`，读数为空 WHERE = 全表捞） |

两个变异都只红那两条跨节/两层章的形状用例，其余 5 条照常绿 —— 不存在一条变异顺带把别的分支也打死。

## 共用身份与环境

- 仓库：`study`，HEAD `3722651`（2026-09-28）。**修复本身未提交**，工作树 dirty：
  `M study-biz/.../KnowledgeInfoServiceImpl.java`、`?? study-biz/.../KnowledgePointIdsShapeTest.java`
- 系统：macOS 26.7 arm64；OpenJDK 21.0.12-tem；Apache Maven 3.9.16，全程 `-o` 离线
- 被变异文件（修复版=恢复版）SHA-256：`2561cc48b20e4742ba21d1f4b7e70be43ec3ebd346cca5076122524a0fbd231b`
- 用例文件 SHA-256：`6b59aa08a4166d4dfe0888ac1da39636dbb8527776d6cdc76c64b63b1b5e7627`
- 命令（工作目录 `study/`）：
  `mvn -o -B -pl study-biz -am test -Dtest=KnowledgePointIdsShapeTest -Dsurefire.failIfNoSpecifiedTests=false`
- 基线：`logs/baseline.log`（`Tests run: 7, Failures: 0`，退出码 0）
- 全量回归（同批次另跑一次）：`mvn -o -pl study-biz -am test` → **153/153 通过**（原 146 + 新 7），BUILD SUCCESS

## 施加与恢复

- 施加：`git apply mutation.patch`（施加前先 `cmp` 工作树 == 修复版快照）；施加后按行号读原文确认改动真落下
- 恢复：`cp` 回修复版快照 `/tmp/kisis.baseline.java` + `cmp` 无输出 → 复跑同一命令 7/7 绿
- **不用 `git checkout --` 恢复**：修复未提交，checkout 会把修复一起抹掉；因此恢复判据是与修复版快照的 `cmp`，
  不是 `git diff --exit-code`（后者此时必然非 0）

## 偏差（如实记）

1. 变异施加在**共享工作树原地**，未走隔离副本 —— 与 `../FIX-BF026/README.md`、`../FIX-BF029-030/README.md`
   已记过的偏差同形。施加—恢复窗口内不穿插其他写入，且每轮 `cmp` 验字节。本会话期间该仓库另有并发提交
   （HEAD 由 `6a76fa9` 变为 `3722651`），均不碰这两个文件。
2. 变异 1 记录里写明：不要用 `grep -c 'CollUtil.isNotEmpty(nodeIds)'` 做施加确认 —— 同文件
   `getKnowledgeGraphInfo:132` 有同名变量的相同表达式，命中数恒 ≥1。本轮第一次就这么误读过。

## 结论范围

- **单测层已证**：坏 SQL 会被拦、错误的修法也会被拦；`(parent_id IN ())` 是 MyBatis-Plus 真实渲染结果，
  与线上 error.log 逐字一致。
- **未做**：HTTP 层验证（dev 后端 pid 11337 仍是修复前字节码，重启需要用户确认；且打真接口要学员 token）；
  模块取题 SSE 那个第二调用点（`ModuleQuestionServiceImpl:125`）是否真的炸过 —— 仍是**推断**；
  微信开发者工具/真机页面回归。
- 因此 BF-032 在 bugfix.md 里的状态是「已修复（单测 + 两变异被杀）」，**不勾关闭**。
