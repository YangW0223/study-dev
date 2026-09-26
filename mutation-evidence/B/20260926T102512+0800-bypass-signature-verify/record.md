# B-1 / bypass-signature-verify（伪造签名 token）

- 交付项：B（两端点真实安全链 Redis IT）
- 证据用途：实际交付（评审第 4 点补的场景：方案要求的"错误签名 token"，此前 5 条里没有）
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 归档 2026-09-26 10:25 +0800；各阶段运行时刻见下表 `Finished at`
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第一批 B；本批三条归档同次运行，另两条见
  `20260926T102528+0800-drop-course-select-preauthorize`、`20260926T102540+0800-drop-parse-error-response-write`
- 覆盖范围与不证明的内容：只证"claims 与真实学员完全一致、但签名不对"的 token 在真实过滤链上被挡在业务层之前。
  **不证明**签名密钥本身的强度、不证明其它 URL 的权限规则、不证明整个应用启动配置与落库；页面/真机不涉及。

## 为什么这一批要重跑

2026-09-25 23:20 的归档只有 5 条用例，方案点名的"错误签名 token"没有进入；恢复阶段只记了
"恢复字节、与基线同一实现"，**没有恢复后重新运行的通过报告**。本次把用例补到 7 条，并给每个变异补
`logs/restored.log`。旧目录 `20260925T232036+0800-drop-course-select-preauthorize` 保留并已标 `SUPERSEDED.md`。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study` HEAD `cb620bb`；`SecurityChainRedisIT.java` 的本次改动（5→7 条）在拍摄时仍未提交，散列见 `input-sha256.txt`；工作树其余 dirty 部分属并行会话（`RedisService.java`、`AiGenerationLockService.java`、`AGENTS.md`、被删的 `BizApplicationTest`/`EncryptionTest` 等），整体随副本带走、未回提 |
| 涉及 WIP 的脱敏 patch 或可取回标识 | 副本 `rsync -a --delete --exclude .git study/ /tmp/study-mut-b2`（51MB，含 `target/` 与上述 WIP）；WIP 本体仍在共享工作树，`git -C study status/diff` 可取回 |
| 测试、被变异源码、夹具、配置路径与散列 | 见 `input-sha256.txt`：`TokenService.java`（被变异）、`CourseInfoController.java`、`SecurityChainRedisIT.java`、`scripts/test-security-redis.sh` |
| lock 文件散列、runner 与工具链版本 | 无 lock 文件；JDK 21.0.12（Temurin）、Maven 3.9.16 `-o` 离线复用本地仓库、surefire 3.5.4、JUnit 5、JJWT 0.12（生产类自带） |
| OS / 容器镜像 / 非敏感测试配置 | macOS 26.7（arm64）、Docker 29.7.2、`redis:7`；每次运行起一个独立容器（`--rm`、仅 127.0.0.1 动态端口、`--save '' --appendonly no`、口令随机、退出即删），经 `STUDY_TEST_REDIS_HOST/PORT` 注入；缺变量时 IT 抛 IllegalStateException，不静默跳过 |
| 隔离副本起始内容与共享工作树相同的证据 | 每个变异收尾都 `cmp` 被变异文件（结果见本目录 `start-cmp.txt`），且 `logs/baseline-worktree.log` 是共享工作树未变异时的同命令运行（7/0/0） |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志 |
| --- | --- | --- | --- |
| 基线（共享工作树，未变异） | `bash scripts/test-security-redis.sh -o`（cwd=`study`） | 0；Tests run 7 / Failures 0 / Errors 0 | `logs/baseline-worktree.log`（10:22:49） |
| 基线（隔离副本，未变异） | 同命令（cwd=`/tmp/study-mut-b2`） | 0；7 / 0 / 0 | `logs/baseline.log`（10:25:12，三条归档共用） |
| 变异后 | 副本内 `python3 /tmp/mutate_b.py bypass-signature-verify` → 同命令同目录 | 1；7 / **Failures 2** / Errors 0 | `logs/mutant.log`（10:25:20）、`mutation.patch`、`mutant.txt` |
| 恢复后 | `cp` 回原字节 → `cmp` 退出码 0 → 同命令同目录 | 0；7 / 0 / 0 | `logs/restored.log`（10:25:28）、`restored.txt`、`start-cmp.txt` |

- 变异内容：`TokenService.getUserInfo` 里 `Jwts.parser().verifyWith(key).build().parseSignedClaims(token)`
  整段换成"直接 Base64 解 payload 明文取 `token_type`/`sub` 再查缓存"——即"缓存命中即登录"的典型错误实现
- 预期捕获它的用例 / 断言：`forgedSignatureTokenRejectedEvenWithLiveSession` 的
  `status().isUnauthorized()`（前置那次真 token 请求负责证明"Redis 里确有该学员会话"）
- 实际失败断言与日志位置：`Status expected:<401> but was:<200>`（第 239 行）；
  同变因连带 `forgedSignatureWritesResponseTwice:253` 也红（伪造请求拿到 200 + `{"code":0,...}`）
- 排除假红的证据：变异后 Tests run 仍为 7（非零用例、无编译/上下文失败），其余 5 条照常通过，
  红的两条都精确落在"伪造签名应当被挡"这一件事上
- 原字节恢复：`cp` + `cmp` 通过（`start-cmp.txt`），随后副本重跑回到 7/0/0
- 共享工作树未被施加变异的核对结果：变异只在 `/private/tmp/study-mut-b2`；收尾 `cmp` 与 `study` 内文件 SAME
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：
  ① 只跑 `-Dtest=SecurityChainRedisIT`，study 默认单测与并行 WIP 未纳入，不能读成整仓全绿；
  ② `AccessDenieEventHandle` 仍未被任何用例触发（403/401 分别由 `GlobalExceptionHandler`、认证入口收场），按方案列为范围外；
  ③ 未验证过期 token（`token.expire-time` 生效后的 `ExpiredJwtException` 分支）——它和伪造签名共用同一 catch，但没独立用例；
  ④ 恢复后通过只覆盖本 IT 范围，页面/真机：不涉及（无 UI）
- 脱敏位置与保留范围：不含真实凭据 —— 容器口令随机、只经环境变量传入，日志与仓库里都没有它；
  `token.secret` 是测试属性里写死的假值（`it-only-testing-secret-not-a-real-one-…`），伪造 token 用的密钥同理

## 验收结论

- 目标用例基线通过 → 目标行为改错后断言失败 → 恢复后重跑通过：**成立**（这一列是评审指出的缺口，本次补齐）
- 实际交付版本与本证据一致：**是**（散列见 `input-sha256.txt`，三条同批同次运行）
- 自动化验收：`bash study/scripts/test-security-redis.sh -o` 7/7
- 页面/真机回归：不涉及（纯后端安全链）
- 未完成项及下一步：伪造签名时"响应被写两段 JSON"是产品缺陷，登记为 bugfix.md BF-023，
  对应用例 `forgedSignatureWritesResponseTwice` 当前**按观察到的错行为**断言，修好后会红
