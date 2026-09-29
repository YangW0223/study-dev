# FIX-BF025 / 变异 1：删掉 `shouldNotFilterAsyncDispatch()` 覆写（**被杀**）

- 交付项：study BF-025 —— 模块练习 SSE 被客户端提前断开时 `error.log` 打 ERROR 级 `UT005023`
  （根因 `AccessDeniedException`）。本变异删掉
  `TokenAuthenticationFilter` 里新增的 `shouldNotFilterAsyncDispatch() → false` 覆写及其注释，
  **等价于这次修复没做过**（回到基类默认：ASYNC 派发跳过本过滤器）。
- 证据用途：实际交付的反向对照
- 执行者、时间及时区：Qoder agent，2026-09-29 13:30 +0800
- 身份与环境（全文见 `../README.md`）：`study` HEAD `1d60b68`，修复未提交；macOS 26.7 arm64、
  OpenJDK 21.0.12-tem、Maven 3.9.16（`-o`）
- 命令（工作目录 `study/`）：
  `mvn -o -pl study-biz -am -Dtest=TokenAuthenticationFilterAsyncDispatchTest -Dsurefire.failIfNoSpecifiedTests=false test`

## 三次运行

| 阶段 | 退出码 / 结果 | 日志 |
| --- | --- | --- |
| 基线 | 0 / 3 条全过 | `logs/baseline.log` |
| 变异后 | **1** / `Tests run: 3, Failures: 1, Errors: 1` | `logs/mutant.log` |
| 恢复后 | `cp` 快照 + `cmp` 无输出 + 散列一致；随后全量 `mvn -o -pl study-biz -am test` 165/165 | 见 `../README.md` |

## 读数（逐字）

```text
org.opentest4j.AssertionFailedError: BF-025 的根因就是异步派发时这里为空 —— 安全链因此判 Access Denied ==> expected: not <null>
[ERROR] Tests run: 3, Failures: 1, Errors: 1, Skipped: 0
org.mockito.exceptions.misusing.UnnecessaryStubbingException:
Please remove unnecessary stubbings or use 'lenient' strictness.
```

判据是第一条（异步派发时链上拿不到认证 = 原缺陷）。第三条报的是 `UnnecessaryStubbingException`
（Errors 而不是 Failures），原因是链上压根没执行到 `doFilterInternal`，那个 stub 没被消费 ——
同样是红，但它是"过滤器没跑"的另一种表现，不是本条的断言本身。这条形态差异写在
`../README.md`，避免后来者把它当成"用例写得松"。

## 偏差

变异施加在共享工作树原地（与 `FIX-BF026`/`FIX-BF032`/`FIX-BF004` 同形）；恢复用 `cmp` + 散列，
不用 `git checkout`（修复尚未提交，checkout 会连带抹掉）。
