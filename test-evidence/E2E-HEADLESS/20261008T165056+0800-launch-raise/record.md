# B2 收尾实测：`automator.launch` 会不会把**已最小化**的项目窗口弹回屏上

结论（实测，2026-10-08 16:50:56 起，采样每 1.5s）：**会，而且分两步弹。**
这条此前只是我写正对照脚本时给的**理由**（"所以测量脚本只 connect 不 launch"），没有实测过 —— 今天补上，并且它比我以为的更吵。

## 时间线

| 时刻 | 读数 | 画面 |
| --- | --- | --- |
| 起点（launch 前） | 屏上只有 Qoder 窗口，**没有开发者工具窗口**（前一张 `pre.png` 已人工核对：纯桌面 = 前提成立） | [frames/01-launch-0s-minimized.jpg](frames/01-launch-0s-minimized.jpg) |
| +3.9s | 弹回来的是**项目列表窗口**（「小程序 项目、最近小程序」两张卡片），不是编辑窗 | [frames/02-launch-4s-project-list-popped.jpg](frames/02-launch-4s-project-list-popped.jpg) |
| +9.6s → +11.5s | **项目编辑窗取消最小化并盖到最前**（模拟器首页可见，Qoder 被压到后面）；IDE 同时弹出两条提示：「小程序的自动化测试接口已开启，端口是自动化测试端口 50106」「工具的自动化端口已开启，命令行和 HTTP 均可调用工具。」 | [frames/03-launch-11s-editor-back.jpg](frames/03-launch-11s-editor-back.jpg) |
| +13.5s | `launch` 返回「已连上」 | — |
| 连上后 +3.0s | 编辑窗仍在最前 | [frames/04-connected-3s-editor-front.jpg](frames/04-connected-3s-editor-front.jpg) |
| `disconnect` + `cli close` 后 +2.4s | IDE 自己弹出一条提示：**「CLI/HTTP 调用正在关闭项目，3 秒后将自动关闭，是否阻止？」**（按钮 取消 / 阻止） | [frames/05](frames/05-after-close-countdown-dialog.jpg)、[06 放大件](frames/06-dialog-cli-close-countdown.png) |
| 约 1.5 分钟后 | 编辑窗已关，**项目列表窗口仍留在屏上** | [frames/07-later-project-list-remains.jpg](frames/07-later-project-list-remains.jpg) |

## 判读

1. **B2 的"最小化"只在轮内有效。** 每发起一次 `automator.launch` 就被弹回来一次：默认 / `--gate` 一轮一次 launch（弹一次），`--strict` 逐场景隔离是 **23 次**。
2. **这不改变任何判据。** 最小化状态下定时器读数、`mp.screenshot`、`evaluate` 已实测正常（见 [../20261008T134500+0800-minimized-control/record.md](../20261008T134500+0800-minimized-control/record.md)），弹回前台同样不影响结果 —— 代价只有"屏幕被抢"这一项，是操作体验问题不是测试正确性问题。
3. **顺带解释了长期挂着的一条观察**：`cli close` 不是同步关窗，而是**"3 秒后自动关闭、可阻止"的异步通知**。此前 3 次遇到「close 后端口仍被 IDE 持有 / 第二次 close + 5s 才释放」，现在看就是这条倒计时加上关窗本身耗时，不是 CLI 调用失败。harness 现在的 settle + 轮询确认方向是对的；`cli close` 的返回行（`✔ close`）不能作为"窗口已关"的凭据。
4. 小读数：`cli close --project` 只关**项目编辑窗**，**项目列表窗口**会留在屏上 ⇒ "准无头"不等于屏上什么都没有。

## 方法上的两条自记

- 我在脚本注释里把「PNG 字节数」当成一条可机读的"窗口在不在屏上"曲线（有窗 ≈11.4MB / 纯桌面 ≈20.8MB）。**这条想当然错了**：起点那张 11.2MB 是因为 Qoder 聊天窗在屏上，而 16:49 那张 20.8MB 是所有窗口都不在。字节数量的是"屏上窗口总面积/细节量"，不是"IDE 窗口在不在"。判读因此**全部以人工看图为准**，曲线只当辅助。
- 第一次跑（[timeline-first-run-VOID.log](timeline-first-run-VOID.log)）给了 75s 固定倒计时让人手动最小化，结果起跳前那张图里窗口还在屏上 ⇒ **前提没成立，整轮作废**。教训：这种需要人配合的测量不能靠固定倒计时，得拆成"我先开窗 → 你最小化 → 我抓图核对前提 → 再测量"。本次就是这么重跑的。

## 对方案一（端口记账 + connect-or-launch）的影响：动机部分恢复，仍建议不做

- 我此前判它"不做"的理由是"动机八成是躲 launch/关窗抖动，而用户明确 IDE 不回应不用管"。今天量完，它还有**一条没被否掉的动机**：**只有不 launch，才能整批期间不弹屏**。
- 但代价没变：要加端口记账 + connect-or-launch 分支；而复用窗口带来的"上一轮注入残留"风险，正是步骤 1（观测 scope 冲突判别）为它铺的护栏 —— 护栏已经在，功能本身目前没人要。
- 建议维持不做。若哪天开始"批量无人值守跑 `--strict`、人同时在这台机器上干活"，按本记录起工，判据现成。

## 材料

- 时间线：[timeline-measure.log](timeline-measure.log)（有效轮）、[timeline-first-run-VOID.log](timeline-first-run-VOID.log)（作废轮）、[launch-cli-output.log](launch-cli-output.log)（CLI 自身的 `✔ IDE server has started, listening on http://127.0.0.1:56200` / `✔ close`）
- 脚本：[scripts/](scripts/) 三份（开窗协调 `open-window.mjs`、有效测量 `measure.mjs`、作废的第一版 `launch-raise.mjs`）
- 图：`frames/` 是降采样入库件；原始全屏图（11–20MB/张）留在 `/tmp/b2/`，散列见 [frames-sha256.txt](frames-sha256.txt) —— `/tmp` 会被清，所以入库的是降采样件，判读所需信息（谁在屏上、按钮文案）都在降采样件里可读。
- 屏幕原生分辨率 5120×3414（2× 缩放），第一次按 1000px 预览图反推裁剪坐标时算错过一次，第二次按 5.12 倍还原才裁到对话框。
- **图里有没有敏感内容**：7 张入库帧逐张人工看过 —— 画面只有桌面壁纸、Qoder 聊天窗（本会话文字，不含凭据）、开发者工具界面与 IDE 提示（自动化端口号 50106 是本机临时端口，不是凭据）。没有手机号、token、密码或后端密钥入镜。
