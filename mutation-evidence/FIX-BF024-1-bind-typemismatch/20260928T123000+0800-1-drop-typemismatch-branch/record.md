# FIX-BF024 第①项 / 变异：branch（**被杀**）

- 交付项：study BF-024 第①项 —— 查询串日期绑不上 `LocalDate` 时，400 的 `msg` 是 Spring 英文原文
- 证据用途：实际交付的反向对照
- 执行者、时间：Qoder agent，2026-09-28 12:26–12:32 +0800
- 结论：**这条变异被用例杀掉**（`Tests run: 16, Failures: 1`），1 条失败：`日期绑定失败的收场形状变了`

## 输入身份

- 基线：`study` HEAD `6a76fa9`（修复前）；交付提交 `61dc386`
- 被变异文件 `study-common/study-common-core/src/main/java/com/zongdiao/study/common/core/handle/GlobalExceptionHandler.java`，恢复后字节 SHA-256 `eceb613558df655f12af8e1dd91421ed50097489a18a0fd62ae0c9c9f50b398c`
- 用例文件 `study-biz/src/test/java/com/zongdiao/study/biz/web/WebParamAndEnvelopeTest.java`
  SHA-256 `95631d6c0933b6996b5ec8580e339ec607592105d4efcbd54eae1a5ddaa63025`
- 环境：macOS 26.7 arm64、OpenJDK 21.0.12-tem、Maven 3.9.16（`-o` 离线）；
  `@WebMvcTest` 切片（显式排掉安全链，所以这是"鉴权通过之后"的形状）

## 三次运行（工作目录 `study/`）

| 阶段 | 命令 | 结果 | 日志 |
| --- | --- | --- | --- |
| 基线 | `mvn -o -B -q -pl study-biz -am test -Dtest=WebParamAndEnvelopeTest -Dsurefire.failIfNoSpecifiedTests=false` | `Tests run: 16, Failures: 0` | `logs/baseline.log`（`-q` 原始输出；里面带 `GlobalExceptionHandler` 自己的 `log.error` 栈，是预期打印，不是失败） |
| 变异后 | 同上 | `Tests run: 16, Failures: 1` | `logs/mutant.log` |
| 恢复后 | `mvn -o -B -pl study-biz -am test -Dtest=WebParamAndEnvelopeTest …` | `Tests run: 16, Failures: 0`、`BUILD SUCCESS` | `../restored-summary.txt` |

日志里的计数行不在 `logs/*.log` 内是因为 `-q` 会吃掉 INFO 汇总，所以恢复那次改用不带 `-q` 的命令、
只把 `Tests run` 与 `BUILD` 两行留在 `../restored-summary.txt`；判定用的是**退出码**（变异 1、恢复 0）。

## 变异内容

删掉 `describeFieldError` 里的 typeMismatch 分支（等于回到修复前的行为：转换失败直接把 Spring 的英文原文当 msg）

见 `mutation.patch`。施加前该文件与 HEAD 无差异；施加后先 `grep` 证改动真进文件，再用固定副本 `cp` + `cmp` 恢复。

## 实际失败读数（`logs/mutant.log` 逐字）

```text
expected: <{"code":1,"data":null,"msg":"参数 startDate 格式不正确"}> but was: <{"code":1,"data":null,"msg":"Failed to convert property value of type 'java.lang.String' to required type 'java.time.LocalDate' for property 'startDate'; …">
```

## 这条变异为什么单独有意义 / 为什么不会遮蔽别的

第①项有两个方向的错法，各配一条变异：
- **丢掉判据**（本目录若为 1）：转换失败又回英文原文，等于没修；
- **过度收口**（本目录若为 2）：把所有字段错误都说成「参数 X 格式不正确」，
  会吃掉 DTO 上声明的中文校验消息（必填、枚举等），页面提示反而变差。
两条各打各的断言，且第二条会同时红三条（必填集合、缺 courseCode、未知枚举值），
说明那组用例确实在守"别把中文消息覆盖掉"。

## 运行时复核（真实容器，不是切片）

见 `../runtime-curl-check.txt`：重启 dev 后端（12:28 起）后 curl 三条参数类收场 ——
`startDate=2026-13-45` → 400 `参数 startDate 格式不正确`；缺 `courseCode` → 400 `课程编码不能为空`；
`knowledgePointId=abc` → 400 `参数 knowledgePointId 格式不正确`；三条都可整体解析、
`原文泄漏=False`（既不含 `Failed to convert`，也不含 `java.time`）。
