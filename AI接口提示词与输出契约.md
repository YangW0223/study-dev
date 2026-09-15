# AI 接口提示词与输出契约

> 状态：当前实现
> 最后更新：2026-09-15
> 适用范围：学习报告建议、课程学习路径通知、本节测评复盘
> 相关文档：[`小程序AI功能接入规则与规划.md`](./小程序AI功能接入规则与规划.md)、[`后端AI框架前端理解.md`](./后端AI框架前端理解.md)

本文档记录三个面向小程序的 AI 接口当前实际使用的 Prompt、动态数据和输出约束。Prompt 由后端在请求时根据业务统计动态拼接，不是数据库中的固定文本。

## 1. 通用规则

- 三个服务当前的 `PROMPT_VERSION` 均为 `v1`。Prompt 语义发生变化时，必须同步提升对应服务的版本，否则已有 AI 结果可能继续被复用。
- 三个接口都通过 `AiChatService` 将完整 Prompt 作为 user message 发送；当前没有额外的业务 system prompt。
- 学习报告建议和课程阶段通知只把系统已计算的学习统计交给 AI，不传手机号、昵称或 token。
- 本节测评复盘只接收本次报告统计摘要，不接收题干、选项、正确答案、用户答案或解析。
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

## 5. 变更规则

修改任一 Prompt 的角色、业务目标、输入字段、输出格式、长度限制或语气要求时：

1. 同步更新本文档和《产品业务逻辑与规则.md》中的当前实现说明；
2. 修改对应服务的 `PROMPT_VERSION`，例如从 `v1` 升级到 `v2`；
3. 重新验证模型输出清洗、数据库复用和前端失败态；
4. 若输入字段、接口契约或权限变化，继续同步《小程序联调差距分析.md》的 D/E 项。
