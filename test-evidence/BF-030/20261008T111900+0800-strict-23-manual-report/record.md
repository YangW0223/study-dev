# BF-030 口径（收卷改手动）落地后的首个 23 场景 `--strict` 全绿：716 条

日期：2026-10-08（Asia/Shanghai），07:58 → 11:19。执行者：本会话。
不是变异实验；是**验收读数 + 一次测试滞后修复 + 一条环境声明检查的正反对照**。

## 结论

- **现口径的 strict 验收数 = 716 条**：`合计 23：通过 23｜失败 0｜数据不足 0｜有缺口 0 个场景｜断言 716 条`，退出码 0。
  窗口 10:59:03 → 11:19:04（约 20 分钟，逐场景隔离），导航族降级 0、会话恢复 0、启动重试 0、证据缺口 0。
  日志 [logs/strict-23-green-716-acceptance.log](logs/strict-23-green-716-acceptance.log)。
- **它取代 10-01 的 705**：2026-10-07 产品口径改成「收卷不自动跳报告、用户手动点「查看报告」」，跨口径的条数不能对账。
  716 − 705 = **+11，全部落在收卷相关的五个场景**（脚本对两份日志逐场景相减，不是手抄）：

  | 场景 | 705（旧口径） | 716（现口径） | 差 |
  | --- | --- | --- | --- |
  | 03-module-practice | 59 | 65 | +6 |
  | 15-module-offline | 72 | 74 | +2 |
  | 16-module-session-replaced | 41 | 42 | +1 |
  | 18-module-replaced-mid-group | 31 | 32 | +1 |
  | 19-module-replaced-with-next-group | 51 | 52 | +1 |

  多的这些就是 `expectNoAutoReportJump` 的 `ctx.pass`（15/16/18/19 各 1）与 03 的收卷三条 + 手动进报告。
- **03 连红两轮（622、651）的根因是测试滞后，不是产品也不是数据**：它的作答循环拿「路由跳到报告页」当收工信号，
  10-07 取消自动跳后没人改它，于是收卷那一刻报 `题目就绪不符：.exercise-question 实际 0`。
  失败现场截图证明页面正常停在逐题回顾态（`.exercise-answer` 在位、底部按钮已是「查看报告」）。
- **中途一版改法被自己撤回**：第一版把「每题题目就绪」这条**计数断言**换成了不计数的 `waitUntil(has(...))`，
  单跑也绿，但 03 从 59 掉到 44、整轮从 716 的应有位置掉到 695 —— 少测 20 条却在汇总里看不出来。
  已改回计数写法，并补一条 `实答题数 == 流推题数` 的守卫（没有它，循环提前收卷也会一路绿）。
  对照读数：[logs/only-03-green-44-uncounted-wait.log](logs/only-03-green-44-uncounted-wait.log)（撤回版）
  与 [logs/only-03-green-65-counted.log](logs/only-03-green-65-counted.log)（现行版）。

## 1. 五轮读数（分开记，不合并成"已验收"）

| 轮 | 时间窗 | 结果 | 用途 |
| --- | --- | --- | --- |
| 1 | 07:58–08:15 | 22/23、622 条、exit 1 | 不作数：24 红在用户主动失效的上游 key（受控注入），03 红在测试滞后 |
| 2 | 09:20–09:41 | 22/23、651 条、exit 1 | 不作数：AI 恢复后只剩 03 红；同轮出现 2 处截图证据缺口 |
| 3 | 09:52–10:10 | 23/23、695 条、exit 0 | **被本会话主动撤回**：03 少计 20 条（见上），跨场景对照时暴露 |
| 4 | 10:33–10:58 | 22/23、707 条、exit 1 | 不作数：01 红在通道卡死（`navigateBack` 与截图同窗口都 30s 超时），且发生在 180s launch 卡死 + 强制关窗之后的第一个场景；02 撞 BF-009 族形态由会话恢复救回（15 条绿） |
| 5 | 10:59–11:19 | **23/23、716 条、exit 0** | **验收轮** |

轮 4 里 `automator.launch` 真卡死一次（180 秒不返回），10-01 加的有界重试第一次在真故障上跑通：
关窗 → 重开 → 10:37:09 连上，汇总行如实打出「启动重试 1 次（重试后连上，断言未跳过）」，没有静默 heal。

## 2. 环境事实：3.17.4 已被微信下架，锁改 3.17.3

`weapp/project.config.json` 与产物目录那份从 09-30 起都写 `libVersion: 3.17.4`，但 IDE 实跑 3.17.3 —— 仓库那行**是惰性的**：

- `…/微信开发者工具/<账号>/WeappVendor/cfg.json`（2026-10-08 08:15 从服务器拉取）库清单最高 `3.17.3`，无 3.17.4；
- `WeappVendor/` 本机只有 `3.17.3.wxvpkg`；CDN `commlib/1652`（=3.17.3）206 可读，1653 / 1654 / 1657 全 404；
- 生效值在 IDE 自己的项目缓存 `…/WeappLocalData/localstorage_c344….json`（`hash_key_map_2.json` 里对应 `project2_/Users/…/weapp-dist`），
  其 `libVersion` 与 `originLibVersion` 都是 3.17.3。

⇒ 改任何仓库文件都拿不回 3.17.4；升 IDE 只会拿到 3.18.x，那是换环境不是换回锁值。本次把两处配置与文档锁统一到 **3.17.3**。

## 3. 新增校准项 `libversion` 的正反对照

契约（`scripts/e2e/calibrate.mjs` 第 6 项，纯函数 `compareLibVersion` 进 `pnpm test`）：产物 `project.config.json` 的 `libVersion`
必须等于实跑 `system.sdk`，不一致记 `degraded` → 进 `runGaps` → `--strict` 与 `--gate` 都拦（`report.mjs` 的 `mergeGateVerdict` 与
`summarizeRun` 两条出口都覆盖到）。

- 正向：[logs/calibration.json](logs/calibration.json) —— `libversion pass｜实际基础库 3.17.3，与 产物目录 project.config.json 声明一致`。
- 反向（把产物声明临时改回 3.17.4）：[logs/libversion-drift-probe.log](logs/libversion-drift-probe.log) ——
  `⚠ 校准[libversion] 实际基础库 3.17.3 ≠ 产物目录 project.config.json 声明的 3.17.4`，并进「前置步骤缺口」，探针跑完即恢复 3.17.3。

## 4. 本轮抓到但尚未处理的一条

轮 5 的通道并不干净：**5 次探活超时（20s）→ 关窗重开**才跑完全绿，而这类 heal 在汇总行上**一个字都没有**。
已补 `probeRetries` 计数（与 `launchRetries` 同口径：不记缺口，但必须显式打出）。
它是一次 print-only 改动，本轮没有再制造出探活失败来实测打印，下一次通道抖动时按汇总行对数。

## 5. 边界

- 真机未验（RV-12 / DEV-1 / RV-7 与 BF-040 真机腿仍在用户侧）。
- AI 账：`do_question_result_ai_advice` 每轮 +8（384 → 392 → 400），是收卷汇总异步生成，属套件吃自己 fixture 的既有形态；
  另外四张表全天停在 2 / 3 / 25 / 8，场景 24 命中缓存 `reused=true`。基线见
  [logs/ai-before-622.txt](logs/ai-before-622.txt) 与 [logs/ai-before-695.txt](logs/ai-before-695.txt)。
- 族计数容差维持每轮 5 条；本轮导航族降级 0，不构成为其收紧容差的样本。
- 本批只改 harness、场景脚本与文档；产品源码未动（03 的收卷行为变更在 10-07 那批）。
