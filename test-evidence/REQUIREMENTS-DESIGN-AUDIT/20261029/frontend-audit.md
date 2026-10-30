# 前端 / 管理后台符合性审计摘要

> 审计范围：`weapp/`、`back/` 的当前源码与接口消费；对照
> `/Users/yang/Desktop/Projects/emab/docs/系统文档/课程体系测评与自适应学习需求逻辑分析.md`，并以当前产品规则、联调文档及已确认的后端基线为准。
>
> 审计日期：2026-10-29。只读审计，未修改源码；本文件只保存前端/后台侧证据，后端规则由主审复核。

## 1. 仓库基线与定向测试

| 仓库 | HEAD | 工作区 | 结论 |
| --- | --- | --- | --- |
| `weapp/` | `4b964d6` | clean | 本次没有前端源码改动 |
| `back/` | `892fcaf` | clean | 本次没有后台源码改动 |

已执行的定向测试（本次不重复执行）：

```text
pnpm test tests/utils/exerciseReport.test.ts tests/utils/exerciseResult.test.ts tests/utils/moduleReportFixture.test.ts tests/services/learn.test.ts
4 files, 62 tests passed

pnpm test tests/utils/mastery.test.ts tests/utils/knowledgeTree.test.ts tests/utils/learnPath.test.ts tests/utils/knowledgePointAiAdvice.test.ts
4 files, 34 tests passed
```

这些测试证明报告快照、结果映射、掌握度/知识树、学习路径及 AI 建议的纯前端逻辑可通过；不等同于微信开发者工具的页面回归，也不证明后端数据库、SSE、视频资源或运营配置已经齐全。

## 2. 结论总览

| 范围 | 前端/后台证据 | 判定 | 需要主审关注 |
| --- | --- | --- | --- |
| 五类练习入口与学习路径 | 课程详情有 `special/module/mock/real/points/errors` 六个 tab，其中前五个是五类练习；学习路径为 `points → module → special → mock → real` | **已满足（当前入口层）** | `errors` 是错题本附加入口，不应计入五类练习 |
| 知识点颜色/图谱 | 前端消费后端 `masteryLevel`，知识树将仅 `stable_pass` 视为已掌握；当前 E19 已确认“无绿→尚未达标”，前端没有自行改成“仅红才加强” | **已满足当前规则；文档有旧正文差异** | `docs/产品业务逻辑与规则.md:168` 的旧文字与 E19 结论不同，不能据此判当前代码 bug |
| 连续失败后的 failed/check、视频、1V1 | check API 只有生成文件，业务代码未找到调用；知识点页只能直接取已有视频，未找到失败后推荐弹窗/1V1 可操作闭环 | **未找到证据 / 高风险缺口** | AI 建议文字“先看视频”不是失败触发，也不是可点击的 1V1 闭环 |
| 单次练习的知识点汇总与颜色 | 每题发送自己的 `knowledgePointIds`；提交结果时取所有题目知识点并集，按一次批次提交；报告另算本地每知识点正确率 | **部分满足，需确认展示口径** | 后端返回的 `knowledgePointColor` 在当前 ExerciseContainer/report 未被消费；不能把本地正确率当后端批次颜色 |
| 专项/套卷题量、计时、超时 | 前端按接口实际返回列表练习；仅有正计时 elapsed timer，`outTimeQuestionCount=0`、`doQuestionOutTimeFlag='no'`，没有固定 3/L6/25 或倒计时 | **按当前基线为已知设计；与旧初稿不同** | 若最终要求固定题量或限时，应先确认产品规则，再补前后端契约；不宜直接定现代码 bug |
| 报告评分 | 当前报告按本次本地快照统计已答/正确/未答，并按 `>=90/75/60` 给评价；未显示后端批次颜色 | **部分满足** | 后端评分/颜色若是最终权威，报告缺少消费与对账；当前 fixture 明确未答不计错 |
| 长期学员等级、路径推荐 | 有掌握度/学习路径组件，路径是固定五阶段；未找到长期等级状态机或按长期画像动态推荐 | **部分满足 / 未找到长期闭环** | 不能把五阶段卡片等同于长期学员等级与个性化推荐 |
| 每日计划、复习提醒 | 有报告、错题本、阶段通知等页面/文案，但未找到每日计划生成、复习周期调度或提醒发送闭环 | **未找到证据** | 现有报告/错题页不能替代 7/15/30/60/90/180 天复习计划 |
| 积分、奖励、兑换 | `weapp/src`、`back/src` 全库检索未找到积分账户、奖励、兑换 UI/API | **未找到证据** | 若属于当前版本，应补需求、接口、权限、流水及后台配置，不只是补入口 |
| 后台知识点/题库/视频字段 | 有知识点、题目基础字段和视频多知识点绑定；视频未见时间片段/题号/切片字段 | **部分满足** | 视频资源“已上传”不等于可按题号或时间段推荐 |

## 3. 入口、流程与知识点状态证据

### 3.1 五类练习入口

- `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/detail/components/CourseStageTabs/index.tsx:5-15` 定义 `special`、`module`、`mock`、`real`、`points`、`errors` 六个 tab。
- `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/detail/index.tsx:124-155` 按 tab 渲染专项、模块、模拟、真题、知识点和错题面板。
- `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/exercise/index.tsx:180-216` 将这些入口映射到模块、列表、知识点、专项、真题、模拟练习路由。
- `/Users/yang/Desktop/Projects/emab/weapp/src/utils/learnPath.ts:3-21` 的阶段顺序为知识点、模块、专项、模拟、真题；`LearningPathCard` 在 `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/detail/components/LearningPathCard/index.tsx:49-64` 负责点击进入。

因此“入口存在”与“每个入口的内容/规则完整”要分开看：入口层已接通，专项/套卷题量、计时和报告口径仍是后续核对重点。

### 3.2 知识点等级、颜色、图谱

- `/Users/yang/Desktop/Projects/emab/weapp/src/utils/mastery.ts:72-95` 显示前端可识别五档：稳定达标、初步达标、达标不稳、尚未达标、未评估；实际等级来自后端 `masteryLevel`，不是前端猜测。
- `/Users/yang/Desktop/Projects/emab/weapp/src/utils/knowledgeTree.ts:50-78` 使用后端 `recentMasteryLevel`、练习数和掌握数；只有 `stable_pass` 标为掌握。
- 针对“知识点 2/3 为黄”的反证：全库结果没有发现前端为知识点 2、3 各自发起独立结果批次或各自覆盖颜色的接入；在一次练习提交中，所有题目的知识点被合并为一个批次（见 4.1）。因此，若当前规则是“一批结果的颜色同时作用于该批关联知识点”，前端没有漏掉单点黄的接入；若需求要求知识点 2/3 分别得出独立颜色，当前前端不支持，属于待确认的接口/统计口径差异。
- E19 已确认“无绿→尚未达标”，当前前端消费后端 `masteryLevel` 与该结论一致。旧正文 `/Users/yang/Desktop/Projects/emab/docs/产品业务逻辑与规则.md:168` 仍写“最近红色”，应作为文档同步项，不应把当前代码直接定为缺陷。

## 4. 练习结果、失败补学、视频与报告

### 4.1 知识点并集与批次颜色

- `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/exercise/components/ExerciseContainer/index.tsx:404-419`：逐题提交 `/do_question` 时使用该题自己的 `knowledgePointIds`。
- 同文件 `:428-445`：提交 `/do_question_result` 时用 `Set` 合并所有已提交题目的 `knowledgePointIds`，并传 `questionCount`、`doQuestionResults`。
- `/Users/yang/Desktop/Projects/emab/weapp/src/services/learn.ts:224-247` 的 `DoQuestionResultSummary` 类型含 `knowledgePointColor`，但 ExerciseContainer 仅 `await submitDoQuestionResult(...)`，没有把该返回颜色写入报告状态或按知识点渲染。
- `/Users/yang/Desktop/Projects/emab/weapp/src/utils/exerciseReport.ts:179-221` 及 `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/report/index.tsx:393-419` 另行从本次快照计算各知识点正确率，属于报告统计，不是后端批次颜色。

结论：题目知识点并集的提交链路存在；“一批颜色作用于全部关联知识点”的后端基线也能被前端正确提交。但前端没有展示/对账后端返回的 `knowledgePointColor`，所以报告无法证明用户看到的是后端过线色。这里不能把“本地 60%/80%”直接解释为“红/黄/绿”。

### 4.2 failed/check、连续失败、视频、1V1

- `/Users/yang/Desktop/Projects/emab/weapp/src/services/gen/doQuestionResultInfoController.ts:46-61` 只有生成的 `doQuestionResultCheckUsingGet`（`GET /do_question_result/check`）定义；全库未找到业务层调用或弹窗触发。
- 知识点页 `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/point/index.tsx:55-89` 取知识点详情/视频/AI 建议，`:102-124` 直接渲染播放器；这不是“连续失败后触发”的闭环。
- `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/point/components/PointVideoPlayer/index.tsx:64-79` 没有视频 URL 时只显示“视频资源暂未接入”。
- `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/point/components/KnowledgePointAiAdviceCard/index.tsx:57-80` 和 `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/detail/components/ErrorBookPanel/index.tsx:96-103` 主要展示 AI/错题建议文本，未提供失败触发、视频推荐列表或 1V1 跳转动作。
- 已有前端接口注释中的 `selectOne` 历史描述不作为当前缺陷；后端 2026-10-28 已更新多知识点关联，须按当前接口与运行数据复核。

反证结果：现有知识点视频播放是“进入知识点页后直接播放已配置资源”，现有 AI 建议是“展示文字”；全库未发现 `failed`/`check` 被接入失败弹窗、视频推荐或 1V1 服务。因此“失败→补学动作→再练习→颜色更新”的完整闭环不能判已满足。

### 4.3 题量、计时、超时与报告评分

- `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/exercise/index.tsx:102-110` 的 `applyQuestionList` 接受接口返回的非空列表，没有前端固定 3、L6 或 25 题校验。
- `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/exercise/components/ExerciseContainer/index.tsx:209-215` 仅递增 elapsed timer；`:404-438` 提交 `doQuestionOutTimeFlag: 'no'`、`outTimeQuestionCount: 0`。
- `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/exercise/index.tsx:252-272` 的订正流程同样传 `outTimeFlag: 'no'`。
- `/Users/yang/Desktop/Projects/emab/weapp/src/services/learn.ts:573-587` 的模拟难度只有 `1/2/3`，`MockPracticePanel` 只显示简单/中等/困难；`SpecialPracticePanel`（`:14-29`）和 `RealPracticePanel`（`:13-29`）只是选择接口返回的专项/年份。
- `/Users/yang/Desktop/Projects/emab/weapp/src/utils/exerciseReport.ts:237-275` 的前端评价阈值为 `>=90/75/60`；报告当前快照由 `/Users/yang/Desktop/Projects/emab/weapp/src/subpackages/learn/pages/report/index.tsx:166-203,247-250` 展示。测试 fixture `/Users/yang/Desktop/Projects/emab/weapp/tests/utils/moduleReportFixture.test.ts:142-183` 固定了“6 题、已答 5、正确 3、错误 2、未答 1、60%，未答不计错、outTime 0”的当前口径。

因此：前端确实没有“套卷限时/固定题量/超时计错”；如果当前产品规则是不限时、按接口题量和未答不计错，这属于当前设计；如果仍以旧初稿的固定题量/时限/45/52.2/60 评分为准，则是文档与实现差异，需先定版，不能将歧义直接记为 bug。

## 5. 长期等级、每日计划、复习、积分：反证核对

### 5.1 长期学员等级与路径推荐

已找到的仅是：

- `mastery.ts` / `knowledgeTree.ts` 的知识点掌握等级消费；
- `learnPath.ts` 的固定五阶段路径与阶段卡片。

未找到长期学员等级实体、等级升级/降级记录、按长期画像计算路径的 API 消费，也未找到将每日完成度写回长期路径推荐的页面闭环。因此不能把固定学习路径卡片误判为“长期学员等级与动态推荐已完成”。

### 5.2 每日计划与复习提醒

全库检索到报告、错题本、学习阶段通知和 AI 建议等相邻能力，但没有形成以下闭环的证据：生成每日计划 → 记录计划任务 → 根据掌握度排复习日期 → 到期提醒/推送 → 完成后更新计划。现有页面不能替代 7/15/30/60/90/180 天周期调度；此项判定为“未找到证据”，不是对现有报告或错题本的否定。

### 5.3 积分奖励兑换

`weapp/src` 与 `back/src` 全库未找到积分账户/流水、奖励配置、兑换订单、兑换结果或对应权限页面/API。检索到的 SVG `points` 等字符串不是业务功能证据。若积分属于当前版本，这是高风险的整条能力缺口，不是漏掉一个页面入口。

## 6. 管理后台资料与字段

- 知识点字段：`/Users/yang/Desktop/Projects/emab/back/src/views/course/knowledge/details/form.vue:52-88` 有名称、编码、难度等。
- 题库字段：`/Users/yang/Desktop/Projects/emab/back/src/views/course/question/form.vue:36-107` 有来源、课程、章节、知识点/节点、分类、题型、难度；`:336-368` 有知识点/专项/模拟/真题相关规则。
- 视频字段：`/Users/yang/Desktop/Projects/emab/back/src/views/course/video/upload.vue:49-90` 支持视频名、多个知识点 ID、排他绑定、描述、预览。
- 全库未找到视频 `startTime/endTime`、题号、题目时间段/片段等字段。因此当前后台能维护“视频绑定哪些知识点”，不能证明能维护“视频的可推荐切片/题目位置”。

## 7. 给主审的高风险差异与不应误报项

### 高风险差异（建议 root 复核）

1. `check` API 未接入任何前端业务闭环；连续失败后的补学、视频推荐、1V1、再练习链路没有前端证据。
2. 结果提交确实合并所有题目知识点；后端 `knowledgePointColor` 类型存在但未进入当前报告 UI，批次颜色与本地知识点正确率可能被用户混看。
3. 当前练习没有固定题量/倒计时/超时计错；报告依赖前端快照，未答和后端批次评分需要对账。
4. 每日计划、周期复习提醒、积分奖励兑换在 weapp/back 未找到业务闭环；若属于本期范围，应补接口、数据、权限和验收场景。
5. 后台视频缺少时间片段/题号维度，无法仅凭“视频已上传/已绑定知识点”证明推荐颗粒度满足需求。

### 不应直接判为当前代码 bug

1. “知识点 2/3 应各自单独变黄”：当前批次并集/统一颜色是已有后端基线；是否改为逐知识点颜色需产品确认。
2. “专项固定 3、L6”或“套卷必须限时”：当前前端没有这些约束，但这是旧初稿与当前不限时/接口驱动设计的差异，先确认最终规则。
3. “无绿仍应待加强”：E19 的后续确认已明确无绿→尚未达标，当前前端消费后端等级的方向正确；仅需同步旧产品规则正文。
4. `selectOne` 历史注释：后端多知识点关联已更新，不能只凭旧注释判当前功能缺陷。

