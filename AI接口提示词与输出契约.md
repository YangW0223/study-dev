# AI 接口提示词与输出契约

> 状态：当前实现
> 最后更新：2026-09-17
> 适用范围：学习报告建议、课程学习路径通知、本节测评复盘、错题本 AI 复盘、知识点学习建议
> 相关文档：[`小程序AI功能接入规则与规划.md`](./小程序AI功能接入规则与规划.md)、[`后端AI框架前端理解.md`](./后端AI框架前端理解.md)

本文档记录面向小程序的 AI 接口 Prompt、动态数据和输出约束。当前已实现接口的 Prompt 由后端在请求时根据业务统计动态拼接，不是数据库中的固定文本；规划中接口会明确标注“待接入”，不能当成已上线能力。

## 1. 通用规则

- 当前已接入的学习报告建议、课程阶段通知和本节测评复盘服务 `PROMPT_VERSION` 为 `v1`；错题本 AI 复盘因本次白名单规则变化已升级为 `v2`。Prompt 语义发生变化时，必须同步提升对应服务的版本，否则已有 AI 结果可能继续被复用。
- 当前已接入的五个接口都通过 `AiChatService` 将完整 Prompt 作为 user message 发送；当前没有额外的业务 system prompt。
- 学习报告建议和课程阶段通知只把系统已计算的学习统计交给 AI，不传手机号、昵称或 token。
- 本节测评复盘只接收本次报告统计摘要，不接收题干、选项、正确答案、用户答案或解析。
- 错题本 AI 复盘只传错题统计、知识点聚合和错题来源，不传完整题干、选项、正确答案、用户答案或解析。
- AI 只能生成文案，不能决定正确率、掌握度、学习阶段、Tab、跳转路径或统计口径。
- 生成失败、输出不符合约束或保存失败时，不使用固定假文案伪装成 AI 结果；前端展示对应的不可用状态和重试入口。

## 2. `GET /student/study_report_ai_advice`：学习报告建议

实现：[StudyReportAdviceService.java](../study/study-biz/src/main/java/com/zongdiao/study/biz/study/student/service/StudyReportAdviceService.java) 的 `buildPrompt`。

### 2.1 Prompt 固定部分

```text
你是学习助手。请根据以下系统已经计算好的学习报告数据，生成学习建议。
要求：
1. 只输出 JSON，不要输出 Markdown、解释或额外文本。
2. JSON 格式必须是数组，数组长度 1~4；每项字段为 title、text、tone。
3. title 不超过16个汉字，text 不超过80个汉字。
4. tone 只能取 good、info、warn；进步/保持用 good，普通建议用 info，明显风险用 warn。
5. 不得虚构知识点、课程、成绩、练习数据或日期；只能基于输入数据给出具体、可执行建议。
```

### 2.2 动态数据

固定部分之后追加以下数据：

```text
学习总览：已学习天数={studyDayCount}，累计时长秒={totalStudyDuration}，累计做题={totalQuestionCount}，累计答对={correctQuestionCount}，总正确率={accuracyRate}%
知识点状态：总知识点={totalKnowledgePointCount}，已评估={evaluatedKnowledgePointCount}，未学习={unlearnedKnowledgePointCount}，已掌握={recentMasteredPointCount}，一般={recentGeneralPointCount}，薄弱={recentWeakPointCount}
前7天汇总：学习天数={previousPeriod.studyDayCount}，做题={previousPeriod.questionCount}，答对={previousPeriod.correctCount}，正确率={previousPeriod.accuracyRate}%
考试：日期={examDate}，剩余天数={examDaysLeft}
待提升知识点Top5：{courseName}/{chapterName}/{knowledgePointName}({color}，最近掌握度={recentMasteryDegree}%);
课程表现：{courseName}(做题={questionCount}，正确率={accuracyRate}%，已评估={evaluatedCount}/{totalCount}，薄弱={weakCount});
```

没有前 7 天数据、待提升知识点或课程表现时，对应值使用 `0` 或 `无`。待提升知识点和课程表现来自后端已计算结果，AI 不负责重新排序或重新计算。

### 2.3 输出与保存

- Prompt 要求直接返回数组，数组长度为 1～4，字段为 `title`、`text`、`tone`。
- 当前后端校验还兼容 `{"advice": [...]}` 包装形式；每项仍必须满足长度、中文和 `tone` 约束。
- 结果保存到 `student_study_report_advice`，按“学员 + 报告统计指纹 + 模型 + Prompt 版本”复用。

## 3. `GET /student/study_stage_notice/{courseCode}`：课程学习路径通知

实现：[StudyStageNoticeService.java](../study/study-biz/src/main/java/com/zongdiao/study/biz/study/student/service/StudyStageNoticeService.java) 的 `buildPrompt`。

### 3.1 当前 Prompt

```text
你是学习助手。请根据以下系统已经计算好的学习数据，生成一段课程学习路径通知正文。
要求：
1. 推荐阶段已经由系统规则确定，不得改变推荐阶段。
2. 不得虚构知识点、成绩、练习数据或日期。
3. 只输出中文正文，不超过80个汉字。
4. 语气友好、具体、可执行。
5. 不要输出 Markdown、JSON、标题或“通知：”前缀。

推荐阶段：{stageName}
知识点总数：{totalKnowledgePointCount}
已练习知识点：{practicedKnowledgePointCount}
已掌握知识点：{masteredKnowledgePointCount}
模块练习批次数：{modulePracticeCount}
专项练习批次数：{specialPracticeCount}
模拟题练习批次数：{simulationPracticeCount}
```

### 3.2 输出与保存

- AI 只返回中文通知正文，长度不超过 80 个字符，不得返回 JSON、数组、键值对、标题或“通知：”前缀。
- 后端会清洗 Markdown、引号、换行和重复前缀，并拒绝结构化输出；前端成功展示时再拼接“通知：”。
- AI 返回的正文不能改变后端已经确定的阶段、Tab、跳转路径或掌握度。
- 结果保存到 `student_study_stage_notice`，按“学员 + 课程 + 阶段/学习上下文指纹 + 模型 + Prompt 版本”复用。

## 4. `POST /do_question_result/ai_advice`：本节测评复盘

实现：[DoQuestionResultAiAdviceService.java](../study/study-biz/src/main/java/com/zongdiao/study/biz/study/doquestion/service/DoQuestionResultAiAdviceService.java) 的 `buildPrompt`。

### 4.1 Prompt 固定部分

```text
你是学习助手。请根据以下本节测评报告统计，生成本次测评的点评和复盘建议。
要求：
1. 只输出 JSON，不要输出 Markdown、解释或额外文本。
2. JSON 格式必须是对象：summary、strengths、weaknesses、nextActions。
3. summary 不超过80个汉字；strengths 最多2条；weaknesses 最多2条；nextActions 1~3条。
4. 每条 strengths/weaknesses/nextActions 不超过36个汉字。
5. 不得虚构题目、知识点、成绩、日期或学习记录；只能基于输入数据给出具体建议。
6. 语气鼓励但直接，避免空泛口号。
```

### 4.2 动态数据

固定部分之后追加：

```text
报告：标题={reportTitle}，课程={courseCode}，题目分类={questionClassify}
本次概况：总题数={total}，已答={answered}，答对={correct}，答错={wrong}，未答={unanswered}，正确率={accuracyRate}%，总用时秒={totalUseSeconds}
知识点表现（按薄弱优先）：{knowledgePointName}(题数={total}，已答={answered}，答对={correct}，答错={wrong}，未答={unanswered}，正确率={accuracyRate}%);
```

知识点先按答错数降序、正确率升序、题数降序排序，再取最多 10 个；没有有效知识点时填写 `无`。文本字段会先清理换行并截断到接口规定长度。

### 4.3 输出与保存

- Prompt 要求返回对象：`summary`、`strengths`、`weaknesses`、`nextActions`。
- `summary` 不超过 80 个汉字；`strengths`、`weaknesses` 各最多 2 条；`nextActions` 必须有 1～3 条；每条不超过 36 个汉字。
- 当前后端校验还兼容 `{"advice": {...}}` 包装形式；所有文本仍必须是包含中文的合法内容。
- 结果保存到 `do_question_result_ai_advice`，按“学员 + 报告统计指纹 + 模型 + Prompt 版本”复用。

## 5. `GET /student/error_book_ai_advice`：错题本 AI 复盘

实现：[ErrorBookAiAdviceService.java](../study/study-biz/src/main/java/com/zongdiao/study/biz/study/student/service/ErrorBookAiAdviceService.java) 的 `buildPrompt`。

> 状态：当前实现
> 后端 Service：`ErrorBookAiAdviceService`
> `PROMPT_VERSION`：`v2`

错题本 AI 复盘当前做“基于统计的课程级复盘”，不做“题目级逐题讲解”。原因是逐题讲解需要把题干、选项、正确答案、用户答案或解析传给 AI，成本、隐私和准确性风险更高。

### 5.1 Prompt 固定部分

```text
你是学习助手。请根据以下系统已经计算好的错题本数据，生成错题复盘建议。
要求：
1. 只输出 JSON，不要输出 Markdown、解释或额外文本。
2. JSON 格式必须是对象，字段为 summary、mistakeTypes、weakPoints、nextActions。
3. summary 不超过80个汉字，用一句话总结当前错题风险和复习重点。
4. mistakeTypes 是数组，长度 1~3，每项不超过24个汉字，用于概括可能的错误类型，例如“概念理解不稳”“计算过程易错”“审题不够细致”“方法选择不熟”。
5. weakPoints 是数组，长度 1~5，每项不超过24个汉字，必须从“可选薄弱知识点”中原样复制，不得改写、概括或虚构知识点。
6. nextActions 是数组，长度 1~4，每项不超过36个汉字，必须具体、可执行。
7. 不得虚构题目、知识点、成绩、日期或学习记录。
8. 不得改变错题数量、订正状态、掌握度、排序或错题移除规则。
9. 语气鼓励但直接，避免空泛口号。
```

### 5.2 动态数据

固定部分之后追加以下数据：

```text
课程：{courseName}，课程编码={courseCode}
错题总览：错题总数={totalWrongCount}，未订正={unfixedWrongCount}，已订正={fixedWrongCount}，今日新增={todayNewWrongCount}
错题来源：知识点练习={knowledgeWrongCount}，模块练习={moduleWrongCount}，专项练习={specialWrongCount}，模拟题={mockWrongCount}，真题={realWrongCount}
可选薄弱知识点：{knowledgePointName1}、{knowledgePointName2}、...;
重复出错知识点Top5：{knowledgePointName}(错题数={wrongCount}，未订正={unfixedCount});
最近新增错题知识点Top5：{knowledgePointName}(近7天新增={recentWrongCount});
```

没有错题来源或知识点聚合数据时，对应值使用 `0` 或 `无`。可选薄弱知识点由后端从重复出错知识点 Top5 的真实名称生成，AI 只能从该集合中原样选择，不负责重新排序或改写。

### 5.3 建议输出示例

```json
{
  "summary": "当前错题主要集中在函数与数列相关知识点，建议先处理未订正高频错题。",
  "mistakeTypes": ["概念理解不稳", "方法选择不熟"],
  "weakPoints": ["函数单调性", "数列求和"],
  "nextActions": ["先订正未完成错题", "优先复习高频错题知识点", "完成一组同类模块练习"]
}
```

### 5.4 输出与保存

后端返回 VO：

```ts
{
  aiGenerated: boolean
  reused: boolean
  generatedAt: string
  summary: string
  mistakeTypes: string[]
  weakPoints: string[]
  nextActions: string[]
}
```

后端校验：

- `aiGenerated` 由后端设置，不允许模型生成；
- `summary` 必须非空、包含中文、不超过 80 个汉字；
- `mistakeTypes` 长度 1～3，每项不超过 24 个汉字；
- `weakPoints` 长度 1～5，每项不超过 24 个汉字，且必须从后端传入的“可选薄弱知识点”中原样返回；
- 后端会对白名单外的额外 `weakPoints` 做完整匹配过滤和去重，避免模型混入一个概括词就导致整段复盘失败；过滤后至少保留一个真实知识点才算有效；
- 如果过滤后没有任何真实知识点，仍视为 AI 输出无效，不入库并返回业务失败；
- `nextActions` 长度 1～4，每项不超过 36 个汉字；
- 返回 Markdown、额外解释、非法 JSON、空内容、超长内容，或 `weakPoints` 过滤后为空时，视为 AI 输出无效；
- AI 输出无效时不入库，接口返回业务失败，由前端展示不可用和重试。
- AI 校验失败时，后端会在日志中记录截断后的 `rawAdvice`（最多 500 个字符）以及学员和课程标识，便于定位模型实际返回内容；日志不改变前端业务响应。

保存表：

```text
student_error_book_ai_advice
```

复用维度：

```text
学员
+ 课程
+ 错题本统计指纹
+ 模型名称
+ Prompt 版本
```

错题数量、未订正数量、订正表现、知识点聚合、模型或 Prompt 版本变化时重新生成；统计上下文不变时复用已有结果。

## 6. `GET /student/knowledge_point_ai_advice/{knowledgePointId}`：知识点学习建议

实现：[KnowledgePointAiAdviceService.java](../study/study-biz/src/main/java/com/zongdiao/study/biz/study/student/service/KnowledgePointAiAdviceService.java) 的 `buildPrompt`。

> 状态：当前实现
> `PROMPT_VERSION`：`v1`

该接口服务知识点学习页的“AI学习建议”卡片，生成知识点解释、常见易错点、学习建议和下一步行动。知识点是否存在、知识点类型、难度、掌握度、考频和练习统计均由后端确定性逻辑负责，AI 不能改写这些结果。

### 6.1 Prompt 固定部分

```text
你是学习助手。请根据以下系统已经计算好的知识点元信息和学习统计，生成知识点学习建议。
要求：
1. 只输出 JSON 对象，不要输出 Markdown、解释或额外文本。
2. JSON 字段必须为 summary、explanation、commonMistakes、studyTips、nextActions。
3. summary 不超过80个汉字；explanation 不超过120个汉字。
4. commonMistakes、studyTips、nextActions 都是数组，长度为1~3，每项不超过36个汉字。
5. 所有展示文本必须是中文，必须基于输入数据，不得虚构知识点或学习记录。
6. AI 只负责解释和建议，不改变系统统计、掌握度、难度或练习规则。
```

### 6.2 动态输入

固定部分之后追加以下后端已计算的元信息和统计：

```text
课程编码：{courseCode}
章节：{chapterName}
小节：{nodeName}
知识点：{knowledgePointName}
知识点编码：{knowledgePointCode}
难度：{difficultyDesc}（{difficulty}）
历史做题次数：{doQuestionCount}
最近三次练习批次数：{recentPracticeCount}
最近三次绿色结果数：{recentGreenCount}
最近掌握度：{recentMasteryDegree}%
最近掌握状态：{recentMasteryColor}
真题考频年份：{realYears}
```

输入来源为 `KnowledgeInfo`、`StudentInfoServiceImpl.getStudentStudyKnowledgePointInfo(knowledgePointId)` 和 `getStudentStudyDetails(knowledgePointId)`。只传课程/章节/知识点名称、难度、做题统计、最近掌握统计和真题考频年份；不传题干、选项、正确答案、用户答案、解析、手机号、昵称或 token。统计值缺失时使用 `0`，文本或考频缺失时使用 `无`。

### 6.3 输出契约

模型应返回 JSON 对象，也兼容外层包装为 `{"advice": {...}}`：

```json
{
  "summary": "先理解当前知识点的核心概念和适用场景。",
  "explanation": "用简短、易懂的话说明知识点之间的关系，并提醒学习重点。",
  "commonMistakes": ["混淆概念边界", "套用公式前未确认条件"],
  "studyTips": ["先看例题，再整理核心条件"],
  "nextActions": ["完成一组同类练习并订正错题"]
}
```

后端会清理 Markdown 标记、引号边界和换行，并校验：`summary` 为 1～80 个汉字且包含中文；`explanation` 为 1～120 个汉字且包含中文；`commonMistakes`、`studyTips`、`nextActions` 均为 1～3 项，每项为 1～36 个汉字且包含中文。非法 JSON、数组/文本根节点、缺字段、空内容、超长内容或不含中文均视为失败；校验失败只在日志记录最多 500 个字符的截断原始结果，不落库，不返回固定假建议。

### 6.4 保存与复用

有效结果保存到 MySQL 表：

```text
student_knowledge_point_ai_advice
```

每个 `studentId + knowledgePointId` 只保留当前有效记录。复用维度为：

```text
学员
+ 知识点学习上下文 SHA-256 指纹
+ 模型名称
+ Prompt 版本
```

指纹至少包含知识点 id、知识点名、课程编码、章节/小节名、知识点编码、难度、历史做题次数、最近三次练习批次数、最近三次绿色结果数、最近掌握度、最近掌握状态、真题考频年份和 Prompt 版本相关上下文。上下文、模型和 Prompt 版本均未变化时直接复用；统计/元信息、模型或 Prompt 版本变化时调用 AI 并覆盖当前记录。当前不使用 Redis TTL，也不因学习时间经过或重复进入页面强制生成新内容。

## 7. 变更规则

修改任一 Prompt 的角色、业务目标、输入字段、输出格式、长度限制或语气要求时：

1. 同步更新本文档和《产品业务逻辑与规则.md》中的当前实现说明；
2. 修改对应服务的 `PROMPT_VERSION`，例如从 `v1` 升级到 `v2`；
3. 重新验证模型输出清洗、数据库复用和前端失败态；
4. 若输入字段、接口契约或权限变化，继续同步《小程序联调差距分析.md》的 D/E 项。
