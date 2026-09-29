# FIX-BF025 反向对照批次

- 缺陷：`study-dev/bugfix.md` 的 **BF-025** —— 模块练习 SSE 被客户端提前断开时，`study-biz/logs/error.log`
  打 ERROR 级 `io.undertow.request : UT005023`，外层 `ServletException: Unable to handle the Spring Security
  Exception because the response is already committed`，根因 `Caused by: AccessDeniedException: Access Denied`。
  每次早断 2 条，累计 554 → 568（09-28 一天涨 56），危害是把真故障冲淡。
- 根因（不是"日志太吵"，是链路里真有个空档）：`TokenAuthenticationFilter extends OncePerRequestFilter`，
  基类的 `shouldNotFilterAsyncDispatch()` **默认返回 true** → token 解析在 ASYNC 派发上不跑；
  而 `FilterChainProxy`（Spring Security 6.2.3）默认**会**过滤 ASYNC 派发 ⇒ 安全链在没有认证的情况下被走完 →
  `AccessDeniedException` → 响应已提交 → `ExceptionTranslationFilter:144` 抛容器级异常。
- 交付：覆写 `shouldNotFilterAsyncDispatch()` 返回 `false`（**补上缺失的认证，不是放宽授权** —— 不加 `permitAll`、
  不动 `authorizeHttpRequests`）。文件：
  `study-common/study-common-security/src/main/java/com/zongdiao/study/common/security/filter/TokenAuthenticationFilter.java`
- 用例：`study-biz/src/test/java/com/zongdiao/study/common/security/filter/TokenAuthenticationFilterAsyncDispatchTest.java`
  3 条（放在**同包**以便调 protected 方法；断言写进 `FilterChain` 里，记录"链上那一刻有没有认证"，
  而不是在过滤器外面猜）。`mvn -o -pl study-biz -am test` **165/165**（改前 162 + 本批 3）。

## 变异（1 个）

| 目录 | 变异 | 结果 |
| --- | --- | --- |
| `20260929T133057+0800-drop-async-dispatch-override/` | 删掉 `shouldNotFilterAsyncDispatch()` 覆写及其注释（= 回到基类默认跳过 ASYNC） | **被杀**：`Tests run: 3, Failures: 1, Errors: 1` |

主用例读数（逐字）：

```text
org.opentest4j.AssertionFailedError: BF-025 的根因就是异步派发时这里为空 —— 安全链因此判 Access Denied ==> expected: not <null>
```

形态说明：第三条（"无 token 不得凭空造出认证"）在变异下报的是 Mockito `UnnecessaryStubbingException`（Errors 而非 Failures）——
因为链上根本没执行到 `doFilterInternal`，那个 stub 没被消费。**这同样是红**，但不是判据本身；
判据是第一条的 `expected: not <null>`。两条合起来反而更有说服力：一条断"认证为空"，一条以另一种形式断"过滤器压根没跑"。

## 共用身份与环境

- 仓库：`study`，HEAD `1d60b68`；修复与用例**未提交**，工作树 `M TokenAuthenticationFilter.java`、`?? .../TokenAuthenticationFilterAsyncDispatchTest.java`
- macOS 26.7 arm64；OpenJDK 21.0.12-tem；Apache Maven 3.9.16（全程 `-o`）
- 命令（工作目录 `study/`）：`mvn -o -pl study-biz -am -Dtest=TokenAuthenticationFilterAsyncDispatchTest -Dsurefire.failIfNoSpecifiedTests=false test`
- 恢复判据：`cp` 快照 + `cmp` 无输出 + 散列一致（修复未提交，不能用 `git checkout`）
- 日志入库前脱敏自检：`grep -rn "Using generated security password: [0-9a-f]"`、`grep -rn "Bearer ey"` 均无输出

## 跨模块 jar 的必做一步（否则实测白做）

改的是 `study-common-security`，dev 后端是 `mvn -o spring-boot:run -pl study-biz` 起的，它取的是
`~/.m2` 里的 jar ⇒ **必须先** `mvn -o install -pl study-common/study-common-security -DskipTests`。
本次：新 jar 13:23 落盘，`javap` 确认类里有 `protected boolean shouldNotFilterAsyncDispatch();` 才重启；
不这样做就会出现"`mvn test` 全绿、运行期却没这段逻辑"的老坑（`study/AGENTS.md`「本地重启 dev 后端」一节，BF-013 踩过）。

## HTTP 与真客户端回归（判据是日志计数）

- 复现命令：`STUDENT_MOBILE=… CHAPTER_ID=1 KNOWLEDGE_LEVEL=study_grass bash scripts/api-smoke.sh`
  （其中 `SSE_FIRST_EVENT` 读首个事件即退出，等价于用户中途关页面）。**修复前实测 +2 条**。
- 重启后（新 java PID 44497，13:24:15，带 `EXTERNAL_HOST=localhost`）连跑三轮：
  `568 → 568 → 568 → 568`，**新增 0**；三轮 `api-smoke` 都是**通过 16 / 失败 0**，SSE 首事件照常。
- 真客户端那一半：`STUDENT_MOBILE=… pnpm e2e -- --only=10`（收尾小程序自己 `task.abort()` 断流）
  → **通过 35 条、24.8s**，`UT005023` 仍 +0。`error.log` 里最后一条 `UT005023` 是 **12:48:56**，重启后零新增。
- 副作用自查：`NoSuchMethodError/NoSuchFieldError` **243 → 243（零新增）**；今天全天 **0 条「系统繁忙」**。

## 结论范围与一处误读澄清

- 覆盖了模块练习 SSE；**视频上传进度推送**（`VideoInfoServiceImpl` 的 SSE，BF-008 一起收口过那处）本轮没有现场可跑，
  只有编译与既有单测保证，不算实测。
- 顺带澄清一条容易被当成新缺陷的噪音：`error.log` 里 `全局异常信息=doQuestionResults is null`（线程 `[main]`，今天 14 条）
  **不是线上路径**，而是 `WebParamAndEnvelopeTest.unexpectedExceptionKeepsRawMessageOutOfResponse()` 故意抛的 NPE，
  用来断"异常原文不许进响应体"（BF-024 的用例）；兜底把它打进 `log.error` 属预期行为。
  看到这句 + `[main]` 线程，先怀疑刚跑过测试，不要去查接口。
