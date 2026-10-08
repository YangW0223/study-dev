# BACK-API-CONTRACT / bf046-shrink：修掉三条漂移，并补上守卫自己的一个洞

日期：2026-10-08。承接同目录 `20261008T114559+0800/`（守卫初版 + M1..M4）。
本批做两件事：**把 BF-046 里能自证的三条改掉**，以及**发现并补上"基线只能缩"这条判据自己的漏洞**。

## 一、三条漂移的处置

| 条目 | 处置 | 依据 |
| --- | --- | --- |
| `PUT /sys_user/pwd/` 尾斜杠 | **已改**成 `/sys_user/pwd`（`src/api/admin/user.ts`） | 见下面"尾斜杠的定法" |
| `GET /sys_file/urls/{ids}` | **已删函数** `getSysFileUrlMap` | 全仓 0 调用（`grep` 覆盖 `src` 与 `tests`，且无命名空间导入） |
| `GET /sys_msg/{id}` | **已删函数** `getSysMsgInfo` | 同上；契约里 `/sys_msg/{msgIds}` 只有 DELETE |
| `POST /admin/register/user` | **未动，留基线** | 端点确实不存在；调用处 `views/login/component/register.vue:130`，但该页当前不可达（见下） |

### 尾斜杠的定法（不需要凭据，补上一轮的空白）

上一轮我写"404 这一步没定死，因为不带凭据一律 401"。这轮换个对照就定死了 —— **拿白名单接口和一条瞎写的路径比**：

```
POST /sys_user/username_login    → 400 {"code":1,"msg":"用户不能为空,滑块验证码不能为空,…"}   ← 走到控制器
POST /sys_user/username_login/   → 401 {"code":1,"msg":"权限不足"}
POST /sys_user/username_login_x  → 401 {"code":1,"msg":"权限不足"}                            ← 不存在的路径
```

带尾斜杠的与**不存在的路径行为完全一致**：白名单是按精确 pattern 匹配的，斜杠一变就不在放行名单里，落到 `anyRequest().authenticated()` 直接 401，根本进不了路由。所以 `PUT /sys_user/pwd/` 无论带不带 token 都到不了处理器（带 token 时是 404）。这条从"高置信度推断"升级成"实测"。

### 注册页可达性（`sys_menu_info` 实测）

back 的动态路由是**按后端下发的 `menu_path` 去 `import.meta.glob('../views/**')` 里匹配组件**（`src/router/back-end.ts:82`）。查 dev 库 `sys_menu_info`：96 行（button 74 / menu 19 / directory 3，52 行有 `menu_path`），**没有任何一行能匹配到 `login/component/register`**；`src` 里也没有任何组件 import 该文件。所以现状是"死页面 + 死接口"。
**没删它**：删一个后台注册页属产品决定（要不要留这个入口），等拍。

## 二、守卫自己的洞（本批真正的收获）

改完码后**先不动测试**跑了一遍，预期"基线只能缩"会点名那三条已消失的漂移 —— 结果 **19 条全绿**。原因：那条判据只检查"条目是否仍不匹配契约"，没检查"条目是否还有调用点"。删掉死代码后，式子既不在契约里、也没人再发它，于是永远"仍然对不上"、永远不红，**基线变成永久豁免** —— 正是这条判据本来要防的事。

补上第二半：`KNOWN_DRIFT` 每条必须仍能在一份真实调用点清单里找到（`method + url` 对得上），否则红。补完后同一场景立刻点名三条（`put /sys_user/pwd/`、`get /sys_file/urls/*`、`get /sys_msg/*`），清基线后转绿。

## 三、反向对照（本批两个）

基线与恢复态各 **19/19、rc=0**；变异只施加在隔离副本 `/tmp/mut/back`（`git archive HEAD` + 拷入本批四个改动文件；`node_modules` 与同级 `study` 挂软链 —— 契约快照是按 `cwd/../study` 解析的，第一次把软链放错层就出现"只数到 13 条"的假绿）。

| 变异 | 改了什么 | 红在 | rc |
| --- | --- | --- | --- |
| M6 | `src/api/admin/user.ts` 把尾斜杠**加回去** | 「每条 url+方法都能在后端契约或过滤器面上找到」 | 1 |
| M7 | 往 `KNOWN_DRIFT` 塞一条**已无调用点**的条目（`get /sys_msg/*`） | 「已知漂移基线今天必须仍然对不上…」新加的那半 | 1 |

## 四、读数与材料

- back 全量：`npm test` → **11 文件 / 73 条、0 失败**（本批不新增用例数，只在既有用例里加了一半判据）。
- `src/api` 里三条漂移的调用点已消失，`KNOWN_DRIFT` 从 4 条缩到 1 条。
- 材料：`logs/baseline.log`、`logs/M6.log`、`logs/M7.log`、`logs/restored.log` 与各 `.rc`；`mutants/M6.patch`、`mutants/M7.patch`（真实 `diff -u`）；输入身份见 [inputs.json](inputs.json)；`sha256.txt` 在最后一次改动后重算。
- 交付态（未提交）：`back/src/api/admin/user.ts`、`back/src/api/system/file.ts`、`back/src/api/system/msg.ts`、`back/tests/api/contract.spec.ts`。
