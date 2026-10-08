# STUDY 权限清点守卫 —— 反向对照归档

- 时间：2026-10-08 17:03–17:05 +0800
- 被测：`../../../../study/study-biz/src/test/java/com/zongdiao/study/biz/security/PermissionInventoryTest.java`（7 条用例，本次新增）
- 基线：study `HEAD = e1945a1`，隔离副本 `/tmp/studyperm`（`git archive HEAD` + 仅拷入该守卫测试）
- 命令：`mvn -o -pl study-biz -am test -Dtest=PermissionInventoryTest -Dsurefire.failIfNoSpecifiedTests=false`
- 共享工作树全程未施加变异；`diff -r /tmp/studyperm/study-biz/src/main <worktree>/study-biz/src/main` 结束时 0 差异，`git status` 只剩该未跟踪测试文件。

## 判据分工（每条守卫盯什么）

| 用例 | 盯的失真 |
| --- | --- |
| `清点本身不能失真` | 路由总数 184 / 带闸门数 113 / 去重权限点数 66 三个快照，外加"解析器一条已知路由都没抓到"的定位自证 |
| `每条路由都必须落进四类之一` | 无闸门且不在 ANONYMOUS / STUDENT_SELF / KNOWN_GAP 任何一张表里的路由 |
| `闸门形状只允许单一权限点断言` | 闸门换成 `hasAnyAuthority`/`hasRole`/组合表达式 |
| `学员自助面不得带authority闸门` | 给学员面加 `hasAuthority`（学员权限集恒空 ⇒ 全体学员 403） |
| `匿名白名单与配置文件对得上` | 清单标匿名但不在 `security.ignore.urls`、匿名路由上挂了闸门、放行式子盖不到接口 |
| `已知缺口基线只能缩不能留孤儿` | BF-049 基线里的接口被修好或删除却没清清单 |
| `管理端前缀不得出现清单外的裸路由` | `/sys_` 前缀新增裸路由（这次事故的正解哨兵） |

## 变异与读数

| 轮次 | 变异 | 结果 | 被哪些用例杀死 |
| --- | --- | --- | --- |
| baseline-green | 无 | rc=0，7/7 通过 | — |
| M1 | 删掉 `GET /sys_user/page` 的 `@PreAuthorize` | rc=1，3 红 | `每条路由都必须落进四类之一`、`清点本身不能失真`、`管理端前缀不得出现清单外的裸路由` |
| M2 | 给 `PUT /student/password` 加 `hasAuthority('student_edit')` | rc=1，2 红 | `学员自助面不得带authority闸门`、`清点本身不能失真` |
| M3 | `hasAuthority('sys_user_view')` → `hasAnyAuthority('sys_user_view','sys_user_edit')` | rc=1，2 红 | `闸门形状只允许单一权限点断言`、`清点本身不能失真` |
| M4 | 新增不带闸门的 `GET /sys_role/probe_naked` | rc=1，3 红 | `每条路由都必须落进四类之一`、`清点本身不能失真`、`管理端前缀不得出现清单外的裸路由` |
| M5 | `@PostMapping("/send_pc_code")` 改名 `/send_pc_code_probe` | rc=1，2 红 | `匿名白名单与配置文件对得上`、`每条路由都必须落进四类之一` |
| M6 | 从 `application.yml` 撤掉 `- '/sms/**'` | rc=1，1 红 | `匿名白名单与配置文件对得上` |
| final-green | 逐轮从 `baseline-tree/` 恢复 | rc=0，7/7 通过 | — |

六个变异全部被杀，且**判据可分**：M3 只红形状那条（没触发前缀那条，说明"闸门存在但写法漂移"和"闸门缺失"两条路各归各的哨兵）；M6 只红配置那条（纯配置漂移不会污染计数）。

## 第一版的两处工具错（记下来防重犯）

1. 日志文件名按退出码命名（`rc-%d.log`），六个变异都写进同一个 `rc-1.log`，除最后一轮外全被覆盖 ⇒ 本轮（第二版）按 tag 命名，日志与 `.rc` 成对留档。
2. 恢复用"反向字符串替换"，M6 的变异文本是空串 ⇒ `s.replace("", old, 1)` 在文件头**插入**而不是还原，`application.yml` 第 1 行变成 `- '/sms/**'`，恢复轮照样红。第二版改成每轮从 pristine 副本 `baseline-tree/` 直接拷贝，并对 `diff -r` 与最终绿态双重确认。

## 文件

- `logs/baseline-green.log` `.rc`、`logs/M1..M6.log` `.rc`、`logs/final-green.log` `.rc`
- `mutation.patch`：五处源文件真实 `diff -u`（基线 → 变异）拼接，恢复即反向应用
- `mutants/`：变异后的完整源文件
- `baseline-tree/`：未变异的五个源文件（恢复用）
- `results.json`：逐轮 rc / 用例名 / `Tests run` 汇总
- `inputs.json`：交付态守卫测试与基线源文件的 sha256、运行方式、工作树未受污染说明
- `sha256.txt`：本目录所有证据文件 + 交付态守卫测试的哈希
