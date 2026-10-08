# FIX-E2E-REAP-BF041：整轮收尾回收 `cli auto` 子进程链（BF-041 修法落地）

交付内容：`isolation.mjs` 新增 `reapAutomationChildren`（只按本进程 pid 树逐层取后代、TERM→轮询→对幸存者 KILL）
与 `scheduleBoundedExit`（先让事件循环自己排空，兜底 10s 没退才按已算好的退出码硬退）；`run.mjs` 的正常与
失败收尾都改成「先回收、再有界退出」；`isolation.test.ts` 新增 11 条用例钉这两处。

对应账本：`bugfix.md` BF-041「IDE 失联后测试进程还可能不退出」。根因判读与两次现场登记在 2026-10-08
追加条；本目录补第三次现场（孤儿化的链）与修法的取证。**本条仍维持「待回归」**，理由见文末。

## 输入与环境

- 仓库：`weapp/`（独立 git 仓库），HEAD `f9b7a6e6c30ff565f3acb1bc4a25745201517386`；
  dirty：`M AGENTS.md M scripts/e2e/isolation.mjs M scripts/e2e/run.mjs M tests/scripts/e2e/isolation.test.ts`
  （AGENTS.md 是文档同步，不参与变异）。
- 定稿文件散列（SHA-256 全值 / 改前 `git show HEAD:` 前 16 位）：

  | 文件 | 定稿 | 改前 |
  | --- | --- | --- |
  | `scripts/e2e/isolation.mjs` | `4280b0ed8325b54ca1e7b86b83c4da194eb50af885319576797a82996f01c511` | `590f822fadc223ca` |
  | `scripts/e2e/run.mjs` | `337199241b36d71de15827c1c68dfc21ab54d36f23e60351a2afe11f39c4d16f` | `77e7530bdf7def46` |
  | `tests/scripts/e2e/isolation.test.ts` | `a59666c5611f39ac87e3806818fc5b74fd4fdff6a03456fbc69824341a7153c9` | `c81e7b697f110d58` |

  交付 diff 见 [delivery.patch](delivery.patch)（397 行，3 文件 / +345 −7）。
- 执行环境：macOS 26.7.1、Node v26.7.0、pnpm 12.5.1、vitest 4.1.11（声明 `^4.1.11`）、
  `pnpm-lock.yaml` 前 16 位 `58b4f027cd26bc9f`；IDE 2.01.2510290、基础库 3.17.3（真 IDE 轮次）。
- 隔离副本 `/tmp/mut/weapp-reap`：`git archive HEAD` 解出后覆盖三个交付文件，逐文件 `cmp` 与工作树一致；
  `node_modules` 软链共享工作树（同一份 lock）。变异只在这个副本里做。
- 共享工作树不施加变异：每条变异跑完 `cp` 回定稿并 `cmp`；脚本末尾再 `cmp` 工作树 ——
  最终一轮输出「隔离副本 = 定稿」「共享工作树未被本轮变异污染」。

## 基线

| 命令 | 位置 | 结果 | 日志 |
| --- | --- | --- | --- |
| `pnpm exec vitest run tests/scripts/e2e/isolation.test.ts` | 隔离副本（定稿字节） | **35 passed** | [logs/baseline.log](logs/baseline.log) `EXIT=0` |
| `pnpm test` | 共享工作树 | 52 文件 / **833 条**全通过 | 临时输出 `/tmp/mut/reap-full-test3.log`（不入库） |
| `pnpm typecheck` / `pnpm lint` | 共享工作树 | 均 `EXIT=0` | 同上 |

首版（34 条，`graceMs` 还是 5s）的基线在 [logs/first-pass/](logs/first-pass/)。

## 变异（定稿字节上 10 条；首轮 9 条跑在 5s 字节的存档在 `first-pass/`）

| # | 打回的缺陷（锚点） | 钉它的用例 | 实际 | rc |
| --- | --- | --- | --- | --- |
| R1 | 删掉 `for (const id of targets) signal(id, 'SIGTERM')` | TERM 两条 | 2 failed | 1 |
| R2 | 删掉 `for (const id of forced) signal(id, 'SIGKILL')` | 「SIGTERM 无效时升级 SIGKILL 并记进 forced」 | 1 failed | 1 |
| R3 | `walk(pid, 1)` → `walk('cli', 1)`（按进程名全局找） | 「只按本进程 pid 树逐层取后代，绝不按进程名全局找」 | **5 failed** | 1 |
| R4 | `scheduleBoundedExit` 的 `}, graceMs)` → `}, 0)` | 「只有超过兜底时限才硬退…」+ 默认时限那条 | 2 failed | 1 |
| R5 | 去掉 `timer.unref?.()` | 「兜底定时器是 unref 的…」 | 1 failed | 1 |
| R6 | 删掉 `if (targets.length === 0) return empty` 守卫 | 用例「没有后代时一个信号都不发」 | **存活**（35 passed） | 0 |
| R7 | 去掉枚举子进程的 try/catch | 「枚举失败时如实报 error，且不发任何信号」 | 1 failed | 1 |
| R8 | `reaped: targets.filter(…)` → `reaped: targets`（没退干净也算成功） | 「SIGKILL 也没救回来时如实记 remaining…」 | 1 failed | 1 |
| R9 | `signal()` 不再吞掉 `kill` 的异常 | 「发信号瞬间子进程已消失（kill 抛 ESRCH）时不崩…」 | 1 failed | 1 |
| R10 | 默认兜底时限 `10000` → `5000` | 「默认兜底时限是 10s（按实测排空 6.1s 留余量）…」 | 1 failed | 1 |

判读三条：

- **R6 是等价变异，不是盲区**：后代为空时 TERM/KILL 两个循环本来就不执行，删掉守卫行为逐字不变
  （首轮 R6b 补完用例后重跑仍存活）。钉住「不发信号」这个行为的是用例本身，不是这条早退语句；
  守卫留着只为把约定写进代码、省一轮无谓轮询。真正防误杀的是 R3。代码注释已按这个结论改口。
- **R8/R9 是首轮变异暴露出来的真盲区**：最初 8 条用例没钉「SIGKILL 也失败时 `remaining` 如实记账」
  和「发信号瞬间进程已消失（ESRCH）」，也就是 `run.mjs` 里「⚠ 仍有 N 个存活」与「不假装干净」两句
  没有来源。补两条用例后这两个变异才被杀。记在这里，不写成一次到位。
- **R3 的杀伤面从 3 条涨到 5 条**：新增的两条记账用例同样依赖「只走自己 pid 树」这个前提，
  改成按名字找时一起红 —— 这条是本次最关键的防护。

补记一笔自撞：把默认时限那条用例插进文件时，`Edit` 的 old_string 多吃掉了 unref 用例的 `it(` 开头行，
`pnpm test` 与 `pnpm typecheck` 当场各红一次（parse error / TS1128）。三层拦截按设计生效，改动已修回，
定稿字节上的基线与变异都是重跑后的数。

## 真进程对照（BF-041 故障形状，脚本存档 [scripts/reaper-probe-mechanism.mjs](scripts/reaper-probe-mechanism.mjs)）

### 一、健康 IDE 下 SDK 的子进程**不是常驻后代**（推翻了我原先的想象）

- [logs/probe-launch-noreap.log](logs/probe-launch-noreap.log)：`automator.launch` 连上后
  `pgrep -P` 看到本进程**后代数 0**；只 `disconnect()`（不 CLI 关窗、不碰子进程）后 3s 仍是 0；
  之后 node 在 **6.1s** 后自然退出（`exit 事件 code=0，距上一步 6144ms`）。
- [logs/field-sdk-child-exits.log](logs/field-sdk-child-exits.log)：直接 `spawn(cli, ['auto', …])`
  也一样，6s 内那条 CLI 自己退掉。
- ⇒ 结论修正：**正常路径下那条链交接完就退**，BF-041 的挂死是"IDE 半死时链不退"的间歇形态，
  不是每次都留。所以两轮正常 `--only=02` 里 `reapAutomationChildren` 回报 0 个后代是**符合事实的**，
  不是回收失效。
- ⇒ 但那条 6.1s 的实测排空时间成了设计输入：兜底时限若按我原先拍的 5s，
  **每一轮正常跑完都会误报「事件循环没排空」并提前硬退**。据此把默认 `graceMs` 定到 10s（≈1.6 倍余量），
  并用 R10 把它钉住 —— 这个数现在是量出来的，不是拍的。

### 二、机制级真 OS 进程对照（不靠 IDE，把 kill 分支量实）

- 第一轮 [logs/probe-mechanism-first.log](logs/probe-mechanism-first.log)：4 个真后代（2 bash + 2 孙 sleep）
  全被 TERM 收走、`forced: []` —— 因为我把 stubborn 写成 `trap "" TERM; exec sleep 300`，
  `exec` 换掉映像后 trap 就没了，**这轮没验到 KILL 升级**。
- 第二轮 [logs/probe-mechanism-real.log](logs/probe-mechanism-real.log)（去掉 `exec`，trap 生效并被子进程继承）：
  `reap 用时 2263ms ⇒ reaped:[36311,36313,36312,36314] forced:[36311,36313] remaining:[]` ——
  吞 TERM 的那对（bash + 它 `exec` 出来的 sleep）走了 SIGKILL 并如实记进 `forced`，
  普通那对 TERM 即退；回收后 `ps` 核对两条都已消失，**node 在 1ms 内自然退出**（`exit 事件 code=0，距回收判定 1ms`）。
- **不误杀的真进程证据**：脚本先在 shell 里起一个 `sleep 300` 当"另一会话"的诱饵（`ppid≠本进程`），
  它不在回收清单里（`诱饵在清单里吗：false`），回收后仍活着；由我自己按 pid 清掉。
- ⇒ kill 分支（TERM→轮询→KILL、`forced` 记账、只走自己 pid 树）在真实 OS 进程上量到了，
  不再只有注入假件的单测。

### 三、现场三：孤儿化的链（修法管不到的那一半，如实写清边界）

[logs/field-orphan-chain.log](logs/field-orphan-chain.log)：`launch-reap` 探针的
`automator.launch` 撞上一次真·180s 超时（IDE 侧间歇，属用户"不用管"那一类），探针退出后留下
`34202 /bin/bash …/cli auto --project …/weapp-dist --auto-port 64738`（`ppid=1`、`S`、`%CPU 0.0`）
和它的子进程 `34210 …/cli.js auto …`，**两条都不持有任何 TCP 端点**、64738 已不监听 ——
与现场一（挂 1h56m）、现场二（只剩两条 PIPE）同形，是第三次独立取样。
按 pid 精确清理后核对消失。
边界写在这里：**pid 树回收只在父进程还活着时有效**。node 被 kill / 崩溃时，链会被 launchd 收养，
我们的回收来不及跑 —— 那一半只能靠 `pre-push` 侧的外层超时兜，不属于本条修法范围（也不该改成按名字扫，
那正是会误伤别人会话的写法）。

## keepWindow（窗口复用）与回收的交互检查

批量实验约定 `E2E_KEEP_WINDOW=1` 只断传输不关窗。担心的是：收尾把 `cli auto` 链杀了会不会连窗口/端口一起带走？
两条实测都指向"不会"：轮 2 结束后 9420 仍由 **IDE 主进程**（`wechatweb` pid 32010）LISTEN，
而现场一/二/三三次画像一致 —— **那条链自身从不持有 TCP 端点**。
所以回收它不影响自动化端点；且 `keepWindow` 下一轮仍走自己的 `launch`（会重启小程序），不依赖上一轮的链活着。

## 真 IDE 验收（定稿字节，`pnpm e2e -- --only=02`，共享工作树）

开跑前取证统一为：`无 run.mjs` / `无 cli auto` / 端口空闲 / 产物哨兵 `weapp-dist/app.js` mtime
`2026-10-08 10:37:38`（三轮全程未变 ⇒ 并行 `dev:weapp` watch 没重写产物，读数没被构建漂移污染）。

- **轮 1（15:57:26）**：15 条断言通过、汇总与判定行完整、观察到自行退出。但我的 wrapper 在
  `echo "…EXIT=$RC，…"` 处被 bash 3.2 把紧跟的全角逗号字节算进变量名 → `unbound variable` 崩在最后，
  退出码与结束快照没落盘。**本轮只算"跑通"，计数以轮 2 为准**；事后手工补取证：`无 run.mjs` / `无 cli auto`，
  9420 由 IDE 主进程持有（已知形态：`cli close` 一次未必生效）。
- **轮 2（16:00:07，wrapper 修好）**：55s 完成、`EXIT=0`、**汇总行后 0s（一个 5s 轮询粒度内）自行退出**；
  结束后 3s 无 `run.mjs` / 无 `cli auto`；日志末尾 `===== 结果汇总 =====`、`合计 1：通过 1｜…`、
  `通过仅代表开发者工具模拟环境通过…` 三行齐全 ⇒ 兜底硬退没截掉 stdout；
  且**没有**「事件循环在 …ms 内没排空」那行 ⇒ 走的是自然排空。
- **轮 3（16:16:04，定稿字节 `graceMs=10000`）**：65s 完成、`EXIT=0`、**汇总行后 0s 自行退出**；
  结束后 3s `无 run.mjs` / `无 cli auto`，9420 由 IDE 主进程（pid 38594）持有 —— 与 keepWindow 交互检查一致；
  汇总 / `合计 1：通过 1｜…` / 「不替代真机回归」三行齐全，**没有**「事件循环在 10000ms 内没排空」那行。
  日志：[logs/ide-round3-only02.log](logs/ide-round3-only02.log) + 取证快照
  [logs/ide-round3-witness.log](logs/ide-round3-witness.log)。

三轮里回收都是空跑（无「已回收开发者工具自动化子进程 N 个」）。含义写清：
**正常轮次本来就不遗留子进程**，这三轮证明的是「改动没把正常收尾弄坏、也没提前硬退」；
kill 分支的有效性由上面「机制级真 OS 进程对照」给，不靠这三轮。

## 脱敏与归档自证

- [sha256.txt](sha256.txt)：86 个文件全量散列，`shasum -a 256 -c` 当场校验 **86 OK / 0 FAILED**。
- 手机号形状 `1[3-9][0-9]{9}`：**3 处命中，一处都不是号码** —— `sha256.txt` 第 67 行是摘要里的十六进制片段
  （`3a919204212172b5…`，属 `mutants/R9.patch` 的散列），另外两处是本节与 `inputs.json` 复述那段十六进制自身。
  证据日志、变异、脚本里 0 命中。
- 凭据词（`token|password|passwd|secret|authorization|bearer`，`-i`）：`logs/`、`mutants/`、`scripts/`、`delivery.patch` **0 命中**；
  唯一的字面出现在本节下面那句"列出被扫词"的描述里，不含任何真实值。
- `STUDENT_MOBILE=` 赋值形态 **0 命中**；`.env.e2e.local` 未进归档；账号一律写「学员 33 / 本地 E2E 账号别名」。
- 归档里的 pid、端口、路径、耗时、断言数都按原值保留 —— 这些是判据，不脱敏。

## 结论范围

- **实际交付**：是，**已提交**。`weapp` 仓 `75cacc6 fix(e2e): 收尾回收 cli auto 子进程链，正常路径让事件循环自己排空`
  （3 文件 +345 −7）与 `7b39dd2 docs(用例): 登记收尾兜底 10s 时限的依据，单测计数按重算改 52 文件 / 833 条`。
  提交后复核：`git diff f9b7a6e..75cacc6` 与本目录 `delivery.patch` **逐字节一致**（`cmp` OK），
  三个文件的散列仍与上表所列相同 ⇒ 本轮 pre-commit 的 lint-staged 没有改走字节
  （前两批 `FIX-E2E-OBSERVE-SCOPE` / `FIX-E2E-TIMER-CALIBRATION` 都补记过钩子造成的哈希漂移，这次没有）。
  提交前先把 `AGENTS.md`、`doc/test-cases.md` 手工过了一遍 prettier（钩子本来也会做），
  并把我在段落里误插的一次硬换行改回「一条要点一行」的文件惯例。
- **自动化**：单测 52 文件 / 833 条 + `pnpm lint` + `pnpm typecheck` 全绿；定稿字节 10 条变异 9 杀、
  1 条（R6）为等价变异。
- **真 IDE**：定向 `--only=02` 三轮均在汇总后自行退出、零残留、日志未被截断；故障形状（链常驻）
  只在 IDE 半死时出现，按需复现不了，故 kill 分支用真 OS 进程单独量。
- **仍未闭合**：真实"IDE 失联 + 链遗留"的自然复现没有第三次被本次修复现场救到（只有机制级证明），
  所以 **BF-041 维持「待回归」**；`--strict` 整轮（走"跑完但退出码非 0"那条路径）也还没在定稿字节上跑过。
- **真机**：不涉及（改的是 node 侧 harness 收尾路径，不进小程序产物）。
- **back / study**：不涉及（另有任务在跑）。
