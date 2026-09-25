# B / drop-course-select-preauthorize

- 交付项：B（两端点真实安全链 Redis IT）
- 证据用途：实际交付
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 2026-09-25 23:22 +0800
- 关联方案：《三端自动化测试实施方案》第一批 B；测试文件 `study/study-biz/src/test/java/com/zongdiao/study/biz/it/security/SecurityChainRedisIT.java` + `study/scripts/test-security-redis.sh`
- 覆盖范围与不证明的内容：只证这两个端点在真实安全链上的收场（401/403/放行/会话失效）。**不证明**整个应用启动配置、其它 URL 的权限规则、也不证明落库；`AccessDenieEventHandle` 未被触发，按方案要求列为范围外（403 实际由 `GlobalExceptionHandler.handleAccessDeniedException` 收成 `{"code":1,"msg":"权限不足"}`）。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / 工作树 | `study`（HEAD `cc62ad4` + 并行会话未提交的锁/RedisService WIP —— 副本按 README 要求整体 rsync，含该 WIP，未回提） |
| 隔离副本 | `/tmp/study-mut-b`（48MB，`rsync -a --exclude .git`，含 target/ 与并行 WIP），未共享工作树施加变异 |
| 输入散列 | 见 `input-sha256.txt`（控制器、三个测试类、脚本） |
| 工具链 | JDK 21、Maven（-o 离线复用本地缓存）、redis:7 容器（`--rm`、随机 127.0.0.1 端口、关持久化，退出即删） |
| Redis 参数 | 由 `scripts/test-security-redis.sh` 导出 `STUDY_TEST_REDIS_HOST/PORT`；IT 缺变量时抛 IllegalStateException，不静默跳过 |

## 三次运行

| 阶段 | 命令（cwd） | 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `bash scripts/test-security-redis.sh -o`（原工作区，变异前） | Tests run: 5, Failures: 0 → BUILD SUCCESS | `logs/baseline.log` |
| 变异后 | 同上（副本 `/tmp/study-mut-b`） | Tests run: 5, **Failures: 1** → BUILD FAILURE；`studentTokenOnAdminEndpointIsForbidden: Status expected:<403> but was:<200>` | `logs/mutant.log`、`mutant.txt` |
| 恢复后 | 副本内 `cp` 回原文件 + `cmp` 通过（RESTORE-OK）；原工作区文件全程未改动 | 与基线同一实现 | `input-sha256.txt` |

- 变异内容：删掉 `CourseInfoController.getCourseSelect` 上的 `@PreAuthorize("hasAuthority('knowledge_view')")`（**只动方法鉴权，URL 规则保持不变**）
- 预期捕获它的用例：学员 token 打 `/course/select` 必须 403 且不进业务层
- 排除假红：变异后其余 4 条仍通过（用例数不变、非零用例、无编译/上下文失败），红的那条正是目标断言

## 验收结论

- 基线通过 → 去掉鉴权后目标断言失败 → 恢复原字节：**成立**
- 自动化验收：B 绿（5/5）。默认 `mvn test` 不捡 `*IT` 依据 surefire 默认 includes（`*Test`/`Test*`/`*Tests`/`*TestCase`），本轮未额外实跑默认单测去证明该点
- 页面/真机回归：不涉及（无 UI）
