# 后端 AI 框架前端理解

> 状态：当前实现
> 最后更新：2026-09-17
> 适用对象：前端同学学习 `study/` 后端 AI 能力
> 相关资料：[`前端视角理解study.md`](./前端视角理解study.md)、[产品业务逻辑与规则](产品业务逻辑与规则.md)、[当前 AiPrompts 源码](../study/study-system-biz/src/main/java/com/zongdiao/biz/common/ai/AiPrompts.java)。2026-10-22 起不再维护后端 docs 目录，本文其余旧模块名需对照当前源码阅读。
> 提示词原文、动态输入和输出校验见[后端AI接口提示词说明.md](后端AI接口提示词说明.md)（2026-10-23 按当前源码整理，包含智能学习助手与单题讲解）。

本文档回答一个核心问题：

> 在我们给小程序接入课程通知、学习报告建议、本节测评复盘、错题复盘和知识点学习建议这些 AI 功能之前，后端是不是已经有 AI 框架？

结论是：**有。**

后端原本已经具备一套通用 AI 基础设施；这次新增的主要是“具体业务 AI 接口”和“前端页面接入”，不是从零搭建 AI 框架。

## 1. 先给前端一个整体心智模型

从前端视角看，一个 AI 功能不是页面里直接调大模型，而是这样一条链路：

```text
用户进入页面 / 点击按钮
  -> weapp service 发起 HTTP 请求
  -> study-biz Controller 接收请求
  -> Service 读取或计算业务上下文
  -> Service 拼 Prompt
  -> 调用 study-common-ai 的 AiChatService
  -> Spring AI ChatClient 调大模型供应商
  -> 后端清洗、校验、落库复用
  -> 返回 VO 给前端
  -> 前端只展示真实 AI 结果或不可用状态
```

所以前端学习这部分时，要把它拆成两层：

| 层级 | 前端应该怎么理解 |
| --- | --- |
| AI 框架 | 后端公共能力，负责“怎么调模型” |
| AI 业务接口 | 具体页面能力，负责“拿哪些业务数据、让 AI 生成什么、怎么返回前端” |

## 2. 后端原本已经存在的 AI 基础框架

### 2.1 公共 AI 模块已经存在

后端已有独立公共模块：

```text
study-common/study-common-ai
```

它被 `study-common/pom.xml` 纳入公共模块列表，并在 `study-biz/pom.xml` 中作为依赖引入。

关键文件：

- `study/study-common/pom.xml`
- `study/study-common/study-common-ai/pom.xml`
- `study/study-biz/pom.xml`

前端理解：

> `study-common-ai` 就像前端项目里的公共 request 封装，只不过它封装的是“后端如何调用 AI 模型”。

### 2.2 Spring AI 依赖已经存在

`study-common-ai/pom.xml` 中已经引入：

```xml
spring-ai-starter-model-openai
```

同时 `study-common-bom/pom.xml` 中管理了 Spring AI BOM：

```xml
spring-ai-bom
```

注意这里叫 `openai`，不代表一定使用 OpenAI 官方服务。当前配置是通过 OpenAI-compatible 协议调用火山方舟 / 豆包这类兼容接口。

前端理解：

> 后端使用 Spring AI 的 OpenAI-compatible 客户端。供应商可以是豆包、DeepSeek 或其他兼容服务，关键看 `base-url`、`api-key`、`model` 配置。

### 2.3 通用 AI Service 已经存在

已有接口：

```text
study-common/study-common-ai/src/main/java/com/zongdiao/study/common/ai/service/AiChatService.java
```

核心方法：

```java
String chat(String userPrompt);
```

已有默认实现：

```text
study-common/study-common-ai/src/main/java/com/zongdiao/study/common/ai/service/impl/DefaultAiChatServiceImpl.java
```

它内部通过 Spring AI 的 `ChatClient` 发起真实模型调用：

```text
ChatClient -> prompt() -> user(userPrompt) -> call() -> content()
```

前端理解：

> 业务 Service 不需要关心 HTTP 请求怎么发给模型，只要调用 `aiChatService.chat(prompt)`，就能拿到模型返回文本。

### 2.4 自动配置已经存在

已有自动配置：

```text
study-common/study-common-ai/src/main/java/com/zongdiao/study/common/ai/configuration/AiAutoConfiguration.java
```

作用：

- 检测到 Spring AI `ChatClient` 存在；
- 自动注册 `AiChatService` Bean；
- 业务 Service 可以直接通过构造器注入 `AiChatService`。

同时有 Spring Boot 自动配置声明：

```text
study-common/study-common-ai/src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports
```

前端理解：

> 这类似前端项目里全局注册了一个公共 service。业务模块不用手动 new，只要声明依赖，Spring 会自动注入。

### 2.5 AI HTTP 超时配置已经存在

已有配置类：

```text
study-common/study-common-ai/src/main/java/com/zongdiao/study/common/ai/configuration/AiHttpClientConfiguration.java
```

它配置了 AI 调用使用的 `RestClient.Builder`，并读取：

```yaml
study:
  ai:
    http:
      connect-timeout-ms: 10000
      read-timeout-ms: 180000
```

当前端到端同步请求预算是：

```text
前端 AI 请求等待 200 秒
后端 AI 模型连接超时 10 秒
后端 AI 模型读取超时 180 秒
预留约 10 秒用于清洗、校验、入库和响应
```

这次按“后端时间不变”的原则处理：不调整后端模型调用超时，只把前端 AI 请求等待时间放宽到能覆盖后端原有预算，避免前端先取消请求。

## 3. AI 配置在哪里

通用配置在：

```text
study-biz/src/main/resources/application.yml
```

环境配置在：

```text
study-biz/src/main/resources/application-dev.yml
study-biz/src/main/resources/application-prod.yml
```

主要看这些字段：

```yaml
spring:
  ai:
    openai:
      base-url: ...
      api-key: ...
      chat:
        completions-path: /chat/completions
        options:
          model: ...
```

安全注意：

- 文档中不要记录真实 `api-key`；
- 本地开发可以用本地配置；
- 线上更推荐通过环境变量注入真实 key；
- 如果切换 DeepSeek、豆包或其他模型，本质上是改 `base-url`、`api-key`、`model`，业务代码通常不需要大改。

前端理解：

> `application.yml` 更像公共默认配置；`application-dev.yml` 和 `application-prod.yml` 是不同环境覆盖配置。最终运行时用哪个，取决于 Spring profile。

## 4. 你添加业务 AI 代码之前，后端已经有过 AI 调用

已有旧入口：

```text
GET /question/test
```

对应代码：

```text
QuestionController.test()
  -> QuestionServiceImpl.test()
  -> aiChatService.chat(prompt)
```

关键文件：

- `study-biz/src/main/java/com/zongdiao/study/biz/study/question/controller/QuestionController.java`
- `study-biz/src/main/java/com/zongdiao/study/biz/study/question/service/QuestionServiceImpl.java`

这个旧能力的用途偏后台/测试工具：

- 从 Milvus 取一道题；
- 把题干、选项、解析、答案拼成 JSON；
- 让 AI 修复明显 LaTeX 问题或补全答案；
- 返回 AI 输出。

它不是小程序用户侧的 AI 功能，但可以证明：**后端原本已经能调用大模型。**

## 5. 这次新增的业务 AI 接口是什么

这次新增的是面向小程序用户可见页面的 AI 业务能力。

| 功能 | 前端入口 | 后端接口 | 业务 Service | 数据保存 |
| --- | --- | --- | --- | --- |
| 课程详情 AI 通知 | 课程详情顶部学习路径 | `GET /student/study_stage_notice/{courseCode}` | `StudyStageNoticeService` | `student_study_stage_notice` |
| 我的 → 学习报告 AI 建议 | 我的 → 学习报告 → 学习建议 | `GET /student/study_report_ai_advice` | `StudyReportAdviceService` | `student_study_report_advice` |
| 本节测评报告 AI 复盘 | 练习结束后的本节测评报告 | `POST /do_question_result/ai_advice` | `DoQuestionResultAiAdviceService` | `do_question_result_ai_advice` |
| 错题本 AI 复盘 | 课程详情 → 错题本 Tab | `GET /student/error_book_ai_advice?courseCode={courseCode}` | `ErrorBookAiAdviceService` | `student_error_book_ai_advice` |
| 知识点学习页 AI 学习建议 | 知识点学习页 | `GET /student/knowledge_point_ai_advice/{knowledgePointId}` | `KnowledgePointAiAdviceService` | `student_knowledge_point_ai_advice` |

这五个接口的共同点：

- 前端不直接调用模型；
- 前端只请求后端业务接口；
- 后端读取或接收业务统计；
- 后端拼 Prompt；
- 后端调用 `AiChatService`;
- 后端校验 AI 输出；
- 输出合法才落库；
- 前端只展示 `aiGenerated=true` 且结构合法的结果；
- 失败时显示不可用和重试，不展示固定假建议。

## 6. 五个 AI 接口分别解决什么问题

### 6.1 课程详情 AI 通知

前端入口：

```text
课程详情页顶部学习路径卡片
```

调用链：

```text
LearningPathCard
  -> createStudyNoticeLoader
  -> fetchStudyStageNotice(courseCode)
  -> GET /student/study_stage_notice/{courseCode}
  -> StudentInfoController
  -> StudyStageNoticeService
  -> AiChatService.chat(prompt)
  -> student_study_stage_notice
```

注意：

- 学习阶段由后端固定规则决定；
- AI 只生成通知正文；
- AI 不能决定当前应该进入哪个阶段；
- 前端只负责展示通知和按固定阶段切 tab。

### 6.2 我的 → 学习报告 AI 建议

前端入口：

```text
我的 -> 学习报告 -> 学习建议
```

调用链：

```text
Report 页面
  -> fetchStudyReport()
  -> GET /student/study_report
  -> fetchStudyReportAdvice()
  -> GET /student/study_report_ai_advice
  -> StudentInfoController
  -> StudyReportAdviceService
  -> AiChatService.chat(prompt)
  -> student_study_report_advice
```

注意：

- `/student/study_report` 负责确定性统计；
- `/student/study_report_ai_advice` 只负责生成建议文案；
- AI 不改变总题数、正确率、知识点覆盖、待提升列表等统计结果。

### 6.3 本节测评报告 AI 复盘

前端入口：

```text
练习结束 -> 本节测评报告 -> AI复盘建议
```

调用链：

```text
LearnReportPage
  -> buildExerciseReportAiAdvicePayload()
  -> fetchExerciseReportAiAdvice()
  -> POST /do_question_result/ai_advice
  -> DoQuestionResultInfoController
  -> DoQuestionResultAiAdviceService
  -> AiChatService.chat(prompt)
  -> do_question_result_ai_advice
```

注意：

- 前端只提交本次练习统计摘要；
- 不提交题干、选项、正确答案、用户答案或解析；
- AI 只生成 summary、亮点、薄弱点和下一步建议；
- 本次正确率、错题数、知识点表现仍以本地交卷快照为准。

### 6.4 错题本 AI 复盘

前端入口：

```text
课程详情 -> 错题本 Tab -> AI错题复盘
```

调用链：

```text
ErrorBookPanel
  -> fetchErrorBookAiAdvice(courseCode)
  -> GET /student/error_book_ai_advice?courseCode={courseCode}
  -> StudentInfoController
  -> ErrorBookAiAdviceService
  -> AiChatService.chat(prompt)
  -> student_error_book_ai_advice
```

AI 接收课程级错题统计和真实薄弱知识点白名单，不接收题干、选项、答案或解析；后端校验通过后才保存，统计指纹、模型或 Prompt 版本变化才重新生成。

### 6.5 知识点学习页 AI 学习建议

前端入口：

```text
课程详情/知识图谱 -> 知识点学习页 -> AI学习建议
```

调用链：

```text
PointPage
  -> fetchKnowledgePointAiAdvice(knowledgePointId)
  -> GET /student/knowledge_point_ai_advice/{knowledgePointId}
  -> StudentInfoController
  -> KnowledgePointAiAdviceService
  -> StudentInfoServiceImpl.getStudentStudyKnowledgePointInfo()
  -> StudentInfoServiceImpl.getStudentStudyDetails()
  -> AiChatService.chat(prompt)
  -> student_knowledge_point_ai_advice
```

后端只把知识点名称、课程/章节/小节、难度、做题次数、最近三次练习掌握统计和真题考频年份交给 AI。AI 仅生成解释、常见易错点、学习建议和下一步行动，不参与掌握度、难度、考频、判分或跳转；有效结果按学员 + 知识点上下文指纹 + 模型 + Prompt 版本长期复用。

## 7. 前端最需要分清的边界

### 7.1 AI 不负责确定性数据

AI 可以生成：

- 通知文案；
- 学习建议；
- 复盘总结；
- 下一步行动建议。

AI 不应该生成或改写：

- 正确率；
- 答对/答错/未答数量；
- 学习阶段；
- Tab 跳转；
- 掌握度；
- 题目判分；
- 数据库里的原始学习记录。

前端看到这些确定性字段时，优先相信普通统计接口或本地交卷快照，不要把它们归因给 AI。

### 7.2 前端不做固定兜底建议

这次 AI 改造里一个重要原则是：

> 如果 AI 没有真实返回合法结果，前端展示“暂不可用/重试”，不要用固定文案伪装成 AI。

原因：

- 固定文案容易被用户误认为 AI 分析；
- 后续排查时分不清是真 AI 还是本地 mock；
- 产品上会造成“AI 明明失败了但页面看起来成功”的歧义。

### 7.3 结果复用放在后端数据库

五个 AI 功能都不是每次打开页面都必然重新生成。

后端会用类似这样的维度判断是否复用：

```text
学员
+ 课程或报告统计指纹
+ 模型
+ Prompt 版本
```

上下文没变时，直接复用数据库已有结果；上下文、模型或 Prompt 版本变了，才重新调用 AI。

前端理解：

> 同一份报告/同一份学习上下文重复打开，返回内容可能一样，这是正常的；不是因为前端缓存，而是后端数据库复用。

## 8. 这几个 AI 接口的前端超时策略

小程序普通接口默认 15 秒超时。

AI 首次生成可能更慢，因此当前五个 AI 接口都单独放宽到 200 秒：

| AI 功能 | 前端请求 | timeout |
| --- | --- | --- |
| 课程详情 AI 通知 | `fetchStudyStageNotice()` | 200 秒 |
| 我的 → 学习报告 AI 建议 | `fetchStudyReportAdvice()` | 200 秒 |
| 本节测评报告 AI 复盘 | `fetchExerciseReportAiAdvice()` | 200 秒 |
| 错题本 AI 复盘 | `fetchErrorBookAiAdvice()` | 200 秒 |
| 知识点学习页 AI 学习建议 | `fetchKnowledgePointAiAdvice()` | 200 秒 |

如果微信开发者工具 Network 里看到：

```text
(canceled) 15.00s
```

通常说明前端还在运行旧产物，或者某个 AI 接口没有走新的 200 秒配置。

后端 AI 模型调用的连接/读取超时保持 10 秒/180 秒不变，前端 200 秒等待时间覆盖后端预算。前端理解为：

> 后端保持原模型调用策略，前端负责等待后端返回成功或业务失败，并展示成功、失败和重试状态。

排查顺序：

1. 确认 `pnpm dev:weapp` 是否正在重新编译；
2. 确认微信开发者工具打开的是 `../weapp-dist`；
3. 搜索对应 service 是否传了 `AI_REQUEST_TIMEOUT`；
4. 看后端日志是否已经进入 Controller；
5. 如果后端生成成功但前端取消，日志可能出现 `Broken pipe`。

## 9. 前端学习这块后端代码的推荐顺序

建议按下面顺序读，不要一上来读所有 Java 包。

### 第 1 步：先看前端 service

```text
weapp/src/services/learn.ts
weapp/src/services/user.ts
weapp/src/services/request.ts
```

重点看：

- 请求路径；
- 请求方法；
- 请求体；
- 是否 silent；
- timeout；
- 返回值怎么被页面消费。

### 第 2 步：再看 Controller

```text
StudentInfoController
DoQuestionResultInfoController
QuestionController
```

重点看：

- `@GetMapping` / `@PostMapping`；
- 路径是否和前端一致；
- 是否需要登录态；
- 参数来自 path、query 还是 body；
- 返回的 VO 是什么。

### 第 3 步：再看 Service

```text
StudyStageNoticeService
StudyReportAdviceService
DoQuestionResultAiAdviceService
ErrorBookAiAdviceService
KnowledgePointAiAdviceService
QuestionServiceImpl.test()
```

重点看：

- 业务上下文从哪里来；
- Prompt 怎么拼；
- 调 `aiChatService.chat()` 前传了什么；
- AI 输出怎么清洗和校验；
- 什么时候落库；
- 什么时候复用旧结果；
- 失败时抛什么异常。

### 第 4 步：最后看公共 AI 模块

```text
study-common/study-common-ai
```

重点看：

- `AiChatService` 是什么；
- `DefaultAiChatServiceImpl` 怎么调用 `ChatClient`；
- `AiAutoConfiguration` 怎么自动注入；
- `AiHttpClientConfiguration` 怎么控制 AI HTTP 超时；
- 配置文件如何决定使用哪个模型。

## 10. 一句话总结

后端原本已经有 `study-common-ai + Spring AI + AiChatService + 模型配置` 这套通用 AI 框架；你这次做的是把小程序里的具体用户可见功能接到这套框架上，并为每个功能补齐业务上下文、Prompt、输出校验、数据库复用、前端展示和失败态。
