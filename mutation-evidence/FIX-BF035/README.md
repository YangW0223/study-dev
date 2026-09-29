# FIX-BF035 反向对照批次

- 缺陷：`study-dev/bugfix.md` 的 **BF-035** —— 学员侧三条按知识 id 查询的接口传**库里不存在的 id** 时直接 NPE，
  被 `GlobalExceptionHandler` 收成 `HTTP 500 {"code":1,"msg":"系统繁忙，请稍后重试"}`，而同族的
  `GET /student/knowledge_point_ai_advice/{id}` 回的是 `HTTP 200 + code=1 +「知识点不存在」`。
  正常 UI 走不到（图谱/树/报告下发的 id 都在库内），命中面是脏数据、节点删除后入口残留、或直接打接口。
- 交付：`StudentInfoServiceImpl` 三处各补判空并抛 `ApiException("知识点不存在")`
  - `getStudentStudyGraphInfo:359-363` —— 判的是**列表首元素为 null**：`getKnowledgePoints(id, true)` 走
    `CollUtil.newArrayList(getById(id))`，id 未命中得到的是「只含一个 null 的列表」，`CollUtil.isEmpty` 挡不住；
  - `getStudentStudyDetails:387-390`、`getStudentStudyKnowledgePointInfo:413-416` —— 判 `getById` 返回值；
  - 新增用例 `study-biz/src/test/java/com/zongdiao/study/biz/study/student/service/StudentInfoStudyQueryTest.java`（7 条）
  - 完整修复 diff 见 `fix.patch`

## 四个变异各自一问（同一份用例、同一命令）

| 目录 | 变异 | 预期红的那条 | 结果 |
| --- | --- | --- | --- |
| `20260928T231600+0800-1-drop-details-guard/` | 删掉 `getStudentStudyDetails` 的判空 | `studyDetailsThrowsBusinessErrorWhenKnowledgeMissing` | **被杀**（`Tests run: 7, Failures: 1`，读数 `expected ApiException but was NullPointerException` + `getParentId() … "knowledgeInfo" is null`，正是原症状） |
| `20260928T231600+0800-2-drop-knowledge-point-guard/` | 删掉 `getStudentStudyKnowledgePointInfo` 的判空 | `studyKnowledgePointThrowsBusinessErrorWhenKnowledgeMissing` | **被杀**（`Failures: 1`，读数含 `getKnowledgeName() … "knowledgeInfo" is null`） |
| `20260928T231600+0800-3-drop-graph-guard/` | 删掉图谱的首元素判空 | `studyGraphThrowsBusinessErrorWhenFirstElementIsNull` | **被杀**（`Failures: 1`，读数含 `getCourseCode() … List.get(int) is null`） |
| `20260928T231600+0800-4-over-tighten-graph-guard/` | **过度收口**：把图谱「空列表返回空列表」改成抛异常 | `studyGraphStillReturnsEmptyListWhenNoKnowledgePoint` | **被杀**（`Tests run: 7, Errors: 1`，未捕获 `ApiException: 知识点不存在`）—— 这条专门守「既没题也没 id」与「id 不存在」两种形状不被并成一件事 |

每个变异都只红自己该红的那一条，其余 6 条照常绿 —— 三条判空彼此不遮蔽，正向对照（真实 id 时三条接口照常出数据）
在四个变异下都没被顺带打死。

## 共用身份与环境

- 仓库：`study`，HEAD `1d60b680a2330d78ce0e5bd5a7f721ea89748b84`。**修复与用例均未提交**，工作树 dirty：
  `M study-biz/.../StudentInfoServiceImpl.java`、`?? study-biz/.../StudentInfoStudyQueryTest.java`
  （`git status --short` 只有这两行，即本轮没有夹带别人的 WIP）
- 系统：macOS 26.7 arm64；OpenJDK 21.0.12-tem（`openjdk version "21.0.12" 2026-07-21 LTS`）；
  Apache Maven 3.9.16，全程 `-o` 离线
- 被变异文件（修复版 = 恢复版）SHA-256：
  `9cb0a36d678d369a337a166c3b15e30224c13c75b8f148b91c5e984979b7a481`
- 用例文件 SHA-256：
  `f7527362d2dc39328f4d20a1d84bba1f5e82b3089c1060bf348e3640efc8cf7c`
- 两个散列与逐字节快照都在 `sha256.txt`；快照实体是 `/tmp/bf035-snapshot/impl.java`（会话级，会随重启丢失，
  所以以本目录的 `fix.patch` + `sha256.txt` 为可审计凭据）

## 三次运行（命令都在 `study/` 目录下执行）

| 阶段 | 命令 | 退出码 / 结果 | 日志 |
| --- | --- | --- | --- |
| 基线（全量） | `mvn -o -pl study-biz -am test` | 0 / `Tests run: 162, Failures: 0` BUILD SUCCESS | `logs/baseline-full.log` |
| 基线（定向，逐变异复用） | `mvn -o -pl study-biz -am -Dtest=StudentInfoStudyQueryTest -Dsurefire.failIfNoSpecifiedTests=false test` | 0 / `Tests run: 7, Failures: 0` | 定向基线另存于本次会话，逐变异前的 7/7 通过 |
| 变异后 | 同定向命令 | **1** / 见上表 | `<各目录>/logs/mutant.log`、`<各目录>/mutation.patch` |
| 恢复后（全量） | `mvn -o -pl study-biz -am test` | 0 / `Tests run: 162, Failures: 0` BUILD SUCCESS | `logs/restored-full.log` |

恢复判据：`cp /tmp/bf035-snapshot/impl.java <被变异文件>` 后 `cmp` 无输出，且文件 SHA-256 仍等于
`9cb0a36d…`（四个变异各查一次）。**未用 `git checkout --`**：修复本身还没提交，`checkout` 会把修复一起抹掉。

## 单测之外的证据（不在变异目录里，属本条闭环的另一半）

- **复现（修复前，旧字节码 pid 1721 / 16:24 起）**：三条接口 `knowledgeId=999999` 各回
  `HTTP 500 {"code":1,"msg":"系统繁忙，请稍后重试"}`，对照的 AI 建议接口回 `200 + code=1 + 知识点不存在`；
  `error.log` 在 23:13:05 落下三条 NPE（`getParentId` / `getKnowledgeName` / `List.get(int)` 各一），
  NPE 行数 8 → 14。
- **重启（用户授权后）**：`study/` 根 `EXTERNAL_HOST=localhost mvn -o spring-boot:run -pl study-biz`，
  新 java 23:20:15 起；`target/classes/...StudentInfoServiceImpl.class`（23:19）比 src 新且内含新话术，
  确认跑的是修复后的字节码。
- **HTTP 实测（修复后）**：`study_details/999999`、`study_knowledge_point/999999`、`study_graph/999999/true`
  三条都是 `HTTP 200 + code=1 +「知识点不存在」`；正向对照 6 条（`study_details` 55/47/14/5、
  `study_knowledge_point/55`、`study_graph/55/true`）全部 `200 + code=0`，即 BF-032 那三种树形没被新判空挡掉。
  **`study_graph/999999/false` 仍回 `200 + code=0` + 空数组** —— 这条路径判不出「不存在」，属已知残留，
  写进了 `产品业务逻辑与规则.md` 3.2。
- **冒烟与日志**：`STUDENT_MOBILE=… CHAPTER_ID=1 bash scripts/api-smoke.sh` 通过 16 / 失败 0；
  重启后 NPE 行数 **14 → 14（零新增）**，`NoSuchMethodError/NoSuchFieldError` 计数 **243 → 243（零新增）**。

## 偏差（如实记）

- 变异施加在**共享工作树原地**（不是隔离副本），与 `FIX-BF026`、`FIX-BF029-030`、`FIX-BF032` 记过的偏差同形。
  施加与恢复之间不穿插其他写入，每次恢复都 `cmp` + 散列核对。
- `git diff --exit-code` 不能用作恢复判据（工作树本来就含未提交的修复）。
- 定向基线（7/7）的那份 stdout 没单独入库，只入 `baseline-full.log`（162 条里含这 7 条）；
  四个变异各自的 `mutant.log` 里都记了 `Tests run: 7`，可与全量数对齐。

## 结论范围

- 单测 + HTTP 两层证据齐：证明「删掉任一判空就退回 500/NPE」「不过度收口」「真实 id 的正常路径没被挡」。
- **页面级证据后补（2026-09-29 上午，开发者工具模拟环境）**：一次性探针
  `../weapp/scripts/e2e/probes/bf035-invalid-knowledge-id.mjs`
  （`STUDENT_MOBILE=… pnpm e2e -- --only=17 --probe=…`，**14 条断言、19.1s 通过**，日志 `logs/page-probe.log`）。
  三段是承重的：① 真实后端用假 id 打开知识点页，断两条请求以 **HTTP 200 + code=1 +「知识点不存在」**收场、
  toast 是这句业务话术（2 条）、`.point-page` 渲染出来、`ctx.errors()` 零条；
  ② 把这两条注入成上面「修复前」那一段实测到的 `500 + 系统繁忙` 形状，断 toast **出现**「服务暂时不可用（500）」
  且**不再出现**「知识点不存在」—— 这半是"注入送达客户端"的判据，缺它则 ① 里"没看到 5xx 话术"可能是恒不出现；
  ③ 撤 mock 回到 ① 的形状。**②③ 不判前端回归**，它们测的是 `weapp/src/utils/httpError.ts` 的 5xx 分支。
- **覆盖边界**：三处修过的接口里 `study_graph` **页面验不到** —— weapp 全仓只有生成的
  `src/services/gen/studentInfoController.ts` 里有那个函数、无人 import，所以那一处只有 curl 证据。
- **真机未验**：真机没有自然入口能传不存在的 id（图谱/树/报告下发的 id 都在库内），要验得靠真机 mock 或脏数据。
  台账按「单测 + 变异 + HTTP 实测 + 模拟器页面回归通过；真机未验」关闭，与 BF-033 同口径。
