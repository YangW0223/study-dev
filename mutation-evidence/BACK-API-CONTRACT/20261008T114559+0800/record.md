# BACK-API-CONTRACT：back 接口层契约守卫的反向对照

交付项：`back/tests/api/contract.spec.ts`（接口层 ↔ 后端契约对账）与 `back/tests/api/request-shape.spec.ts`（请求形状）。
关联登记：`../../bugfix.md` BF-046（守卫抓出的 4 条漂移）、BF-047（Node 26 让 back 整套件全红，与本交付无关但同期发现）。

## 结论

四个变异**全部被杀**，基线与恢复态各 **19/19 绿、退出码 0**。变异只施加在隔离副本 `/tmp/mut/back`（`git archive HEAD` 导出 + 拷入本次两个新 spec + `node_modules` 与同级 `study` 各挂软链），**共享工作树全程未被施加变异**。

| 变异 | 改了什么 | 预期咬住哪条 | 实际红在 | 退出码 |
| --- | --- | --- | --- | --- |
| M1 | `src/api/course/question.ts`：`/question/chapter_names` → `/question/chapterNames` | 契约对账（路径改名必须露出来） | 「每条 url+方法都能在后端契约或过滤器面上找到」+ 形状用例「下划线命名的集合端点原样发出」 | 1 |
| M2 | 同文件：分页的 `params,` → `data,` | 请求形状（条件放 body 就是错） | 「分页查询：GET + query 参数，body 必须空」 | 1 |
| M3 | 同文件：`publishQuestionInfo` 删掉 `method: "put"`（退化成 GET） | 两条都要咬 | 「每条 url+方法…」（GET /question/publish 不在契约）+「发布：PUT 到 /question/publish」 | 1 |
| M4 | 往 `KNOWN_DRIFT` 塞一条**今天其实能命中契约**的假条目 | 基线只能缩不能长 | 「已知漂移基线今天必须仍然对不上：修好了就删条目，不许留成永久豁免」 | 1 |

## M1 第一版存活过（这条是本次最有价值的读数）

第一版判据写的是"契约侧 `*` 段接受任意前端段"。M1（`chapter_names` → `chapterNames`）跑出来**没红** —— 因为契约里有 `/question/{questionId}`，字面路径被参数路由吞掉了。
于是把规则收紧成**通配必须对齐**（前端字面段不许撞契约参数段，两侧同段都是参数才算对齐），M1 才杀得掉。收紧后重跑：`src/api` 全部 126 条请求**没有新增误报**（守卫仍绿），说明这条规则在本仓是安全的。
自检用例同时钉住了两个方向：`/question/chapter_names` 命中、`/question/chapterNames` 不命中、`/sys_user/pwd/`（尾斜杠）不命中。

## 判据本身踩到过的两个坑（写下来免得下次重犯）

1. **`Map.set` 覆盖**：`/question/{questionId}` 与 `/question/{questionIds}` 归一后是同一个 key，直接 `set` 会让后者的方法集覆盖前者，导致 `GET /question/page` 之类被误判成漂移。改成并集，注释里写明了原因。
2. **通配方向**：见上一节。

## 输入身份与环境

- `back` HEAD `12e3698`（工作树在本次改动前 clean），隔离副本由 `git archive HEAD` 导出后拷入本次两个新 spec —— **副本起始内容包含交付所需 WIP**，符合 `../README.md` 的要求。
- 被测/被变异文件与散列见 [inputs.json](inputs.json)；`node_modules` 未变动（mtime 2026-09-30 11:42），依赖 lock 散列一并记录。
- 执行环境：macOS；**Node v24.19.0（nvm）**、npm、Vitest 2.1.9 + jsdom。
  ⚠ **必须用 Node ≤ 24**：机器默认的 Homebrew Node 26.7.0 会让 back 整套件 54/54 红（`tests/setup.ts` 读 `window.localStorage` 拿到 undefined），与本交付无关，另记 BF-047。
- 契约快照：`../../../study/docs/api-docs.json`（155 条路径，与运行中的 dev 后端 `/v3/api-docs` 逐路径对过、无差异）。
  这条守卫**跨仓读该文件**，所以隔离副本要挂同级 `study` 软链；文件缺失时用例明确红并提示重新导出，不静默跳过（跳过＝守卫失效）。

## 覆盖与规模（度量，不是门禁）

- `back` 单测：9 文件 / 54 条 → **11 文件 / 73 条**（+19）。
- `src/api/**` 语句覆盖：**1.39%（11/790）→ 12.15%（96/790）**；非零文件从 2 个变 4 个 —— `login/index.ts` 16%→100%、`course/question.ts` 0→80%、`system/file.ts` 0→49%、`admin/menu.ts` 维持 19%。
  前后两次都是实跑 `npm run test:coverage`：先跑含新 spec 的"后"，再把两个新 spec 移出仓库跑"前"，然后移回并复跑 19/19 确认还原。
- 覆盖率仍**不设门槛**；这里记它是为了说明"哪一段现在有人看着了"。

## 材料

- `mutants/M1..M4.patch` —— 真实 `diff -u`。
- `logs/baseline.log`、`logs/M1..M4.log`、`logs/restored.log` 与各自 `.rc`（`.rc` 里带退出码与该轮红在哪几条）。
- `inputs.json` —— HEAD、dirty、文件散列、命令、环境、契约快照身份。
- 共享工作树的交付文件（未提交，等用户提）：`back/tests/api/contract.spec.ts`、`back/tests/api/request-shape.spec.ts`。
