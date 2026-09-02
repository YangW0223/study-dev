emba 测试
- [ ] 完整的测试流程(进行中)

TODO
- [ ] 我的购买 是否需要完成
- [ ] 间隔答题的逻辑其他的tab也适用吗?
- [ ] 答题报告现在哪些他tab适用?

Bugfix
- [x] BF-001 weapp: 课程详情(数学)/模块练习, 前面5题全对的情况下, 在第五题时, 会自动切换下一题
- [x] BF-002 [回归通过] weapp: 课程详情(数学)/模块练习，第一组选项全部错误，结束后停留在最后一题
  - 环境：小程序源码当前工作区；微信开发者工具页面已回归
  - 测试数据：数学课程模块练习；账号、学员 id、章节 id 待补充
  - 操作步骤：1. 进入课程详情的模块练习；2. 连续将第一组 5 题全部答错；3. 在全错提示中确认“结束练习”
  - 预期结果：结果保存完成后停留在第 5 题解析页，可继续点击“查看报告”
  - 修复记录：2026-09-02，`ExerciseContainer` 全错结束时保留最后题下标，普通交卷仍从第 1 题回顾；关联产品规则 3.3
  - 自动化验证：`pnpm test`（149 项）、`pnpm lint`、`pnpm typecheck` 通过
  - 页面回归：2026-09-02，用户确认微信开发者工具页面回归通过；具体设备和账号别名未记录
- [ ] BF-003 [待回归] weapp / study: 课程详情(数学)/模块练习，第一组全对跳过第二组后，下一组部分作答时没有继续下发后续组
  - 环境：后端 dev profile、端口 2097；Milvus `question.question_info`；微信开发者工具页面待用同一数据回归
  - 测试数据：当前 dev 题库数学第 1 章对应知识点 53～63；已有测试记录显示学员 33 在 2026-09-02 14:47:03 出现“两组共 10 题、第一组 1 错、第二组 4 错”的复现轨迹；不记录账号手机号、token
  - 前置条件：模块练习首组正常加载；第一组 5 题全部答对，跳过紧邻的第二组后进入下一组；下一组完成部分正确、部分错误
  - 操作步骤：1. 进入数学课程详情的模块练习；2. 第一组 5 题全部答对；3. 在跳过一组后显示的下一组中作答为部分正确；4. 点击组末“继续”并观察 SSE 事件和页面题目数
  - 预期结果：状态机继续尝试下发实际第 4 组；题库足量时页面追加第 3 个显示分组并进入首题
  - 实际结果：旧版本在 `currentGroupIndex=2` 时因叠加 `skipGroupCount` 误判无后续组，直接结束；当前版本已进入第 4 组取题逻辑，但当前数学第 1 章按策略和已做题过滤后不足 5 题，会收到 `no_find_question`，因此仍不会追加题目；修复前前端对该事件静默处理，用户不知道练习为何提前结束
  - 证据：后端历史记录 14:47:03 为 10 条模块题记录，结果序列为第一组 1 错、第二组 4 错；当前 Milvus 第 1 章题量按难度 4/5/6/7/8 为 4/4/3/3/3，且这些难度的已发布题为 0；代码链路为 `DoModelQuestionDto.hasMoreGroups()` → `ModuleQuestionServiceImpl.sendOneGroup()` → 不足 5 题发送 `no_find_question` → weapp `ExercisePage` 按正常结束处理
  - 定位与影响：后端组状态机原 bug已修复；当前页面未追加是题库数据不足（同时属于题库发布数据问题），不是 SSE 拼接或前端追加问题；P1
  - 修复记录：2026-09-02，`DoModelQuestionDto` 以 `currentGroupIndex` 作为唯一组位置，移除 `skipGroupCount` 的重复计算（study commit `f5d4301`）；weapp 在收到 `no_find_question` 时新增“当前题目不足，练习提前结束”提示。已有 `shouldKeepFourthGroupAfterSkippingSecondGroup` 单测。无接口契约变化，back 不涉及
  - 自动化验证：`mvn -pl study-biz -am -Dtest=DoModelQuestionDtoTest -Dsurefire.failIfNoSpecifiedTests=false test` 通过；后端 `/v3/api-docs` 返回 200；weapp `pnpm test`（149 项）、`pnpm lint`、`pnpm typecheck` 通过；页面回归待补足并发布目标章节题库后执行
  - 回归结果：代码回归通过；当前数据不足场景按既有规则正常发送 `no_find_question` 并结束，题库补足后的微信开发者工具回归待执行
