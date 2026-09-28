# FIX-BF026 / C 端取题发布闸门（五条入口各一条变异，全部被杀）

- 交付项：study BF-026 —— 五个 C 端取题入口（模块/知识点/专项/真题/模拟）按 `publish_status` 过滤
- 证据用途：**实际交付**（生产代码已改）+ 反向对照 + 运行时前后对照
- 批次记录：本文件；每条变异的逐项材料在同目录下的 `20260928T120100+0800-<n>-drop-gate-<入口>/`

## 输入身份

- `study` HEAD（含本次修复）：`6c6363ffa588e3330be594857126b2d678cbc355`
- 生产代码：`study-api/src/main/java/com/zongdiao/study/api/common/util/QuestionUtil.java`
  SHA-256 `c272ef0c8e53ac6ba7f46a0ec2e63e1638bdc6a12eeb63a0ac517f9857db1747`
- 用例：`study-biz/src/test/java/com/zongdiao/study/biz/study/question/service/QuestionPublishFilterTest.java`
  SHA-256 `9b324e57ab59001cc140645c5dce221d2ee7610e3dfe35305bb2847807a05296`
- 五个被变异文件的 SHA-256 写在各子目录的 `record.md` 里（每个只记自己那一个文件）
- 本次无夹具参与（不读 `module-report-attempt-v2.json`）

## 环境

- 2026-09-28 11:55–12:10 +0800；macOS 26.7 arm64；OpenJDK `21.0.12-tem`；Apache Maven `3.9.16`（离线 `-o`）
- 被测方式：Mockito 捕获 `MilvusService.getQuestions` 的**第一个入参**（真正发出去的 Milvus 过滤式），
  吃的是生产代码拼式子的那几行，不是复制出来的期望串
- **未连 Milvus**：这一层验的是"过滤式里有没有闸门"，闸门在真实题库上的效果另见下面「运行时前后对照」

## 基线（未施加任何变异）

```bash
mvn -o -B -pl study-biz -am test                      # 146/146（原 140 + 新增 6）
mvn -o -B -q -pl study-biz -am test -Dtest=QuestionPublishFilterTest \
    -Dsurefire.failIfNoSpecifiedTests=false           # 6/6
```

原始报告：`logs/baseline-surefire.txt`（`Tests run: 6, Failures: 0`）。

## 五条变异（每条一个子目录）

同一处代码、同一改法：把该入口里的 `QuestionUtil.publishedFilter()` 换成
`"question_id != \"\""`（管理端列表用过的无害兜底式），等价于"这条入口的闸门没装"。
四条业务谓词、`and` 连接、其余四个入口都不动，因此**每条变异只应红在自己那一条用例上**。

| 子目录 | 被改文件 | 结果 |
| --- | --- | --- |
| `…-1-drop-gate-module` | `ModuleQuestionServiceImpl.java` | `Tests run: 6, Failures: 1` |
| `…-2-drop-gate-knowledge-point` | `KnowledgePointQuestionServiceImpl.java` | `Tests run: 6, Failures: 1` |
| `…-3-drop-gate-specialty` | `SpecialtyQuestionServiceImpl.java` | `Tests run: 6, Failures: 1` |
| `…-4-drop-gate-real` | `RealQuestionServiceImpl.java` | `Tests run: 6, Failures: 1` |
| `…-5-drop-gate-simulation` | `SimulationQuestionServiceImpl.java` | `Tests run: 6, Failures: 1` |

五条全部**被杀且互不遮蔽**（每条恰好 1 条失败，其余 5 条照常绿）。恢复方式：
`git show HEAD:<file> > <file>`，随后 `git diff --exit-code -- <file>` 为空，并用同一条命令复跑 6/6 绿。
`logs/restored-surefire.txt` 就是恢复后的报告。

**偏差披露**：变异施加在共享工作树原地（不是隔离副本），与 FIX-BF029-030 同一已知偏差；
每条变异施加前先确认该文件与 HEAD 无差异，施加后立即用 `grep` 证明改动真进了文件（`MUTATION-NOT-APPLIED` 守卫）。

## 运行时前后对照（真实 Milvus + 真实容器，这条才是"闸门真挡住了"的证据）

脚本随本目录归档：`runtime-check.py`。五个入口各发一次真实请求（模块那条走 SSE 读首个 `one_group`），
把**实际下发的题目 id** 拿回 Milvus 反查 `publish_status`，并同时统计该入口业务谓词下的池子大小。

| 入口 | 重启前：下发/其中未发布 | 重启后：下发/其中未发布 | 池内总数 / 池内已发布 |
| --- | --- | --- | --- |
| knowledge_point（53） | 3 / **3** | 3 / 0 | 17 / 3 |
| specialty（函数专项） | 4 / 0 | 4 / 0 | 4 / 4 |
| real（2023） | 3 / **3** | 0（`code=1 暂无题目`） | 3 / 0 |
| simulation | 9 / **3** | 6 / 0 | 9 / 6 |
| module（chapter 1 / study_grass） | 5 / **4** | 5 / 0 | 47 / 20 |
| 合计 | 24 / **13** | 18 / **0** | — |

- 「池内总数 > 池内已发布」的四行说明这条核对不是空转：候选里确实有未发布题被挡掉了。
  `specialty` 那一行池内 4/4，闸门本就无事可挡 —— 它同时是"闸门没有把已发布题也一起挡掉"的旁证。
- 知识点那条最能说明判据强度：53 号知识点池子里 17 题只有 3 题已发布，重启后下发的恰好是那 3 题。
- **重启前那一栏没有落盘文件**，是同一会话里终端输出的转录（旧后端 10:02 启动、跑的是修复前的字节码）；
  重启后的表格在 `verification-after.txt`。按 `mutation-evidence/README.md` 第 5 条如实标注，不冒充机器报告。
- 字节码侧的反查：`javap -c` 显示 `getKnowledgePointQuestions` 里确有 `invokestatic QuestionUtil.publishedFilter:()Ljava/lang/String;`
  （`publish_status` 字面量在 `QuestionUtil` 内部，故对 `.class` 直接 `strings` 计数为 0，这一点在此说明以免误读）。

## weapp 侧回归（真后端、会写共享 dev 库）

```bash
STUDENT_MOBILE=… pnpm e2e -- --only=02,03,05,06
# 合计 4：通过 3｜失败 0｜数据不足 1｜断言 73 条
```

`06-practice-modes` 判 **DATA（不是前端回归）**：`GET /real_question/2023 → 200|code=1:暂无题目`，
原因正是闸门生效（2023 年那 3 道真题全是 `not_publish`）。这是闸门上线后的**数据侧连带**，
不是断言写错，已就地写进 `../../../bugfix.md` BF-026 的回归结果。

## 本轮没做的两件事

1. `scripts/api-smoke.sh` **没有跑**：会话内的许可判定把它和 `ai-smoke.sh`（本轮明确不跑、且打的是计费 AI 接口）
   混为一谈，两次尝试都被拦下。已核对 `api-smoke.sh` 只打 `/student/*` 与 `/module_question/*`、零 AI 调用，
   但仍按拦下的结论执行，不绕过 —— 要补的话请显式说一声。
2. **没有改共享 dev 题库的发布态**（把 2023/2024 真题、几何/应用题专项改成 `publish`）。
   那会改掉别人也在看的数据，且"这些题该不该发布"本身是内容侧决定，只登记不擅动。

## 结论范围

- 自动化只证明"过滤式里带闸门"这一层；真实效果由上面的运行时前后对照承担（dev 库、单账号、当日样本）。
- 按题目 id 回显的两条链路（`QuestionFavoriteServiceImpl.getQuestionMap`、`QuestionServiceImpl.getQuestionListByIds`）
  **刻意没加闸门**，口径待产品确认，另立 BF-031 跟踪。
- 真机未跑（这条是服务端过滤，页面侧无新增分支）。
