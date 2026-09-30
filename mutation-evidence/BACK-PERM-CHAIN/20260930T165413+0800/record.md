# BACK-PERM-CHAIN / back 权限链路 33 条用例的反向对照（12 个变异，**全杀**）

- 交付项：back 请求层之外的**权限链路**——全局前置守卫、用户信息 store、字典缓存 store、后端菜单树转路由、登录页 `signSuccess`、登录表单。
  对应提交 `8c7473f test(权限链路): 补 store/守卫/路由转换/登录全链路 33 条用例`，以及同日两笔工程化 `ef4256a`（husky pre-commit 跑全量单测）、`12e3698`（vitest coverage 只作盲区盘点）。
- 证据用途：**实际交付版本**。这批用例 09-30 上午就进仓库了，但既没在《三端自动化测试实施方案.md》§6 记交付条目，也没有反向对照归档；按 `AGENTS.md:144`「源码/测试文件存在不代表已验收」和方案 `:77`「不以文件存在、用例很多验收」，本目录补上这笔验收。
- 执行者、时间及时区：Qoder agent，2026-09-30 16:54–17:05 +0800
- 覆盖范围：只证明 **node + jsdom 层**的守卫拦截/回流、token 与用户详情写入时机、字典缓存键规则、菜单树→路由配置转换、登录页无权限收场、必填校验拦截与事件上抛。
  **不证明**：真实浏览器下的登录页观感、后端是否真的接受这些请求、back 的页面级回归（`bugfix.md:1696` 记「back 没有页面自动化」）。DEV-1（BF-016 浏览器离线复测）不属本证据范围，仍待做。

## 输入与环境

| 项 | 实际值 |
| --- | --- |
| 仓库 / HEAD / dirty | `back` HEAD `12e3698b1c1f4fca3ab1c1eaf098f4ed8f35a462`，`git status --porcelain` **空**（无 WIP，本证据即交付版本本体） |
| 运行时 | node v24.19.0，vitest 2.1.9，jsdom 26.1.0，`package-lock.json` SHA-256 `5fc33911…2ed7a7` |
| 被测源码 / 用例散列 | 见 `inputs.txt`（6 个源码文件 + 6 个 spec + `vitest.config.mts` + `tests/setup.ts`） |
| 隔离副本 | `rsync` 当前工作树到 `/tmp/back-perm-mut/back`，排除 `node_modules/.git/coverage/dist/build`，`node_modules` 以符号链接共享；**变异只落在副本源码上** |
| 命令 | `node node_modules/vitest/vitest.mjs run <spec…>`，cwd 为副本目录（配置与别名 `/@` 同真实仓库） |

用例构成（与提交信息里的「33 条」对齐）：`tests/router/guard.spec.ts` 6 + `tests/router/routes.spec.ts` 13 +
`tests/stores/user-info.spec.ts` 5 + `tests/stores/dict.spec.ts` 3 = 27（第一批基线），
`tests/views/login/index.spec.ts` 2 + `tests/views/login/password.spec.ts` 4 = 6（第二批基线），合计 **33**。
`tests/utils/request.spec.ts`、`tests/views/course/question/form.spec.ts`、`tests/views/form-validation/el-form-validate.spec.ts` 属既有 A-1/A-2/BF-018 批次，见 `../A-1`、`../A-2`。

## 三次运行

| 阶段 | 命令范围 | 退出码 / 数量 | 日志 |
| --- | --- | --- | --- |
| 基线（4 个 store/router spec） | `run guard routes user-info dict` | 0 / **27 passed (27)** | `logs/baseline.log` |
| 基线（2 个登录视图 spec） | `run login/index login/password` | 0 / **6 passed (6)** | `logs/baseline-loginviews.log` |
| 变异后 ×12 | 同上，按族跑对应范围 | 全部 exit=1，见下表 | `logs/mutant-<名>.log` |
| 恢复（2 个登录视图 spec） | 同上 | 0 / 6 passed (6) | `logs/restored-loginviews.log` |
| **恢复（全量 9 spec）** | `run`（无参数） | 0 / **54 passed (54)**，9 个文件全绿 | `logs/restored-full-suite.log` |

## 十二个变异与各自咬到的用例

| 变异 | 文件与改动 | 红了谁 | 逐字读数（首条） |
| --- | --- | --- | --- |
| M1 | `src/router/index.ts` 未登录分支摘掉 `Session.clear()` | 守卫 > 访问受控路由：拦到登录页、清掉会话残留 | `expected 'junk' to be null` |
| M2 | 同上，已登录回流条件去掉 `\|\| path === "/"` | 守卫 > 访问根路径：同样送去首页 | `expected '/' to be '/home'` |
| M3 | `src/stores/user-info.ts` 登录失败把 `reject(e)` 换成 `resolve(null)` | store > 登录失败：原错误透传给调用方、不落 token | `promise resolved "null" instead of rejecting` |
| M4 | 同上，提示去掉 `\|\| "系统异常请联系管理员"` 兜底 | store > 登录失败且后端没给 msg 时兜底提示系统异常 | `expected 'undefined' to contain '系统异常'` |
| M5 | 同上，删除 `mittBus.emit("updateWatermark")` | store > setUserInfo 合并详情并广播一次水印刷新 | `expected [] to have a length of 1` |
| M6 | `src/stores/dict.ts` 删除 `if (!key) return` | dict store > 空 key 直接忽略，不写入缓存 | `expected [ { key: '', … } ] to have a length of +0 but got 1` |
| M7 | `src/router/back-end.ts` 歧义匹配返回首个而非 `false` | dynamicImport > 匹配结果不唯一时返回 false | `expected [Function a/dup.vue] to be false` |
| M8 | 同上，删除外链 `item.path = "/iframes/" + btoa(…)` | backEndComponent > 外链 + isIframe / 外链不带 isIframe（**2 条**） | `expected 'https://example.com/embed' to be '/iframes/aHR0cHM6…'` |
| M9 | `src/views/login/index.vue` 无权限分支摘掉 `Session.clear()` | 登录页 signSuccess > 判定无权限：提示后清会话，留在登录页 | `expected 'junk' to be null` |
| M10 | 同上，`if (isNoPower)` 反成 `if (!isNoPower)` | 登录页 signSuccess 两条（无权限 / 正常登录）**2 条** | `expected "spy" to be called 1 times, but got 0 times` |
| M11 | `src/views/login/component/password.vue` 摘掉必填校验拦截 | 登录表单 > 两项都空就点登录：被必填校验拦下，不 emit open-captcha | `expected [ [] ] to be undefined` |
| M12 | 同上，删除 `emit("sign-success")` | 登录页 2 条 + 登录表单 captchaSuccess 成功上抛（**3 条**） | `expected "spy" to be called 1 times, but got 0 times` |

**每个变异都只咬它该咬的那几条**：12 轮里红数依次 1/1/1/1/1/1/1/2/1/2/1/3，其余用例照常绿，
所以不存在「加载失败/编译失败/零用例」冒充杀死的情况（vitest 每轮都报 `Test Files … passed`+`Tests … failed` 的完整计数）。
红数的差异本身就是覆盖面信息：M10、M12 是跨族的收场分支，一条改动同时打掉登录页两条。

## 恢复与共享工作树核对

- 每个变异后 `cp` 回 `$RUN` 里的原字节并 `cmp`，12 轮全部 `restored-ok cmp`（见运行流水）。
- 收尾对 6 个被碰过的源码文件逐个 `cmp` 共享工作树 vs 原字节：`clean src/router/index.ts`、`clean src/router/back-end.ts`、
  `clean src/stores/user-info.ts`、`clean src/stores/dict.ts`、`clean src/views/login/index.vue`、`clean src/views/login/component/password.vue`；
  `git -C back status --porcelain` 仍为空 → **共享工作树未被施加变异**（`README.md:40` 那条这次是做到了，不再像 `FIX-BF024-2` 那样记原地变异的偏差）。
- 恢复态跑全量 54/54 绿，证明变异之间没有互相污染。

## 偏差（如实记）

1. **分两批跑**：第一批脚本只带 4 个 spec（27 条），第二批补登录视图 2 个 spec（6 条），所以基线/恢复各有两份日志；两批合起来才是提交信息里的 33 条。
2. `M*.patch` 是 `diff -u 原字节副本 变异副本` 的产物，**没有 `a/ b/` 前缀、路径是 basename**，不能直接 `git apply`；作为变异点记录用，精确改动以上表和本目录 `.patch` 互为印证。
3. M5/M6/M8/M11/M12 的变异形态是「整段删除」，`replacement` 为空串，diff 只显删除行。
4. 日志里有 jsdom 噪音 `[Vue warn]: Failed to resolve component: ele-User`（图标组件在该 spec 的环境里未注册）；它出现在红轮也出现在绿轮，不参与判定。
5. 覆盖率数字（`npm run test:coverage`：全仓 9.26% stmts / 55.93% branch / 15.36% funcs）是在**共享工作树只读**跑的，不涉及变异，仅作盲区盘点，见方案 §6。

## 验收结论

- 目标用例基线通过 → 把对应生产行为改错后目标断言失败 → 恢复后通过：**成立**（12/12 被杀）。
- 自动化验收：back 权限链路这 33 条现在满足方案 `:77`「每类测试至少证明一个真实错误能被捕获」，六个族各有反向对照。
- 页面/真机回归：**未做**。back 侧仍只有 DEV-1（BF-016 浏览器离线复测）这一格人工腿，本证据不代替它。
- 未完成项与下一步：`src/api/**` 21 个手写接口文件与 `src/components/upload/**` 仍是 0% 盲区，是否补由 `bugfix.md:900`（视频上传进度只有单测与编译验证）那条的实际风险决定，不为拉高 9.26% 而补。
