# FIX-6 / double-write-401-in-filter（401 又写两段，BF-023 复发）

- 交付项：修复 BF-024（全局异常漏了 Spring MVC 四类分支 + 兜底回原文）与 BF-023（伪造签名 401 被写两段）
- 证据用途：实际交付（**本轮动了生产代码**，与前面"只登记不改"的几轮不同，依据是用户"开始"的授权）
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 2026-09-26 12:01–12:04 +0800
- 关联方案、BF：《三端自动化测试实施方案》§6「修复 BF-023 / BF-024」条目；bugfix.md BF-023、BF-024
- 覆盖范围与不证明的内容：只证"这些断言确实会被相应的错误改动打破"。**不证明** dev/生产环境的真实表现（后端未重启，`scripts/api-smoke.sh` 与页面回归待用户授权后执行），也不证明退出接口 `/logout` 的新收场（该路径没有测试覆盖，见下"缺口"）

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study` HEAD `e7eaf19`；**本次改的是生产代码**（`GlobalExceptionHandler.java`、`TokenService.java`、`TokenAuthenticationFilter.java`、`LogoutSuccessEventHandler.java`）+ 两个测试文件，拍摄时未提交，随后落在 study `24462db`（全局异常）与 `ae1d25f`（安全链），字节与 `input-sha256.txt` 一致；工作树其余 dirty 部分属并行会话（`RedisService.java`、`AiGenerationLockService.java`、`AGENTS.md` 等），随副本带走、未回提 |
| 隔离副本 | `rsync -a --delete --exclude .git study/ /tmp/study-mut-fix`；变异只落在副本，共享工作树不动 |
| 工具链 | JDK 21.0.12（Temurin）、Maven 3.9.16 `-o`、surefire 3.5.4、JUnit 5 |
| OS | macOS 26.7（arm64）、Docker 29.7.2（只有 `double-write-401-in-filter` 用到 `redis:7` 独立容器） |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志 |
| --- | --- | --- | --- |
| 基线（副本，未变异） | bash scripts/test-security-redis.sh -o（副本内，起独立 redis:7 容器）（cwd=`/tmp/study-mut-fix`） | 0；7 / 0 / 0 | `logs/baseline.log`（12:02:55） |
| 变异后 | 副本内施加 `mutation.patch` → 同命令同目录 | 1；15→**Failures 1** | `logs/mutant.log`（12:03:03）、`mutation.patch`、`mutant.txt` |
| 恢复后 | `cp` 回原字节 → `cmp` 退出码 0 → 同命令同目录 | 0；恢复基线 | `logs/restored.log`（12:03:11）、`restored.txt`、`start-cmp.txt` |

- 变异内容：在 `TokenAuthenticationFilter` 里，当 `getUserInfo` 返回 null 且带了 Authorization 头时，先 `ResponseUtil.renderString(401, "解析用户token异常")` 再继续走链 —— 复现"两处都写响应"这一缺陷形态
- 预期捕获它的用例 / 断言：`forgedSignatureWritesSingleJsonBody`：伪造签名 → 401 且响应体是**一段**完整 JSON、msg 为"权限不足"、不含 `JWT` 字样
- 实际失败断言与日志位置：`401 响应体被写了 2 段，不是合法 JSON：{"…msg":"解析用户token异常"}{"…msg":"权限不足"} expected: <1> but was: <2>`
- 排除假红的证据：变异后用例总数不变（非零用例、非编译失败），红的 1 条全是目标断言，其余照常通过
- 补充：BF-023 的原始成因在 `TokenService` 的 catch 里；修复把它挪走了，所以这里改在过滤器上制造同一个"两个写者"形态。 之所以不直接改回 `TokenService`：该方法签名已不含 `response`，硬塞会编译失败（编译失败不算变异被杀）。
- 原字节恢复：`cp` → `cmp` 退出码 0（`start-cmp.txt`）→ 同命令重跑回到基线
- 既有失败、跳过、覆盖缺口和证据缺口：
  ① `LogoutSuccessEventHandler` 新增的"解析失败回 401"分支**没有测试覆盖**（`@WebMvcTest` 切片不含 logout 过滤器链，B 项 IT 也没打 `/logout`），属已知空白；
  ② `MissingServletRequestParameterException` 分支已加但无真实触发点（这批控制器里没有 required=true 的裸 `@RequestParam`），未立用例；
  ③ `ConstraintViolationException` 未加处理：`study-common-core` 不依赖 `spring-boot-starter-validation`，为一个假设性分支引入依赖属扩面，记为 BF-024 剩余项；
  ④ 查询串日期格式错（BF-024 第 ① 项）仍是 400 + Spring 英文原文，本次未改 —— 它走 `BindException` 的字段消息，要动的是消息组装而不是新增分支。

## 验收结论

- 基线通过 → 目标行为改错后断言失败 → 恢复后重跑通过：**成立**
- 自动化验收：切片 16/16、默认全套 136/136、安全链 IT 7/7、MySQL 对账 IT 6/6（均为修复后在当前工作树实跑）
- 页面/真机与接口冒烟：**待执行** —— dev 后端仍跑旧代码，重启会影响其他会话，需用户确认
