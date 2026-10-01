# BF-042 判据在连续模块场景下的高频失败（发生率与归因）

- 日期：2026-10-01，Asia/Shanghai；工作目录 `../weapp`
- 环境：IDE `2.01.2510290`｜基础库 `3.17.4`｜automator `0.12.1`｜后端 dev / 2097｜学员 37｜`../weapp-dist` 自 08:47 未重建
- 输入与散列见 `inputs.json`；四项失败现场为 `14/15/16/18-*-result.json`

## 结论先说

BF-042 的判据（组末收卷**只点一次**、等页面自动落到本次报告、不补点）在**连续跑多个模块场景**时失败率极高：**12 次场景运行里 9 次失败（75%）**。失败原因不是判据写错，也不是产品少跳了一次点击 —— 现场显示是**业务代码自己发出的那次 `navigateTo(/subpackages/learn/pages/report/index)` 回调 `fail:navigateTo:fail timeout` 且页面真没换**，而 `POST /do_question_result` 已 200 / code=0 落账。

## 发生率

| 批次 | 命令 | 结果 |
| --- | --- | --- |
| r1 | `--only=14,15,16,18` | 14 ✓48、15 ✓72、**16 ✗**、**18 ✗** |
| r2 | 同上 | 14 ✓48、**15 ✗**、**16 ✗**、**18 ✗** |
| r3 | 同上 | **14 ✗、15 ✗、16 ✗、18 ✗**（0 条断言，全部开局即红在收卷段） |
| 对照 | `--only=14,16`（两项） | 14 ✓48、16 ✓41，全过 |
| 整轮 | `pnpm e2e:gate` | 同形状四项红；另见 `FIX-NAV-GAP/20261001T114316+0800/record.md` |

⇒ 不是均匀随机：**连续模块场景之间的连锁**。两项连跑没事，四项连跑 75% 失败，且越到后面越密（r3 全灭）。同一次运行里进练习页的 `navigateTo(/exercise)` 也常是 `fail timeout` —— 会话在链路中途已 degraded。

## 现场（四项共同形状）

```
navigateTo /subpackages/learn/pages/report/index
  results=fail:navigateTo:fail timeout/complete:navigateTo:fail timeout
POST /do_question_result → 200 code=0 settled
```

`ctx.open/back` 的兜底与族降级只覆盖 **harness 自己发的**跳转；业务代码发出的导航没兜底、也没降级记录，于是这类失败以 `FAIL`（前端回归）的最重标签出现。这正是 `weapp/doc/test-cases.md` §4 在 09-28 记下的预警：「业务代码发出的导航既没兜底也没降级记录，这类红会以『前端回归』的标签出现」。

## 判定层变更（同日实施，登记见 §4）

`report.mjs` 新增 `businessNavigationFault`，三条判据同时成立才归因（宁可漏归不可误归）：① 失败消息点明预期落点（`预期含 <路由>`）；② 现场有一条指向该落点的**非 node 派发、非注入**业务导航，回调含 `fail timeout`；③ 已落定请求全部 2xx 且业务码 0。归因后 `--gate` 把它**计入导航族计数**而不是当回归失败；**结果标签不变**（仍 `FAIL`，`--strict` 照样退出 1）。

用本目录的四份真实现场离线验证：

```
14-module-stream-end        归族=true
15-module-offline           归族=false  ← 现场有 GET /module_question/1/study_grass → HTTP 0，拒绝归族
16-module-session-replaced  归族=true
18-module-replaced-mid-group 归族=true
```

15 那条正是"不许拿 IDE 抖动盖住后端/网络故障"的判据在起作用。用例 52 条（新增 12 条），六道变异逐个施加再恢复，`sha256` 核对一致：去掉非 2xx 检查、去掉注入排除、去掉派发排除、不要求 `fail timeout`、归族后仍报回归失败、归族不计入族计数 —— 每道都有用例变红。

## 这条变更不解决的事

业务 `navigateTo(/report)` 超时且页面真没换，在用户视角就是"练习没结束"。要么产品侧给这条跳转加兜底/重试（与 BF-030 的收场逻辑同一处：`ExerciseContainer` 的 `navigateToReport`），要么把判据改成「等不到就点一次查看报告并记降级」—— 那是**回到 BF-042 明确否掉的补点**，需要重新拍板。按 75% 的发生率，一轮里 3~4 项归族 + 2~3 条降级就会**超族容差（5）被拦**，这是有意的：豁免给偶发抖动，不给高频故障。真机是否复现仍未验（BF-009 的 RV-1 不复现不构成反证，真机不是 3.17.3/3.17.4 的 automator 会话）。
