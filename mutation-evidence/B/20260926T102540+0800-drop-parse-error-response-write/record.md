# B-3 / drop-parse-error-response-write（401 收场形状，关联 BF-023）

- 交付项：B（两端点真实安全链 Redis IT）
- 证据用途：实际交付（新场景的**第二条**用例：token 解析异常时"由谁写响应、写了几段"）
- 执行者、日期、时间及时区：Qoder 会话（weapp e2e 测试体系）· 归档 2026-09-26 10:25 +0800
- 关联方案、BF 或契约变更：《三端自动化测试实施方案》第一批 B（方案原文即要求"无 token / 缓存失效与错误签名分开测"，
  并提示"token 解析错误也可能直接写响应"）；产品缺陷登记为 `study-dev/bugfix.md` **BF-023**
- 覆盖范围与不证明的内容：只证伪造签名请求的**响应形状**目前是两段拼接 JSON（按观察到的错行为断言）。
  **不证明**这是期望行为；也不证明真实容器（dev/prod 用 Undertow，非 Tomcat）下缓冲区行为一致（见"缺口"③）。

## 输入与环境

与同批 `20260926T102512+0800-bypass-signature-verify` 一致：`study` HEAD `cb620bb` + 未提交的 IT 改动，
副本 `rsync -a --delete --exclude .git study/ /tmp/study-mut-b2`（51MB，含 `target/` 与并行 WIP），
JDK 21.0.12 / Maven 3.9.16 `-o` / surefire 3.5.4 / Docker 29.7.2 / 独立 `redis:7` 容器。散列见 `input-sha256.txt`。

## 三次运行

| 阶段 | 精确命令与目录 | 退出码 / 实际用例数 | 报告与日志 |
| --- | --- | --- | --- |
| 基线（共享工作树，未变异） | `bash scripts/test-security-redis.sh -o`（cwd=`study`） | 0；7 / 0 / 0 | `logs/baseline-worktree.log`（10:22:49） |
| 基线（隔离副本，未变异） | 同命令（cwd=`/tmp/study-mut-b2`） | 0；7 / 0 / 0 | `logs/baseline.log`（10:25:12） |
| 变异后 | `python3 /tmp/mutate_b.py drop-parse-error-response-write` → 同命令同目录 | 1；7 / **Failures 1** / Errors 0 | `logs/mutant.log`（10:25:48）、`mutation.patch`、`mutant.txt` |
| 恢复后 | `cp` 回原字节 → `cmp` 退出码 0 → 同命令同目录 | 0；7 / 0 / 0 | `logs/restored.log`（10:25:56）、`restored.txt`、`start-cmp.txt` |

- 变异内容：删掉 `TokenService.getUserInfo` 异常分支里的 `ResponseUtil.renderString(response, UNAUTHORIZED, R.failed(errorMsg))`
  ——即"解析失败不再自己写响应，交给认证入口写"，正好是 BF-023 的一种修法
- 预期捕获它的用例 / 断言：`forgedSignatureWritesResponseTwice` 的 `assertEquals(2, documents.size())`
- 实际失败断言与日志位置：`伪造签名时响应被写的段数变了（BF-023）：{"code":1,"data":null,"msg":"权限不足"} expected: <2> but was: <1>`
- 排除假红的证据：变异后其余 6 条照常通过（含"伪造签名必须 401 且不进业务层"那条，删掉这次写出并不影响安全结论，
  说明两段拼接**只**由这条形状断言盯着）；Tests run 仍为 7
- 原字节恢复：`cp` + `cmp` 通过，副本重跑 7/0/0
- 共享工作树未被施加变异的核对结果：变异只在 `/private/tmp/study-mut-b2`，收尾 `cmp` SAME
- 既有失败、跳过、数据不足、覆盖缺口和证据缺口：
  ① 本条是**特征测试（characteristic test）**：现在断的是缺陷行为，BF-023 修好后它会红，用来提醒把 2 改成 1 并关掉条目；
  ② 基线本身全绿不等于没问题——缺陷就藏在绿的那次运行里，靠日志正文（两段 JSON）才能看出；
  ③ MockMvc 的 `MockHttpServletResponse` 永不真正 flush，所以"两段"是**写两次**的直接证据，但真实容器是否因缓冲提交而只送出第一段，
  未在本机用真实容器（Undertow）/网关验证（要验证需起 `study-biz` 实际服务并 curl 一个伪造 token）；
  ④ 页面/真机：不涉及
- 脱敏位置与保留范围：日志含 JWT 库抛出的原文 msg（`JWT signature does not match …`），不含密钥值与真实手机号；
  这本身就是 BF-023 记的第二个问题（异常原文回给客户端）

## 验收结论

- 基线通过 → 变异后形状断言失败 → 恢复后重跑通过：**成立**
- 实际交付版本与本证据一致：**是**
- 自动化验收：`bash study/scripts/test-security-redis.sh -o` 7/7
- 未完成项及下一步：BF-023 待修（收场只留认证入口一段、异常原文只进日志不进响应）；
  修好时把 `forgedSignatureWritesResponseTwice` 的 2 改 1 并删掉 msg 前缀断言，另起一份归档
