# FIX-BF032 / 变异 1：去掉空集合守卫，回到 BF-032 原始代码（**被杀**）

- 交付项：study BF-032 —— `KnowledgeInfoServiceImpl.getKnowledgePointIds` 第二层查询在 `nodeIds` 为空时拼出
  `parent_id IN ()`，MySQL 报语法错，`GET /student/study_details/{id}` 返回 500（dev 库 41 个节 + 18 个两层章，共 59 个 id）。
  本目录只覆盖 **整段跳过查询** 这一种正确改法的反向对照
- 证据用途：实际交付的反向对照
- 执行者、时间及时区：Qoder agent，2026-09-28 13:18–13:21 +0800
- 身份与环境（两个变异共用，全文见 `../README.md`）：`study` HEAD `3722651`（修复本身**未提交**，工作树 dirty）；
  macOS 26.7 arm64、OpenJDK 21.0.12-tem、Apache Maven 3.9.16（`-o` 离线）；
  用例文件 `KnowledgePointIdsShapeTest.java` SHA-256
  `6b59aa08a4166d4dfe0888ac1da39636dbb8527776d6cdc76c64b63b1b5e7627`

## 被变异文件

- 路径：`study-biz/src/main/java/com/zongdiao/study/biz/study/knowledge/service/KnowledgeInfoServiceImpl.java`
- 修复版（= 恢复后）字节 SHA-256：`2561cc48b20e4742ba21d1f4b7e70be43ec3ebd346cca5076122524a0fbd231b`

## 变异内容

见 `mutation.patch`：把 `if (CollUtil.isNotEmpty(nodeIds)) { ... }` 整段拆掉，恢复成 BF-032 现场的三行
（无条件 `list(lambdaQuery().in(parentId, nodeIds))` + `addAll`）—— **等价于这次修复没做过**。
第一层查询、类型早退、节/知识点分拣一律不动。

施加方式：`git apply mutation.patch`（工作树先 `cmp` 确认等于修复版字节）；施加后 `sed -n '412,415p'`
读到的是 `// 获取知识点` + 无守卫的三行，确认改动真的落到了文件上。

> 不用 `grep -c 'CollUtil.isNotEmpty(nodeIds)'` 做施加确认：同文件 `getKnowledgeGraphInfo:132` 有一处
> 同名变量的 `CollUtil.isNotEmpty(nodeIds)`，命中数恒 ≥1，看不出守卫在不在。本轮第一次就是这么误读过，
> 改用行号读原文才对上。

## 三次运行（命令都在 `study/` 目录下执行）

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `mvn -o -B -pl study-biz -am test -Dtest=KnowledgePointIdsShapeTest -Dsurefire.failIfNoSpecifiedTests=false` | 0 / 7 条全过 | `../logs/baseline.log`、`../logs/baseline-surefire.txt` |
| 变异后 | 同上 | **1** / `Tests run: 7, Failures: 2` | `logs/mutant.log`、`logs/mutant-surefire.txt` |
| 恢复后 | 同上 | 0 / `Tests run: 7, Failures: 0` | `logs/restored.log`、`logs/restored-surefire.txt` |

预期失败的用例：`节下全是知识点时不再发第二层查询`、`两层章直挂知识点时同样只发一次查询`。
实际失败读数（`logs/mutant-surefire.txt`，逐字）：

```text
[ERROR]   KnowledgePointIdsShapeTest.两层章直挂知识点时同样只发一次查询:156->lambda$setUp$2:122 空集合被拼进了 IN ()，MySQL 会报 SQLSyntaxErrorException（BF-032 原症状）：(parent_id IN ())
[ERROR]   KnowledgePointIdsShapeTest.节下全是知识点时不再发第二层查询:148->lambda$setUp$2:122 空集合被拼进了 IN ()，MySQL 会报 SQLSyntaxErrorException（BF-032 原症状）：(parent_id IN ())
```

读数里的 `(parent_id IN ())` 是 **MyBatis-Plus 真实渲染出来的 WHERE 片段**，与线上 error.log 里那条
`WHERE (parent_id IN ())` 逐字相同 —— 不是照抄期望串。其余 5 条（混挂章、知识点早退、不存在 id、
MP 空集合/条件参数行为、lambda 与字符串写法对照）在本变异下**照常绿**，说明变异只咬自己该咬的两条。

## 恢复

`cp /tmp/kisis.baseline.java <被变异文件>` 后 `cmp` 无输出（退出码 0），再跑同一命令 7/7 绿。
**未用 `git checkout --`**：修复本身还没提交，`checkout` 会把修复一起抹掉。

## 偏差（如实记）

- 变异施加在**共享工作树原地**（不是隔离副本），与 `../FIX-BF026/README.md`、`../FIX-BF029-030/README.md`
  记过的偏差同形。理由：施加与恢复之间不穿插任何其他写入，且每次恢复都 `cmp` 过字节。
  本会话期间该目录另有并发提交（HEAD 从 `6a76fa9` 变成 `3722651`），但都不碰这两个文件。
- `git diff --exit-code` 不能用作恢复判据（工作树本来就含未提交的修复），改用与修复版快照的 `cmp`。

## 结论范围

单测层证据：证明「去掉守卫 → 空集合确实被拼进 `IN ()` 并被用例拦下」。
不是真机/模拟器回归，也不是 HTTP 层验证 —— dev 后端进程（pid 11337，10:02 启动）仍是**修复前的字节码**，
`GET /student/study_details/47` 要等重启后才不再 500。
