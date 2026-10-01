# BF-043 真实冒烟（新生成 → 复用）｜2026-10-01 17:32 +0800

- 目的：按 `bugfix.md` BF-043 的回归口径跑一次**真实大模型**链路 —— 必须覆盖"首次真新生成 → 落库 → 复用"，
  不能靠两次缓存命中关闭。
- 执行者 / 时间：Qoder agent，2026-10-01 17:30:12 重启后端 → 17:32:08 完成两次调用（+0800）。
- 前置：用户于 17:28 更换 `study-biz/src/main/resources/application-dev.yml` 第 28 行的 `spring.ai.openai.api-key`
  （**值不进任何归档**；我只比了指纹：旧 `349e46baa818…` → 新 `5a93c898dd49…`，长度均 35）。
  重启后 java **PID 64064**（17:30:12 起，`/v3/api-docs` 200），重启窗口内 `error.log` 新增 ERROR **0**、
  `NoSuchMethodError`/`NoSuchFieldError` **0**；`javap -p -c` 早前已确认运行字节码走 `AiClock.nowSecondPrecision()`。
- 账号与数据：harness 学员（`weapp/.env.e2e.local` 的 `STUDENT_MOBILE`，**本文件与 JSON 里都不含手机号**，
  响应体只有建议文案与时间），课程 `math`，`student_id=33`，模型 `deepseek-flash`，Prompt 版本 `v4`。
- 手法：Redis 预置 6 位验证码（JDK 序列化值）→ `POST /student/mobile_login`（`rememberMe:false`）→ 连打两次
  `GET /student/study_report_ai_advice`。**未删任何库行**，靠首包 `reused=false` 自证是真新生成。

## 读数

| 项 | 首包 | 次包 |
| --- | --- | --- |
| `code` | 0 | 0 |
| `data.reused` | **false**（真新生成） | **true**（命中复用） |
| `data.aiGenerated` | true | true |
| `data.generatedAt` | `2026-10-01 17:32:08` | `2026-10-01 17:32:08` |
| 建议条数 | 6 | 6 |

- 两次 `generatedAt` **逐字相等**（BF-043 的判据）。原始响应见 `try1.json` / `try2.json`。
- 库内第二条独立连接读回：`student_id=33` → `generated_at = 2026-10-01 17:32:08`，`microsecond(generated_at) = 0`；
  17:30:00 之后 `student_study_report_advice` 新增/更新 **1** 行（就是这次的首包）。
- 同窗口 `error.log` 里鉴权失败形状（`cannot retry due to server authentication` / `ChatCompletion` 提取失败）**0 次**，
  `info.log` 里"生成失败 / Retry error" **0 次** —— 换 key 后这次链路是通的。

## 边界（本证据不证明什么）

1. **不证明修复本身**：库里看不到亚秒是列精度决定的（五张表 `datetime_precision = 0`），
   "整秒"这条由 `mutation-evidence/FIX-BF043/…` 的 IT 与变异钉；本文件证明的是**真实链路上两次响应不再漂一秒**。
2. 未覆盖其余四类 AI 接口（本轮只打报告类，按"最多一次模型调用"的成本约束）；
   BF-040 的另三页页面回归与真机仍未做。
3. 上游 HTTP 状态码仍拿不到：JDK 流式客户端在鉴权失败时抛 `HttpRetryException: cannot retry due to server authentication, in streaming mode`，
   异常文本不含状态码，调日志级别也出不来 —— 要拿它只能直接拿 key 探一次上游（未获授权，未做）。
4. 17:17 那次同接口两次调用都失败（旧 key），说明 09-28 起的是**间歇性**拒绝；本轮成功不等于上游侧问题已根治，
   BF-040 的历史根因仍挂账。
