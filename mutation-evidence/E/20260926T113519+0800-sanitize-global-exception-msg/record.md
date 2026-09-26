# E-6 / sanitize-global-exception-msg（内部原文泄漏面，红 5 条）

- 交付项：E（第二批 Web 参数/响应切片；方案 §134 预留的「后续 Web 切片」）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 2026-09-26 11:32–11:36 +0800（目录名是归档时刻，各阶段真实时刻见下表）
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第二批 E；测试本体 `study/study-biz/src/test/java/com/zongdiao/study/biz/web/WebParamAndEnvelopeTest.java` + `WebSliceApplication.java`；本批暴露的产品缺陷登记为 bugfix.md **BF-024**
- 覆盖范围与不证明的内容：只证这几个端点族（`POST /do_question_result`、`GET /student/error_book`、`GET /student/page`，外加 `POST /student/mobile_login`、`GET /do_question_result/check` 的负面收场）在 **HTTP 层**的参数校验、`code/msg/data` 包装与全局异常形状。**不证明**鉴权（切片显式排掉 `SecurityAutoConfiguration`/`SecurityFilterAutoConfiguration`，`@PreAuthorize` 因未启方法安全而失效 —— 鉴权证据在 B 项）、不证明任何落库/SQL/掌握度规则（业务 Service 全是 mock，那是 D 项）、不证明应用能启动。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study` HEAD `1002ba1`；切片本体（`study-biz/src/test/java/com/zongdiao/study/biz/web/WebParamAndEnvelopeTest.java` + `WebSliceApplication.java`）拍摄时**未提交**（随后落在 study `e7eaf19`，字节与 `input-sha256.txt` 一致）；工作树其余 dirty 部分属并行会话（`RedisService.java`、`AiGenerationLockService.java`、`AGENTS.md`、被删的 `BizApplicationTest`/`EncryptionTest` 等），整体随副本带走、未回提 |
| 隔离副本 | `rsync -a --delete --exclude .git study/ /tmp/study-mut-e`（55MB，含 `target/` 与上述 WIP）；共享工作树全程不施加变异，收尾再 `cmp` 被变异文件（`start-cmp.txt`） |
| 工具链 | JDK 21.0.12（Temurin）、Maven 3.9.16 `-o` 离线复用本地仓库、surefire 3.5.4、JUnit 5 |
| 容器 / 外部依赖 | **无** —— 本切片是 hermetic 的 `@WebMvcTest`：排掉安全链、业务 Service 全 mock，不起 MySQL/Redis/Milvus，因此不需要 `scripts/*.sh`，`mvn -pl study-biz -am test` 默认就会执行它 |
| OS | macOS 26.7（arm64） |
| 非敏感测试配置 | 切片 `@Import` 了生产的 `JacksonConfiguration`、`WebMvcConfiguration`、`XssAutoConfiguration`、`GlobalExceptionHandler`（理由见测试类注释：`@WebMvcTest` 只加载自己白名单里的自动装配，本仓库注册在 `AutoConfiguration.imports` 里的那几个不会自动进来） |

## 四次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志 |
| --- | --- | --- | --- |
| 基线（共享工作树，默认全套） | `mvn -o -B -ntp -pl study-biz -am test`（cwd=`study`） | 0；Tests run 135 / Failures 0 / Errors 0（含本切片 15 条） | `logs/baseline-default-suite.log`（每类计数与总计行） |
| 基线（隔离副本，只跑本切片） | `mvn -o -B -ntp -pl study-biz -am -Dtest=WebParamAndEnvelopeTest -Dsurefire.failIfNoSpecifiedTests=false test`（cwd=`/tmp/study-mut-e`） | 0；15 / 0 / 0 | `logs/baseline.log`（11:32:19，六条归档共用同一次） |
| 变异后 | 副本内先施加 `mutation.patch`，同命令同目录 | 1；15 / **Failures 5** / Errors 0 | `logs/mutant.log`（11:35:27）、`mutation.patch`、`mutant.txt` |
| 恢复后 | `cp` 回原字节 → `cmp` 退出码 0 → 同命令同目录 | 0；15 / 0 / 0 | `logs/restored.log`（11:35:34）、`restored.txt`、`start-cmp.txt` |

- 变异内容：`handleGlobalException` 的 `return R.failed(e.getLocalizedMessage())` → `return R.failed(「系统繁忙，请稍后重试」)`（只改全局兜底那条，`handleApiException` 里的同形 return 不动）
- 被变异文件：`study-common-core/.../handle/GlobalExceptionHandler.java`
- 预期捕获它的用例 / 断言：五条按现状钉住的收场断言：`malformedJsonBody`、`missingBodyLeaksControllerSignature`、`unknownPathBecomesFiveHundredNotFourOhFour`、`queryParamTypeMismatch`、`unexpectedExceptionLeaksOriginalMessageIntoMsg`
- 实际失败断言与日志位置：红 5 条，全部是 `msg` 从内部原文变成「系统繁忙，请稍后重试」；状态码与其余 10 条不受影响（完整堆栈在 `logs/mutant.log`）
- 排除假红的证据：变异后 Tests run 仍为 15（非零用例、无编译/上下文失败），红 5 条且全是目标断言，其余照常通过
- 为什么这条变异有意义：一次变异同时点亮五条，说明这五条确实在盯「异常原文进不进响应体」，而不是各自碰巧断了一个稳定字符串。这也正是要修的方向（BF-024：固定话术 + 原文只进日志），修好后这五条要逐条改成期望形状
- 原字节恢复：`cp` 回原字节 → `cmp` 退出码 0（`start-cmp.txt`）→ 同命令同目录重跑回到 15/0/0
- 共享工作树未被施加变异的核对结果：变异只在 `/private/tmp/study-mut-e`；副本收尾 `cmp` 与 `study` 内文件 SAME
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：
  ① 基线本身全绿不等于没问题 —— BF-024 那四类「500 + 内部原文」的收场就藏在绿跑里，靠逐字节的响应体断言才看得见；
  ② 本切片把「现状」钉成了断言（`malformedJsonBody`、`missingBodyLeaksControllerSignature`、`unknownPathBecomesFiveHundredNotFourOhFour`、`queryParamTypeMismatch`、`malformedDateInQuery`、`unknownEnumValueLooksLikeAMissingField`、`missingMobilePassesPatternValidation`、`pageParamsAreNotBoundsChecked`、`unexpectedExceptionLeaksOriginalMessageIntoMsg`），修好后会红，属特征测试，改的时候必须连本条 record 一起更新；
  ③ 未覆盖：`size` 超大值的实际后果（要看 `StudyPaginationInnerInterceptor` 与真实 SQL，切片里 Service 是 mock 看不出来）、嵌套对象上的级联校验、SSE 端点（`POST /module_question`）的收场；
  ④ 页面/真机：不涉及（纯 HTTP 层）。

补跑说明：11:32 那批第一次的锚点用的是「全局唯一匹配」，而 `return R.failed(e.getLocalizedMessage());` 在 `handleApiException` 里还有第二处 → `ANCHOR-NOT-UNIQUE(2)`，属 **NOT-APPLIED**（既不是被杀也不是存活），那一轮没有运行、空目录已删除；本条改用「方法签名之后第一条」重跑。

## 输入散列与被变异文件清单

见 `input-sha256.txt`（两个测试文件 + 四个被变异的生产文件）。

## 验收结论

- 目标用例基线通过 → 目标行为改错后断言失败 → 恢复后重跑通过：**成立**
- 实际交付版本与本证据一致：**是**（六条同批同次运行，散列一致）
- 自动化验收：`mvn -o -pl study-biz -am test` 135/135（默认 surefire 就执行本切片，无需脚本或容器）
- 页面/真机回归：不涉及
