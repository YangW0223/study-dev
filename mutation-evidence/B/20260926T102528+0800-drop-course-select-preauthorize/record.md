# B-2 / drop-course-select-preauthorize（重跑，补恢复后重跑报告）

- 交付项：B（两端点真实安全链 Redis IT）
- 证据用途：实际交付（对 2026-09-25 23:20 那份归档的重跑：用例已从 5 条增至 7 条，并补 `logs/restored.log`）
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 归档 2026-09-26 10:25 +0800
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第一批 B；被本目录取代的旧归档
  `../20260925T232036+0800-drop-course-select-preauthorize`（已标 `SUPERSEDED.md`，保留不删）
- 覆盖范围与不证明的内容：只证 `/course/select` 上的方法级鉴权确实生效（学员 token 打后台端点必须 403 且不进业务层）。
  **不证明**其它端点的权限规则、URL 级放行清单、不落库、不涉及页面。

## 输入与环境

与同批 `20260926T102512+0800-bypass-signature-verify` 完全一致（同一次 rsync 副本、同一套工具链与独立 redis:7 容器）：

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty 状态 | `study` HEAD `cb620bb`；`SecurityChainRedisIT.java`（7 条用例）拍摄时未提交；并行会话 WIP 随副本带走、未回提 |
| 隔离副本 | `rsync -a --delete --exclude .git study/ /tmp/study-mut-b2`（51MB，含 `target/`） |
| 工具链 | JDK 21.0.12 Temurin、Maven 3.9.16 `-o`、surefire 3.5.4、Docker 29.7.2、`redis:7`（`--rm`、127.0.0.1 动态端口、关持久化、退出即删） |
| 输入散列 | 见 `input-sha256.txt`（`TokenService.java`、`CourseInfoController.java`、IT、脚本） |

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志 |
| --- | --- | --- | --- |
| 基线（共享工作树，未变异） | `bash scripts/test-security-redis.sh -o`（cwd=`study`） | 0；7 / 0 / 0 | `logs/baseline-worktree.log`（10:22:49） |
| 基线（隔离副本，未变异） | 同命令（cwd=`/tmp/study-mut-b2`） | 0；7 / 0 / 0 | `logs/baseline.log`（10:25:12） |
| 变异后 | `python3 /tmp/mutate_b.py drop-course-select-preauthorize` → 同命令同目录 | 1；7 / **Failures 1** / Errors 0 | `logs/mutant.log`（10:25:34）、`mutation.patch`、`mutant.txt` |
| 恢复后（**旧归档缺的就是这一段**） | `cp` 回原字节 → `cmp` 退出码 0 → 同命令同目录 | 0；7 / 0 / 0 | `logs/restored.log`（10:25:40）、`restored.txt`、`start-cmp.txt` |

- 变异内容：删掉 `CourseInfoController.getCourseSelect` 上的 `@PreAuthorize("hasAuthority('knowledge_view')")`
  （只动方法鉴权，URL 规则与其它 6 处 `@PreAuthorize` 保持不变）
- 预期捕获它的用例 / 断言：`studentTokenOnAdminEndpointIsForbidden` 的 `status().isForbidden()`
- 实际失败断言与日志位置：`Status expected:<403> but was:<200>`（第 191 行）；其余 6 条不受影响
- 排除假红的证据：Tests run 仍为 7，非零用例、无编译/上下文失败；旧归档里当时是 5 条中的 1 条红，本次是 7 条中的 1 条红，红点同一处
- 原字节恢复：`cp` + `cmp` 通过，副本重跑回到 7/0/0 —— 与基线**同一份日志形态**，不再只是"恢复字节"的口头结论
- 共享工作树未被施加变异的核对结果：变异只在 `/private/tmp/study-mut-b2`，收尾 `cmp` SAME
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：
  ① 只跑本 IT，不能读成整仓全绿；② 403 的收场路径（`GlobalExceptionHandler` 而非 `AccessDenieEventHandle`）
  由用例内注释钉住，属观察结论而非设计要求；③ 页面/真机：不涉及

## 验收结论

- 基线通过 → 去掉鉴权后目标断言失败 → **恢复后重跑通过**：成立（三项材料齐备）
- 实际交付版本与本证据一致：**是**
- 自动化验收：`bash study/scripts/test-security-redis.sh -o` 7/7
- 未完成项及下一步：同批另外两条（伪造签名被放行、响应写两段）见各自 record
