# 课程测评设计符合性核对证据

日期：2026-10-29。报告见[当前系统与课程测评自适应学习设计符合性核对](../../../../docs/需求与业务/现状与方案/当前系统与课程测评自适应学习设计符合性核对.md)。

本次只读核对代码、运行中接口清单和本地开发数据，并执行已有定向单元测试。按用户要求仅形成核对文档，未修改业务代码、数据库、原始Word/Excel或现有需求/待办文档。

## 证据文件

- `source-sha256.json`：Word、Excel原件散列。
- `workbook-data.json`：此前审阅时从Excel提取的三个工作表数据，用于复查当前版本对应关系。
- `knowledge.tsv`：本地 `knowledge_info` 的ID、父ID、课程、类型、编码、名称、难度。
- `relations.tsv`：本地知识点ID与编码的关联对。
- `videos.tsv`：视频ID、课程、发布状态、标量知识点ID、多关联知识点ID；不包含视频URL或内容。
- `question-tags.json`：本地Milvus全部330道题的ID、课程、分类、类型、难度、发布状态、知识点、专项、模拟难度及真题年份；不含题干、答案和学员信息。
- `summary.json`：对应关系、题量、发布与资源覆盖汇总。
- `summarize.py`：从上述文件重算汇总，命令 `python3 summarize.py`；只改本目录的汇总文件。
- `api-summary.json`：`http://localhost:2097/v3/api-docs` HTTP 200及相关路由清单；不能证明业务接口已逐条验证。
- `backend-tests.txt`：本次后端测试类与结果摘要，不归档含环境属性的Surefire XML。
- `frontend-audit.md`：前端核对来源、行号、测试命令与结果。

## 核对版本

- study：`0e57863`。
- weapp：`4b964d6`。
- back：`892fcaf`。
- 三个仓库核对前工作区均干净。本次仅运行测试，未修改源码。

## 后端测试命令

在 `study/` 执行：

```sh
mvn -o -pl study-system-biz -am \
  '-Dtest=ComputePointOrModelStrategyServiceImplTest,ComputeSpecialtyStrategyServiceImplTest,ComputeGroupStrategyServiceImplTest,KnowledgeLevelPointStrategyServiceImplTest,KnowledgeLevelModelStrategyServiceImplTest,KnowledgeLevelGroupStrategyServiceImplTest,ModuleQuestionStrategyServiceImplTest,ModuleGroupDecisionTest,ModuleQuestionGroupFlowTest,ModuleQuestionServiceImplTest,ModuleQuestionEarlyFailureTest,KnowledgePointMasteryUtilTest,StudentInfoStudyStageTest,MilvusQuestionFilterShapeTest,VideoRelationshipCompatibilityTest,KnowledgePointIdsShapeTest' \
  -Dsurefire.failIfNoSpecifiedTests=false test
```

结果：107项通过，0失败、0错误、0跳过。Java 21.0.12、Maven 3.9.16。小程序8个测试文件96项通过，命令见 `frontend-audit.md`。

## 只读数据口径

- MySQL：Docker `study-mysql` 的 `study_system`。用容器内既有环境凭据连接，未记录凭据。导出连接显式采用 `utf8mb4`。
- Milvus：本地 `http://localhost:19530/v2/vectordb/entities/query`，`dbName=question`、`collectionName=question_info`。先查询 `count(*)=330`，再限2000条取回全部330条；未使用向量检索或写入接口。
- Milvus REST响应中 `knowledge_point_ids` 是 `Data.LongData.data` 包装，统计脚本先解包，再与MySQL ID核对。
- 知识点名称取Excel“修改后”行的C/B/A最后非空层级，不将合并单元格造成的空白当作名称缺失。
- 158个数学知识点以Excel“修改后”的编码集合限定，排除 `e2e_strict_mastery_v1` 额外测试点；全库统计仍包括E2E课程。
- 视频覆盖合并旧标量关联和多知识点关联去重；仅证明数据库发布状态和对应关系，未验证文件播放或内容质量。
- 这是本地开发库快照，不外推生产库，也未以其代替登录后业务HTTP回归。

## 验证边界

未执行生产核对、微信开发者工具/真机回归、真实AI调用、实际学员交卷或全量测试。当前规则的定向测试通过，不表示与2025年初稿完全一致，也不表示上线验收通过。
