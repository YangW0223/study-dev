# STUDY-MILVUS-FILTER：取题过滤式形状用例的反向对照

交付项：`study/study-biz/src/test/java/com/zongdiao/study/biz/study/question/service/MilvusQuestionFilterShapeTest.java`（9 条）。
关联登记：`../../bugfix.md` BF-048（知识点练习用数组全等，实测漏掉多知识点标注的题）。

## 结论

基线 **9/9 绿、rc=0**；五个变异**全部被杀**，每个都只红在它该红的那一条用例上；恢复态 rc=0。
变异只施加在隔离副本 `/tmp/studymut`（`git archive HEAD` 导出 + 拷入本次新测试文件），**共享工作树全程未施加变异**，事后 `git status` 只剩本文件那一个未跟踪测试。
全量单测（含本批）：`mvn -o -pl study-biz -am test` → **246 条、0 失败、BUILD SUCCESS**。

| 变异 | 改了什么（生产码） | 红在 | rc |
| --- | --- | --- | --- |
| N1 | `SimulationQuestionServiceImpl` 去掉 `if (StrUtil.isNotBlank(courseCode))` 守卫，无条件拼 `course_code` | 「模拟题带与不带课程的两个分支」—— 空白课程码被拼成 `course_code == "  "` 恒不命中 | 1 |
| N2 | `QuestionClassifyEnum.SPECIAL` 的值 `"special"` → `"specialty"`（模板里是写死的字面量） | 「三个入口的classify字面量仍与枚举一致」 | 1 |
| N3 | `KnowledgePointQuestionServiceImpl` 的 `knowledge_point_ids == [{}]` → `array_contains_any(...)` | 「知识点练习现状是数组全等而非包含_BF048」 | 1 |
| N4 | `SpecialtyQuestionServiceImpl` 给 `specialtyName` 加双引号转义 | 「名字里的双引号现状是原样拼进表达式」 | 1 |
| N5 | `RealQuestionServiceImpl` 的 `course_code == ` → `!= ` | 「真题带课程时的整条过滤式」（完整串相等，不是 contains） | 1 |

## 与既有测试的分工（不重复覆盖）

`QuestionPublishFilterTest`（BF-026 那批）断的是"发布闸门在不在、原谓词有没有被整条换掉"，用的是 `contains`。
本文件断**完整字符串相等**，补的是它看不见的三类：可选 `course_code` 拼接的两个分支、模板里写死的 `question_classify` 字面量与枚举是否同源、以及数组比较符的语义（BF-048）。
N2 的读数正好说明两者互补：改枚举值时**只有**一致性用例红（整条串的用例仍绿，因为模板里的字面量没变）—— 这正是"字面量写死"的漂移形状。

## BF-048 的实测依据（运行中的 dev 集合，只读查询）

库 `question` / 集合 `question_info`，经 Milvus REST v2（`dbName` 参数）查询，**不写入、不重启、不碰共享容器**：

| 知识点 | `knowledge_point_ids == [k]` | `array_contains_any(..., [k])` | 差 |
| --- | --- | --- | --- |
| 53 | 16 | 46 | 30 |
| 54 | 6 | 26 | 20 |
| 56 | 6 | 16 | 10 |
| 55 / 57 / 58 / 61 | 6 / 6 / 6 / 12 | 与左同 | 0 |

全库已发布题 298 条。字段类型是 `List<Long>`（`Question.java:90`），所以 `== [53]` 是**整个数组相等**，只命中"恰好只挂 53"的题。
知识点练习服务在结果不足 3 道时抛 `QUESTION_EMPTY`（`AssertUtil.isTrue(... size < three ...)`），所以**库存够也可能被误判成"暂无题目"** —— 这就是当初立项时说的"库存不足 vs 误判无题"分界，现在有数了。
模块练习用的是 `array_contains_any`，同一字段两种语义；`== [{}]` 那行早于 BF-026（那次只是给它追加发布闸门），不是近期有意改的。

**修法没动**：改成 `array_contains_any` 会扩大取题范围（53 从 16 → 46），属于产品口径（"这个知识点的练习"要不要含跨知识点题），等用户拍。本文件的 N3 用例保证：**谁改这行都必须同时改台账**。

## 顺带记录：表达式里没有任何转义

`specialty_name` / `courseCode` / `real_year` / `simulation_difficulty` 都是 `StrUtil.format` 原样拼进 Milvus 表达式，值里带一个双引号就会改变表达式结构（N4 就是给"加转义"这个改动准备的哨兵）。
这些值目前来自管理后台录入与课程配置，不是学员可控输入，所以按现状记录、不单列缺陷；若哪天把专项名/年份开放给 C 端传入，这条要重新评估。

## 输入身份与环境

见 [inputs.json](inputs.json)：study HEAD、副本构建方式、被测/被变异文件散列、命令、JDK/Maven 版本、逐轮退出码与被红用例名。
`sha256.txt` 在本目录最后一次改动之后重算。原始日志在 `logs/`（`baseline.log`、`N1..N5.log` + `.rc`）。
