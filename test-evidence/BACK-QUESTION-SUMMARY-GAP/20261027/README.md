# 题目摘要字段核对

2026-10-27 连续执行第 4 项评估。状态：分页字段缺失，待 D54／E21；未实施摘要列。

实际只读请求运行中的 `http://localhost:2097/v3/api-docs`，抽取 QuestionPageVo 属性名保存为 `schema-fields.json`，不包含账号或 token。该 schema 没有 questionContent／summary 字段。

源码核对：`study-system-api/.../study/question/vo/QuestionPageVo.java` 只声明 ID、来源、课程、分类／类型／难度、章／节、发布状态和更新时间；`study-system-api/.../common/util/QuestionUtil.java` 的 buildPageField 同样不取题干；`study-system-biz/.../study/question/service/QuestionServiceImpl.java` 将分页结果映射为此 VO。当前不能在列表中渲染真实题干摘要。

未修改后端、未批量逐条请求详情、未用来源伪装摘要。缺口已同步《小程序联调差距分析.md》D54／E21、产品规则 5.9 及 back/UI优化TODO.md。后续字段和富文本／公式／图片格式约定明确后再开发与验证；本项未完成，继续其他前端任务。weapp 本次不涉及。
