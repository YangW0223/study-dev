# STUDY 令牌分页 controller 定向单测 —— 反向对照归档

- 时间：2026-10-08 17:24–17:30 +0800
- 被测：`../../../../study/study-biz/src/test/java/com/zongdiao/study/biz/sys/token/SysTokenInfoPageTest.java`（12 条，本次新增）
- 被变异的生产码：`study-biz/src/main/java/com/zongdiao/study/biz/sys/token/SysTokenInfoController.java`（全仓唯一带分支的 controller）
- 基线：study `HEAD = e1945a1`，隔离副本 `/tmp/studyperm`
- 命令：`mvn -o -pl study-biz -am test -Dtest=SysTokenInfoPageTest -Dsurefire.failIfNoSpecifiedTests=false`
- 共享工作树全程未施加变异；结束时 `diff -r /tmp/studyperm/study-biz/src/main <worktree>/study-biz/src/main` = 0 差异。
- `logs/full-suite.log` 入库前按证据规则清洗了合成测试手机号、短信验证码和签名请求中的对应手机号；断言、退出码、用例数量与失败片段均保留。

## 判据分工

| 用例 | 盯的失真 |
| --- | --- |
| `类型与用户名都不给时取全类型通配键` 等 6 条键选择 | 缓存键的四路分支（全通配 / 管理端通配 / 管理端精确 / 学员精确 / 全类型精确 / 未知类型落学员） |
| `没有命中键时直接返回空页且不做批量读` | 空命中时不许再发 `multiGet` |
| `分页跳过量是_current减一乘size` | skip 算术 |
| `总数按命中的键数计而不是本页条数` | `total=keys.size()` 与 `pages` 推算 |
| `管理端与学员令牌混排并按创建时间倒序` | instanceof 分流两侧都要在 + 倒序 |
| `第三种令牌类型被静默丢弃_现状`、`键在两次读之间过期时不抛异常_现状` | 分流空档与 `multiGet` 回 null（都是现状钉，不是正确性背书） |

## 变异与读数

| 轮次 | 变异 | 结果 | 被哪些用例杀死 |
| --- | --- | --- | --- |
| baseline-green | 无 | rc=0，12/12 | — |
| T1 | `skip((current-1)*size)` → `skip(current*size)` | rc=1，1 红 | `分页跳过量是_current减一乘size` |
| T2 | 学员分支条件 `instanceof StudentUser` → `instanceof SysUser`（学员令牌整批被吞） | rc=1，2 红 | `第三种令牌类型被静默丢弃_现状`、`管理端与学员令牌混排并按创建时间倒序` |
| T3 | `total` 由 `keys.size()` → `vos.size()` | rc=1，3 红 | `总数按命中的键数计而不是本页条数`、`第三种令牌类型被静默丢弃_现状`、`键在两次读之间过期时不抛异常_现状` |
| T4 | 类型三元分发的两个键对调 | rc=1，4 红 | `只给管理端类型时按管理端通配`、`管理端类型加用户名时按精确键`、`学员类型加标识时落到学员键的手机号位`、`未知令牌类型被当成学员_现状` |
| T5 | 「只给用户名」分支条件 `isNotBlank` → `isBlank` | rc=1，1 红 | `只给用户名不给类型时走全类型精确键` |
| T6 | 去掉排序的 `.reversed()` | rc=1，1 红 | `管理端与学员令牌混排并按创建时间倒序` |
| final-green | 恢复 | rc=0，12/12 | — |

六个变异全部被杀，且各自红在**不同的用例集合**上（T1/T5/T6 各只红一条，说明三处独立算术/分支/排序各有专属哨兵）。
同批交付的 `PermissionInventoryTest` 7 条见 `../../STUDY-PERMISSION-INVENTORY/20261008T170315+0800/record.md`；
隔离副本全量 `mvn -o -pl study-biz -am test` = **265 条 0 失败**（基线 246 + 7 + 12），日志 `logs/full-suite.log`。

## mtime 陷阱（这批真正花时间的地方，值得单记）

第一版恢复用 `shutil.copy2(pristine, TARGET)`，**copy2 会连同 mtime 一起拷**，而 maven 增量编译按"源文件是否比 class 新"决定要不要重编。于是：

- 变异轮：`open(...,"w")` 写入 ⇒ mtime=现在 ⇒ 重编译 ⇒ 读数有效；
- **恢复后的那一轮**：mtime 被回拨成原始时间 ⇒ maven 判定"没变化" ⇒ **跑的还是上一轮变异体的字节码**。

结果第一版把 `final-green` 报成 1 红（红因正是 T6 去掉 `.reversed()` 的读数），而 `diff` 显示磁盘上已经是原始文件 —— 也就是说**这一轮的日志不可信**，只能整批重跑。第二版改成 `copyfile` + `os.utime(TARGET, None)`，但第一次重跑的 `baseline-green` 又吃了上一批遗留的旧字节码（红在 T6 那条形状），因为脚本开头没有触发重编译；第三批在启动前显式 `touch` 被变异文件，读数才自洽。

教训：**用 mtime 驱动的构建系统里做"改—跑—恢复"循环，恢复必须把 mtime 顶到当前**，否则红绿读数会串轮；跨批复用同一个副本时，第一批开始前也要先 touch 一次。两份被污染的归档（`172121`、`172359`）已删除，只留本目录这一份自洽的。

## 文件

- `logs/baseline-green.log` `.rc`、`logs/T1..T6.log` `.rc`、`logs/final-green.log` `.rc`、`logs/full-suite.log`
- `mutation.patch`：`diff -u 原始 变异`（六段拼接）
- `mutants/T1..T6.java`：变异后的完整 controller
- `baseline-file`：未变异的原始 controller（恢复源）
- `results.json`：逐轮 rc / 红在哪些用例 / `Tests run` / 是否编译失败
- `inputs.json`、`sha256.txt`：交付态哈希与运行方式
