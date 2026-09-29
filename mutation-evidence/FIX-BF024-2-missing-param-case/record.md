# FIX-BF024-2 / 缺必填 query 参数的分支：补用例 + 变异（**被杀**）

- 交付项：study BF-024 的收尾一格 —— `GlobalExceptionHandler` 在 2026-09-26 加了
  `MissingServletRequestParameterException` → 400 +「缺少必填参数 {name}」，但当时的记录写着
  「这批控制器里没有 `required=true` 的裸参数，**暂无触发点，未立用例**」。
  2026-09-29 复查发现**那句前提不成立**：
  - `StudentInfoController:238` `GET /student/error_book_ai_advice(@RequestParam String courseCode)` —— 必填裸参数；
  - `QuestionController:88` `GET /question/list(@RequestParam List<String> questionIds)` —— 同上；
  - `StudentInfoController:344` `POST /student/avatar(@RequestParam("file") MultipartFile file)` —— 同上。
  也就是说这条分支一直在被真实调用，只是**从没有一条用例证过它接得住**。本目录补上。
- 证据用途：给一条"已上线但零证据"的分支补正向判据 + 反向对照
- 执行者、时间及时区：Qoder agent，2026-09-29 19:40–19:55 +0800

## 身份与环境

- 仓库：`study`，HEAD `e43bf29`；工作树含本次新增用例（`WebParamAndEnvelopeTest` 18 → 19 条）
- 系统：macOS 26.7 arm64；OpenJDK 21.0.12-tem；Apache Maven 3.9.16，全程 `-o` 离线
- 被变异文件（修复版 = 恢复版）SHA-256：
  `eceb613558df655f12af8e1dd91421ed50097489a18a0fd62ae0c9c9f50b398c`
  （`study-common/study-common-core/.../handle/GlobalExceptionHandler.java`，见 `sha256.txt`）
- 命令（工作目录 `study/`）：
  `mvn -o -B -pl study-biz -am test -Dtest=WebParamAndEnvelopeTest -Dsurefire.failIfNoSpecifiedTests=false`
  —— `-am` 会把 `study-common-core` 一起从源码编进 reactor，所以变异**不需要 `mvn install`**，
  也不碰运行中的 dev 后端（PID 44497 全程没重启）。

## 三次运行

| 阶段 | 结果 | 日志 |
| --- | --- | --- |
| 基线（新用例加入后） | 0 / `Tests run: 19, Failures: 0` | `logs/baseline.log` |
| 变异后（摘掉该分支的 `@ExceptionHandler` + `@ResponseStatus`） | **1** / `Tests run: 19, Failures: 1` | `logs/mutant.log` |
| 恢复后（全量） | 0 / **`Tests run: 172, Failures: 0`** BUILD SUCCESS | `logs/restored-full-suite.log` |

变异读数（逐字，`logs/mutant.log`）：

```text
[ERROR]   WebParamAndEnvelopeTest.missingRequiredParamIsHttp400WithParamName:335
          缺必填参数的收场状态码：{"code":1,"data":null,"msg":"系统繁忙，请稍后重试"}
          ==> expected: <400> but was: <500>
```

**只有这一条红**，其余 18 条照常绿 —— 说明变异只咬自己该咬的那条。
红出来的形状正是 BF-024 当初的病灶：没有专属分支时，它掉进 `Exception` 兜底变成 500「系统繁忙」，
前端再把 5xx 归成「网络异常」，一次"少传参数"被系统性误导成"后端挂了"。

## 新用例断什么

`GET /student/error_book_ai_advice`（不带 `courseCode`）：

1. 状态码 **400**；
2. 响应体逐字节 `{"code":1,"data":null,"msg":"缺少必填参数 courseCode"}`；
3. 响应体**不含** Spring 原文 `Required request parameter`；
4. `verifyNoInteractions(errorBookAiAdviceService)` —— 收场发生在进业务之前，AI 服务一次都没被调用
   （否则"参数没给全"会变成一次真花钱的 AI 请求）。

## 真实容器复核（不是切片自证）

切片显式排掉安全链，所以另跑一次 live curl 证明线上行为一致（2026-09-29 19:52，dev 后端 PID 44497）：

```text
GET /student/error_book_ai_advice   → HTTP 400 {"code":1,"data":null,"msg":"缺少必填参数 courseCode"}
GET /question/list                  → HTTP 400 {"code":1,"data":null,"msg":"缺少必填参数 questionIds"}
```

## 恢复

`cp /tmp/bf024-core.fixed.java <被变异文件>` → `cmp` 无输出 → `shasum` 回读同一哈希 →
`git diff` 对该文件为空 → 复跑同一命令 19/19、全量 172/172。
**未用 `git checkout --`**：本次工作树里还有同日 BF-038 的未提交改动，checkout 会连它一起抹掉。

## 偏差（如实记）

1. 变异施加在**共享工作树原地**，与 `../FIX-BF032/README.md`、`../FIX-BF038/README.md` 记过的偏差同形。
   施加—恢复窗口内不穿插其他写入，每轮 `cmp` + `shasum` 验字节。
2. 施加确认**不能用 `grep -c MissingServletRequestParameterException`**：同文件里 import、
   方法签名、`log.error` 都会命中，计数看不出注解在不在；本轮按行号读原文确认（第 80 行那两条注解）。
3. `mutation.patch` 是**手工按行号生成**的最小 diff（只含那两行注解的删除与一行占位注释），
   不是 `git diff` 产物 —— 变异是在恢复态上临时施加、随即 `cp` 回来的，`git diff` 抓不到中间态。
