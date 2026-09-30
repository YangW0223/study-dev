# STUDY-STRATEGY-S2 独立复核（2026-09-30）

结论：当前短信补测代码和五个变异结果通过独立复跑；原交付归档仍有输入身份、存活变异材料及文档一致性问题，见下文。未修改、暂存或提交原仓库文件，未重启后端、未探测 AI 上游。

## 输入与执行范围

- 原仓库：`/Users/yang/Desktop/Projects/emab/study`，HEAD `4012ccc4d352087fd49797fa1269ae924192e199`。本次相关 WIP 仅 `SendSmsMsgStrategyServiceImplTest.java`；另有不相关的未跟踪运行日志。精确状态、工具链与各模块 POM 散列在 `inputs.json`，测试 WIP 在 `delivery.patch`。
- 生产源码 SHA-256：`d810522a89a86034c008a4259d86e6c036785f33abd61fbd6965d256ee264e71`，复核前后相同，原仓库生产目录无 git diff。
- 当前测试 SHA-256：`1125f5a7468d42d35eaac5e5b8e328994ded84da6fac804ee5378e22762d966a`，复核前后相同。
- 旧两条测试取自上述 HEAD，SHA-256：`6e8d3d8752570a365cc4526bbc75ffc63be33d215bff8f1d408ecb508b55ffa9`。
- 新隔离副本：`/private/tmp/study-s2-review.j1Z0MG/study`。只在副本施加变异，应用原 FIXED 归档中的五份真实 unified diff，严格核对 hunk 与源文件。脚本见 `reproduce.py`（保留实际执行时的路径），每轮从原字节施加变异，运行后恢复；finally 再恢复生产和测试文件。
- 环境：macOS 26.7.1 arm64、Temurin Java 21.0.12+8-LTS、Maven 3.9.16。全程 Maven `-o`；没有发送真实短信，没有调用 AI 上游。旧 DNS 用例实际执行了 SDK 异常路径，因此不能把整类写成“不依赖网络”。
- 定向命令：`mvn -o -B -pl study-biz -am test -Dtest=SendSmsMsgStrategyServiceImplTest -Dsurefire.failIfNoSpecifiedTests=false`。
- 全量命令：`mvn -o -B -pl study-biz -am test`（默认单测/Web 测试，不含依赖 Docker 的独立 IT 脚本）。
- 最初在沙箱内运行时 Mockito 无法 self-attach，6 条均为初始化 Errors，未进入断言；见 `logs/baseline.log`。经自动审批后在同一隔离副本以原命令复跑，正常初始化并全部通过，见 `logs/baseline-retry.log`。环境失败不算测试或变异通过。

## 独立复跑结果

| 阶段 | 退出码 | Tests / Failures / Errors / Skipped | 日志 |
| --- | --- | --- | --- |
| 当前测试基线 | 0 | 6 / 0 / 0 / 0 | `logs/baseline-retry.log` |
| S2：删除业务失败状态赋值 | 1 | 6 / 1 / 0 / 0 | `logs/mutant-S2.log` |
| S2b：无条件写 Redis | 1 | 6 / 1 / 0 / 0 | `logs/mutant-S2b.log` |
| S2c：判定改为大小写敏感 | 1 | 6 / 1 / 0 / 0 | `logs/mutant-S2c.log` |
| S2d：删除成功腿的 Redis 写入 | 1 | 6 / 3 / 0 / 0 | `logs/mutant-S2d.log` |
| S2e：TTL 乘 6 | 1 | 6 / 2 / 0 / 0 | `logs/mutant-S2e.log` |
| 旧两条测试基线 | 0 | 2 / 0 / 0 / 0 | `logs/old-baseline.log` |
| 旧两条测试 + 同一个 S2b 变异 | 0 | 2 / 0 / 0 / 0 | `logs/old-S2b-survived.log` |
| 恢复生产与当前测试，全量 | 0 | 232 / 0 / 0 / 0 | `logs/restored-full-suite.log` |

五个变异均因目标行为断言失败，没有编译失败、零用例或环境初始化错误；失败用例与读数逐项记录在 `results.json`。旧两条测试对 S2b 无判据，四条新增独立用例让总数由 228 增至 232，结论成立。

静态 mock 只替换 SDK builder 和客户端，真实 `sendMessage`、请求组装、`thenApplyAsync` 与 `exceptionally` 链均执行。Redis 抛错用例实际尝试一次写入，再返回 FAIL，覆盖了响应处理异常的传播关系。该结果证明单测分支逻辑，不证明真实网关、真实 Redis 或页面/真机链路。

## 原交付材料需要修正的问题

以下文件位于 `/Users/yang/Desktop/Projects/emab/study-dev/`，不是本复核所在的独立 study-dev worktree。

1. **P2：FIXED 归档中的测试输入散列与交付文件不符。** `mutation-evidence/STUDY-STRATEGY-S2-FIXED/20260930T200820+0800/record.md:15` 和 `sha256.txt:2` 记录 `dbc03c9e…`，当前原仓库与原隔离副本都是 `1125f5a7…`。javadoc 变化仍需记录新旧散列及对应阶段；原归档还缺能取回这笔测试 WIP 的 patch/提交标识。应补最终散列与可恢复测试输入，不能仅用“逻辑未变”代替字节身份。本复核为当前字节补留了 `delivery.patch`、散列和实际复跑证据。
2. **P2：旧 S2b 存活归档的 patch 是伪代码。** `mutation-evidence/STUDY-STRATEGY-S2B-SURVIVAL/20260930T200342+0800/S2b-redis-set-hoisted-out-of-if.patch` 包含 `@@ 响应处理 @@` 与 `log; key;`，不是实际源码 unified diff；该目录也只有 mutant 日志，没有基线/恢复证据和输入散列。实际存活结论已由本次复核确认，但原材料不满足 README 最小归档要求，应补真实变异 diff 和输入/基线/恢复材料。本复核留存了真实 S2b patch、旧测试 git ref、散列、基线和恢复后的全量日志。
3. **P3：日志说明与实际文件不一致。** FIXED `record.md:61` 称最初编译失败日志未留档，但 `logs/mutant-S2e-ttl-thirty-minutes.log` 实际存在，且包含 `COMPILATION ERROR`。该目录实际有 10 份日志，用户说明中的“7 份”也不符。应明确将该日志标为无效尝试、排除在五次有效杀死之外，保留历史事实即可。`record.md:53` 的 S2d 逐字读数也不对：成功写入用例失败于 `Wanted but not invoked`，不是 TTL 的 `expected: <5>`。
4. **P3：§6 留着与新增测试冲突的范围说明。** `三端自动化测试实施方案.md:399–400` 仍写“只动了一个测试类的注释”“不新增覆盖面”，但同节 `:389–392` 已登记四条新增用例和覆盖面。应把前两句明确限定为最初补账批次，并为 20:14 补测说明仅改测试、产品/API/前端理解不变。
5. **P3：新增证据引用的相对路径错了一层。** 方案 `:385`、`:391` 的 `../mutation-evidence/` 应为 `mutation-evidence/`；两个新 record 位于时间戳子目录，指向同级证据族应使用 `../../STUDY-STRATEGY…/`，不能用 `../STUDY-STRATEGY…/`。建议改为可点击的 Markdown 链接并核对落点。

## 保存与范围

- 本复核留存 10 份日志（含初始环境失败）、五份变异 patch、一份测试交付 patch、`inputs.json`、`results.json` 和实际执行脚本。日志中的 Spring 随机口令与测试 JWT 按 README 定点脱敏，归零自检无命中；未归档真实配置或密钥。
- 原生产源码和原测试文件散列前后不变，未动 `bugfix.md`，未执行 git add/commit/push。
- BF-040 不在此次短信复核范围；没有外发本地 key，未验证 AI 当前可用状态，也无法通过本次动作证实历史权限拒绝的具体内容。
