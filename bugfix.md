emba 测试

- [ ] 完整的测试流程(进行中)

TODO

- [ ] 我的购买 是否需要完成
- [ ] 间隔答题的逻辑其他的tab也适用吗?
- [x] 答题报告适用范围已明确：课程详情的知识点/专项/模拟/真题/模块，以及错题本/收藏进入的练习均生成本次报告；报告内容按本次快照展示，和当天历史汇总分离。2026-09-02 已在 weapp 落地，页面回归待执行

Bugfix

  - weapp
    - [ ] BF-006 [待回归] weapp / 课程详情 / 学习路径：长 AI 通知向上遮挡路径节点
      - 环境：2026-09-10 用户提供课程详情截图；具体基础库、设备、后端 profile 待页面回归时补充；本次修复基于 weapp 当前未提交工作区
      - 测试数据：数学课程（courseCode=math）；截图通知包含已练习 8 个知识点、掌握 1 个；账号/学员 id 未提供，不操作数据库
      - 前置条件：阶段接口与 AI 通知接口返回成功，正文换行达到 3 行或更多
      - 操作步骤：1. 进入数学课程详情；2. 等待截图中的长通知出现；3. 观察模拟题训练、真题训练节点下方副标题与通知的交叠
      - 预期结果：完整显示路径与通知，通知位于路径下方，长正文向下撑高卡片
      - 实际结果：通知从底部向上扩展，覆盖路径节点副标题（用户截图已复现）
      - 证据：用户本轮截图；源码原 `.learning-path-card` 固定 `aspect-ratio: 656 / 394`，`&__notice` 绝对定位并 `bottom: 13px`，文字变多不撑高卡片
      - 定位与影响：前端布局，P2；AI 文案长度增加暴露原固定高度问题
      - 修复记录：2026-09-10，`LearningPathCard/index.tsx` 与 `index.scss` 增加独立路径图容器，通知进入正常文档流并完整换行；同时按已确认规则取消固定兜底，加入加载、失败重试，见产品规则 3.5、《[小程序AI功能接入规则与规划.md](../study/docs/小程序AI功能接入规则与规划.md)》5.1/6 节和联调 E12。后端接口/back 不涉及，超时联动待完善项另见 D40/E13
      - 自动化验证：`pnpm test`（180 项）、`pnpm lint`、`pnpm typecheck`、`pnpm build:weapp` 通过；正文边界及请求顺序、防重复、失败重试、旧响应丢弃均有纯逻辑测试。构建有 Sass @import 弃用和 bundle 大小/分包建议警告，无编译错误
      - 回归结果：待微信开发者工具/真机验证截图同文案、短文案、80 字正文及小屏下无覆盖；补充加载→成功、失败→重试、通知点击/节点点击及离开页面返回场景。自动化检查不等于视觉回归通过
    - [x] BF-001 [回归通过] weapp / 课程详情(数学)/模块练习：前面 5 题全对的情况下，第五题自动切换到下一题
      - 环境：原始报告未记录开发者工具与基础库版本、后端 profile；本次回归（2026-09-23）用的是微信开发者工具 `2.01.2510290` + 基础库 `3.17.3`、后端 dev profile 端口 2097、`../weapp-dist` dev 产物
      - 测试数据：数学课程（`courseCode=math`）课程详情 → 模块练习 tab → 第一个模块；本组 5 题全部答对（第 1–4 题正确项 A、第 5 题 C）；账号为测试账号别名，不记录手机号、token
      - 前置条件：已登录并进入模块练习，`GET /module_question/{chapterId}/{level}` SSE 建流成功，本组 5 题均已作答
      - 操作步骤：1. 进入课程详情的模块练习；2. 依次作答本组 5 题且全部答对；3. 在第 5 题（组末）作答后不点「继续」，观察页面
      - 预期结果：停留在第 5 题解析页，不自动推进；由用户点击「继续」才进入等待态「正在加载下一组题目」并锁定操作，下一组到达后再推进；全对跳组不 toast。依据 `产品业务逻辑与规则.md` 的「模块练习的分组与答题流程（当前实现，2026-09-02 修订）」一节（原文：「组末确认继续后，前端显示“正在加载下一组题目”并锁定操作」，等待态在点击之后才出现）
      - 实际结果：答完第 5 题后页面自动切到下一题，用户未点击任何推进入口
      - 证据：组末推进决策现集中在 `../weapp/src/utils/modulePractice.ts` 的 `resolveModulePendingProgress`（其注释写明「pending 题后已有新题时，无论上一组全对还是部分正确，都继续尝试下一组；只有没有新题且流明确结束时才结束」），页面侧消费在 `../weapp/src/subpackages/learn/pages/exercise/components/ExerciseContainer/index.tsx`。原始缺陷的复现截图/录屏未留存
      - 定位与影响：weapp 前端模块练习组末状态机；P2
      - 修复记录：引入该状态机与决策用例的是 weapp 提交 `ace9511`（2026-09-03，`test(模块练习): 增加状态机决策测试`，抽取模块分组/SSE 推进/交卷防重决策，新增 `src/utils/modulePractice.ts` 176 行与 `tests/utils/modulePractice.test.ts` 162 行，同时改写 `ExerciseContainer/index.tsx`）。**该提交信息未点名 BF-001，是否即本条的针对性修复待确认**
      - 自动化验证：`../weapp/tests/utils/modulePractice.test.ts:53`「完整组末进入等待，SSE 即使已预取下一组也不会自动跳题」直接锁住本条行为；相邻的 `:96`「跳过第二组后的下一实际组到达时仍推进，不会提前结束」与 `:107`「没有下一题且流未结束时继续等待；题库不足正常收卷」覆盖跳组与收卷分支。E2E 侧原先没有能复现本条的场景（`03-module-practice` 每步都自己点底部按钮推进，「没点就跳题」在它自己的流程里看不出来，单靠 03 绿不能关闭本条）；2026-09-23 已把它固化成 `../weapp/scripts/e2e/scenarios/10-module-group-end.mjs`，`--only=10` 与全量均通过 30 条断言（2026-09-23 全量 10/10 绿、187 条），并在静置前先确认下一组已由 SSE 推到，避免「没有下一组所以当然不跳题」的空转
      - 回归结果：2026-09-23 页面回归通过（微信开发者工具模拟环境）。用一次性探针 `/tmp/bf001-page-regression.mjs` 复用 `../weapp/scripts/e2e/` 运行时执行（当时未进仓库；同一断言已于同日固化成场景 `10-module-group-end`，复跑用 `STUDENT_MOBILE=… pnpm e2e -- --only=10`）：按 SSE 包里的 `questionAnswer` 逐题选到正确项，本组 5 题全对；**第 5 题作答后不做任何点击静置 9s**，期间断言 `.exercise-answer` 仍在（未跳题）且 `.exercise-container__group-loading` 不存在（未点就不进等待态）；随后点「继续」才推进到下一组首题。为避免「下一组没推所以当然不跳题」的空转，静置前先确认 SSE 已推第二组，实测事件序列 `one_group → one_group_question_all_success → one_group`，即**下一组已在页面上、仍未自动跳题**。同时成立的两点：静置期原生弹窗 0 次（全对跳组不 toast）、`POST /module_question` 5 次全 2xx（无 BF-008 复发）。截图 `../weapp/.e2e-shots/bf001--bf001-group-end.png`（停在第 5 题解析页、正确项 C 高亮）与 `bf001--bf001-next-group.png`（点继续后第 6 题）。未覆盖：真机（本条只在开发者工具模拟器验证）；多选题/材料题的全对路径（探针遇到非单选会判 DATA，本次 5 题均为单选）
    - [x] BF-002 [回归通过] weapp: 课程详情(数学)/模块练习，第一组选项全部错误，结束后停留在最后一题
      - 环境：小程序源码当前工作区；微信开发者工具页面已回归
      - 测试数据：数学课程模块练习；账号、学员 id、章节 id 待补充
      - 操作步骤：1. 进入课程详情的模块练习；2. 连续将第一组 5 题全部答错；3. 在全错提示中确认“结束练习”
      - 预期结果：结果保存完成后停留在第 5 题解析页，可继续点击“查看报告”
      - 修复记录：2026-09-02，`ExerciseContainer` 全错结束时保留最后题下标，普通交卷仍从第 1 题回顾；关联产品规则 3.3
      - 自动化验证：`pnpm test`（149 项）、`pnpm lint`、`pnpm typecheck` 通过
      - 页面回归：2026-09-02，用户确认微信开发者工具页面回归通过；具体设备和账号别名未记录
    - [x] BF-004 [回归通过（2026-09-29：场景 12/14 复跑 95 条 + 纯函数层五个变异全被杀；真机未验）] weapp / 课程详情(数学)/模块练习：题量不足提前结束时点击“查看报告”切回第一题且报告未打开
      - 环境：小程序源码当前工作区；微信开发者工具页面待回归；后端 dev profile、端口 2097
      - 测试数据：沿用 BF-003 的数学第 1 章题库不足场景；账号、学员 id、章节 id 不写入敏感信息
      - 前置条件：模块练习已加载至少一组题；后端因 `no_find_question` 正常结束；当前最后一题已作答并显示解析
      - 操作步骤：1. 在题量不足提示后观察最后一题下方按钮；2. 点击“查看报告”；3. 观察题目位置和页面跳转
      - 预期结果：结果保存完成后直接进入本次练习报告，报告使用本次提交快照；不应先切到第 1 题，也不需要再次点击按钮
      - 实际结果：此前点击按钮仍走通用交卷逻辑，保存后把 `currentIndex` 重置为 0，但没有继续调用报告跳转，页面停在第 1 题
      - 证据：代码链路为 `handleEndAction` → `handleSubmitPaper(true)`；`handleSubmitPaper` 普通交卷分支固定 `setCurrentIndex(0)`，且没有保存完成回调连接 `handleFinish`
      - 定位与影响：weapp 练习页保存完成与报告导航的状态竞态；结果已保存但用户无法查看本次报告；P1
      - 修复记录：2026-09-02，`ExerciseContainer` 增加保存完成回调和回调等待 ref；“查看报告”保存完成后直接调用报告导航，保存中点击也会排队到保存完成后执行，并在该路径保留当前最后一题下标。无接口契约变化，study/back 不涉及
      - 自动化验证：weapp `pnpm test`（149 项）、`pnpm lint`、`pnpm typecheck` 通过；`git diff --check HEAD` 通过；~~微信开发者工具页面回归待执行~~ → **2026-09-29 复跑通过**（见下面回归结果）
        - 2026-09-29 补齐本条一直缺的**反向对照**：把"交卷保存完成后停在第几题"这段决策从组件抽成纯函数
          `src/utils/modulePractice.ts` 的 `resolveSubmitReviewIndex({ streamEndReason, hasReportCallback, currentIndex })`
          （做法与 BF-030 抽 `isModuleReportEntryAtLastQuestion`、BF-010 抽 `resolveModuleContinue` 同形 ——
          这段判断依赖 React 状态推进，页面里点不出来），组件 `ExerciseContainer/index.tsx:502-506` 只报事实。
          新增 5 条用例：`tests/utils/modulePractice.test.ts` 29 → **34 条**；weapp 全量 601 → **606**，`pnpm lint`/`pnpm typecheck` 干净。
        - **五个变异全部被杀**（`../study-dev/mutation-evidence/FIX-BF004/`，含 `fix.patch`、`sha256.txt`、五份 `mutation.patch` + `logs/mutant.log`、基线与页面日志）：
          ① **去掉 `hasReportCallback` 判据（等于这次修复没做过）** → 红 2 条，读数 `expected +0 to be 4`、`expected +0 to be 3`
          —— 就是 BF-004 登记的原症状"保存完却退回第 1 题"；② 去掉 `'all-wrong'` 判据 → 红 1 条（那是 BF-002 的保留最后一题）；
          ③ 无条件停当前题 → 红 1 条 `expected 4 to be +0`（普通交卷不再从第 1 题回顾）；④ 去掉 `Math.max(0, …)` →
          红 1 条 `expected -1 to be +0`；⑤ **过度收口**（判据写成"有任何收场原因就停当前题"）→ 红 2 条。
          每个变异后都按散列恢复（`modulePractice.ts` = `bfb4c666…`）。
      - 回归结果（**2026-09-29 开发者工具模拟环境通过，一次点击进入报告**）：
        - 场景 12（**真后端**）：`S.exercise.footerButton`「查看报告」点一次 → 断 `ctx.expect.path('learn/pages/report')`
          → 48 条断言、15.1s 全绿，条数与 09-26 记录逐条一致。
        - 场景 14（mock 流以 `no_find_question` 收场 = 本条登记的"题库不足提前结束"前置）：末题点一次 →
          断落报告页 + 不停在「正在加载下一组题目」+ 汇总只提交一次 + 报告路由参数 → 47 条、32.1s 全绿。
          开局一步 automator 导航未生效由页面内 `wx.reLaunch` 兜住（记一条 BF-009 降级），不改本条结论。
        - 因此**不再需要 BF-003 那套"手工补题再走一遍"的前置**：14 用受控推流就能确定性造出同一条收场，
          12 用真后端覆盖了"点一次即进报告"的落点，两条合起来对上本条预期"结果保存完成后直接进入本次报告，
          不应先切到第 1 题、也不需要再次点击"。
        - **一处诚实边界**：12/14 这轮绿跑在**抽纯函数之前**的已提交产物上；抽函数是行为等价重构，
          改完没在同一产物上复跑（复跑只会量到旧代码，见下一条）。构建权归一后应补一次 `--only=12,14`。
        - **页面级变异今天试过、作废**，原因记在这里免得后来者重踩：把 `ExerciseContainer:490` 那条
          `reportCallback = reportAfterSaveRef.current ?? afterSave` 改哑后跑 14 **仍 47 条全绿**——绿本身不可信；
          于是加 ASCII 哨兵 `'BF004MUTANTMARKER'` 重做，**轮询 `../weapp-dist` 8 分钟零命中**，而同期含
          `ExerciseContainer` 的 `subpackages/learn/pages/exercise/index.js` mtime 从 11:03 前进到 11:23、
          15 分钟内有 58 个产物文件被重写 ⇒ **mtime 新、内容旧**（`weapp/AGENTS.md` 记过的"静默陈旧"形态，
          这次发生在共享 watch 上）。持有构建的是另一会话的 `pnpm dev:weapp --watch`（PID 10359），
          按同一约定不能清整个 webpack 缓存桶、不能再跑一次性构建、也不去 kill 别人的进程。
          ⇒ 判读口径：**共享产物归别人持有时，页面级变异两侧都不可信**（绿是假绿）。本轮源码每次实验后
          按散列恢复（`73e3099…`），产物始终没被写进变异，另一会话未受影响。
      - 状态：**回归通过（模拟器 + 纯函数层五个变异；真机未验，原现象在模拟器即可复现、走同一段前端代码）**
    - [ ] BF-005 [E2E 回归通过，真机待验] weapp / 课程详情(数学)/模块练习：存在未选择题时无法继续到下一组
      - 环境：小程序源码当前工作区；微信开发者工具页面待回归；后端 dev profile、端口 2097
      - 测试数据：沿用 BF-003 的数学第 1 章模块练习题库和测试账号别名，不记录手机号、token
      - 前置条件：模块练习首组正常加载；即时解析已开启；SSE 会话正常
      - 操作步骤：1. 进入模块练习；2. 在第一组中跳过至少 1 道题不选择答案，可通过滑动继续或直接使用下一题；3. 完成该组其余题目；4. 点击组末“继续”并观察下一组加载
      - 预期结果：未选择题允许通过“下一题”跳过；到组末点击“继续”或左滑时，若本组有未答题弹窗提示，点击“去作答”跳到本组第一道未答题，点击“继续提交”后补报未答题并继续加载下一组；最终报告仍不把未答题计入成绩
      - 实际结果：未选择题没有 `checked` 状态，底部“下一题/继续”不显示；即便通过滑动跳过，后端只收到部分 `/module_question` 结果，组状态未完成，页面停留在“正在加载下一组题目”
      - 证据：代码链路为 `ExerciseContainer` 即时反馈底部按钮依赖 `currentAnswer.checked`；模块后端 `DoModelQuestionDto.hasCurrentGroupComplete()` 按 `answerMap.size < 5` 等待完整 5 题
      - 定位与影响：weapp 前端跳题入口和模块 SSE 状态补齐；后端接口契约不变，P1
      - 修复记录：2026-09-02，模块未答题允许显示“下一题”；仅在当前组最后一题点击“继续”或左滑下一组时检查本组未答题，弹窗提供“去作答”（跳到本组第一道未答题）和“继续提交”（按组内顺序通过既有接口向 `/module_question` 补报 `error`）两个分支；最终交卷仍不生成未答单题记录、不纳入成绩。同步更新产品规则 3.3，study/back 不改
      - 自动化验证：weapp `pnpm test`（154 项）、`pnpm lint`、`pnpm typecheck`、`pnpm build:weapp` 通过；`git diff --check` 通过；构建仅有既有 `vendors.js` 体积和未拆分异步 chunk 警告
      - 回归结果：2026-09-22 由 weapp E2E `pnpm e2e -- --only=08`（场景 `08-module-unanswered`）自动化回归通过：未作答时底部推进按钮可见并可跳过、组末点击才弹「本组还有未答题」、「去作答」跳回本组第一道未答题（该题解析面板为空）、「继续提交」按题目顺序补报未答题（POST /module_question 由 4 次增至 5 次）并收到下一组 SSE 推送。开发者工具模拟环境通过，真机回归仍待执行
    - [ ] BF-007 [待定位] weapp / 知识点练习：取题为空时离开练习页，服务层页面栈不弹且后续跳转抛未捕获异常
      - 环境：2026-09-22 微信开发者工具 `2.01.2510290` + 基础库 `3.17.3`；后端 dev profile、端口 2097；weapp E2E（`../weapp/scripts/e2e/`）驱动 `weapp-dist` dev 产物
      - 测试数据：数学课程（`courseCode=math`）第一个小节内未配题的知识点（实测 `study_knowledge_point` 3101、3102：`GET /knowledge_point_question/{id}` 返回 200 且列表为空）；测试账号别名，不记录手机号、token
      - 前置条件：已登录；该知识点进入练习页后落到「暂无题目」空态（`.exercise-page__tip-text`）
      - 操作步骤：1. 课程详情展开章节/小节；2. 进入无题知识点，点「开始知识点练习」落到空态；3. 返回上一页；4. 再 reLaunch 到其它页面
      - 预期结果：正常离开，渲染层与服务层页面栈一致，不产生未捕获异常
      - 实际结果：间歇复现（同一数据当天两次跑到都出现，第三次通过）。步骤 3 之后截图已是上一页，但服务层 `getCurrentPages()` 仍把练习页留在栈顶 8 秒以上，`navigateBack` 像是只完成了一半；步骤 4 的 reLaunch 在自动化通道上抛 `Uncaught [object Object]`，并且把同一 IDE 会话里后续场景的首次跳转一起带崩
      - 证据：E2E 场景 `02-course-navigation` 失败日志与现场截图（`.e2e-shots/02-course-navigation--FAILED-assert.png`：渲染层为知识点页、页面栈仍含 `learn/pages/exercise`）；`weapp/src/subpackages/learn/pages/exercise/index.tsx` 的 `useDidHide` 只断开 SSE，非模块链路下 `disconnectRef` 为空，不足以解释该异常，具体抛出点待定位
      - 定位与影响：weapp 前端，练习页空态的离开路径；用户侧表现待确认（自动化里表现为返回后页面栈不一致、后续跳转失败），P2
      - 修复记录：待修复。E2E 侧已做的规避仅用于保住回归链路，不是修复：`02-course-navigation` 换下一个知识点时改用 reLaunch 重进详情而不是连按返回，并容忍这一次抛错、以落地路由判定是否真的离开
      - 自动化验证：待修复后跑 `STUDENT_MOBILE=... pnpm e2e -- --only=02`，并要求 `ctx.errors()` 无新增未捕获异常
      - 回归结果：未回归
    - [ ] BF-009 [修复中] weapp / 学习报告 → 知识点学习页：`navigateTo` 压栈的页面离开时**路由完成回调丢失**，automator 报未捕获异常、页面侧 promise 误判失败
      - 环境：2026-09-23 微信开发者工具 `2.01.2510290` + 基础库 `3.17.3`；后端 dev profile、端口 2097；由 weapp E2E（`../weapp/scripts/e2e/`）驱动 `../weapp-dist` dev 产物
      - 测试数据：数学课程（`courseCode=math`）、知识点 55（`E2E_POINT_STABLE_PASS`）；学习报告与 AI 建议响应由 E2E 请求 mock 提供，不依赖真实报告/AI 数据；测试账号别名，不记录手机号、token
      - 前置条件：已登录；**同一 IDE 会话内先跑过 `07-mastery-regression`**（它会 reLaunch 打开知识点 55 并展开整章）
      - 操作步骤：1. 跑 `07`；2. 跑 `09-report-advice`：从「我的」tab 点「学习报告」入口进报告页；3. 点带 `review_point` action 的建议条目，`navigateTo` 落到知识点 55，页面栈为 `pages/my/index > subpackages/user/pages/report/index > subpackages/learn/pages/point/index`；4. 执行任意外出导航（`reLaunch` 回报告页，或 `switchTab` 回「我的」tab）
      - 预期结果：正常离开知识点页，服务层页面栈与渲染层一致，不产生未捕获异常
      - 实际结果：**稳定复现**（2026-09-25 下修为**间歇复现**，见下面「复现性下修 + 定责工具箱」条）。步骤 4 无论 `reLaunch` 还是 `switchTab` 都不生效——页面栈仍停在知识点页（栈深 3 不变），automator 侧抛 `Uncaught [object Object]`，场景固定以 17.4s 失败。同一场景单独跑（`--only=09`）或与 `02`、`08` 组合跑均通过，**只有前置 `07` 时必现**
      - 证据：三轮全量与 `--only=07,09` 的失败日志（诊断行「当前页面 subpackages/learn/pages/point/index」「页面栈 pages/my/index > subpackages/user/pages/report/index > subpackages/learn/pages/point/index」「最近请求 GET /student/study_report → 200 | GET /student/study_report_ai_advice → 200 | GET /student/study_knowledge_point/55 → 200 | GET /video/urls/55 → 200」）；现场截图 `.e2e-shots/09-report-advice--FAILED-assert.png`；`ctx.errors()` 里没有应用侧未捕获异常记录，说明异常出自自动化通道而不是页面 JS
      - 附带观察（是否同一根因待确认）：失败诊断里同时记录到一次 `showToast(跳转失败，请重试)`，而「落地知识点学习页」断言是绿的 —— 基础库在跳转**已成功之后**又回调了一次 `fail`，weapp 的导航锁（`../weapp/src/subpackages/user/pages/report/index.tsx:445`）照实提示。锁自身行为正确（`failed` 去重、迟到回调不误释放已由 `tests/utils/navigationLock.test.ts` 覆盖），但用户会看到一次误报提示
      - 影响面（2026-09-23 全量补证）：**不止卡住本场景**。新增场景 `10-module-group-end` 排在 09 之后时，开局第一步 `reLaunch` 回课程详情即不生效，10.1s 抛 `Uncaught [object Object]`、0 条断言，诊断里页面栈仍停在 09 结束时的 `pages/my/index > subpackages/user/pages/report/index > subpackages/learn/pages/point/index`，并同样带一次 `showToast(跳转失败，请重试)`。也就是说该知识点页会把同一会话里**其后所有场景**带崩，因此回归顺序被约束成「09 必须排最后」（见 `../weapp/scripts/e2e/scenarios/index.mjs` 的注释）；这是排布约束，不是修复。**该排布约束已于同日由 runner 的会话恢复放开**（见下面「E2E 侧的兜底」），但缺陷本身仍在，恢复一次要 25s 且记为降级执行
      - 同类现场（2026-09-23，新证据）：**取题接口被 mock 成网络失败后停留的那个「暂无题目」练习页，也会钉死其后的跳转**。当时把「故障分类」做成场景 11 的子场景 B（专项取题 mock `networkError` → 4 条断言全绿，页面渲染成空态但 `questionLanding` 判 `error`），紧接其后的 09 开局 `switchTab` 即挂，签名与上面完全一致（调用返回、页面栈停在 `detail > exercise`、`Uncaught [object Object]`、`ctx.errors()` 为空）。结论：一个共享会话只能容下最后一个「中毒场景」，所以故障分类目前只以一次性探针存在，未进常规套件（见 `../weapp/doc/test-cases.md` §4）。是否给 runner 加「会话中毒后关窗重开并重试一次」的恢复能力，待与用户定
      - 第三类现场（2026-09-23 全量补证）：**首页的运营内容详情页同签名**。`01-auth-guard` 在未登录态逐张试点首页卡片找「免费课程」时，每张内容卡片都是一次 `navigateTo` 进 `subpackages/content/pages/detail/index`；试点没命中而累计到第四张时，`ctx.back()` 的 navigateBack 未生效、其兜底 reLaunch 直接抛 `Uncaught [object Object]`，01 自己把会话钉死，紧接着的**登录前置**也起不来（`reLaunch /subpackages/user/pages/login/index` 抛同一异常），整轮在 `前置步骤 登录 失败` 处中止。所以这条不是「知识点页专属」，而是**被 `navigateTo` 压栈的页面**这一类；也说明影响面不止后续场景，还包括前置步骤。
      - E2E 侧的兜底（2026-09-23，规避升级，仍不是修复）：`ctx.open()` 与 `ctx.back()` 的兜底 reLaunch 现在把「调用抛错」和「调用返回但页面栈没换」两种形态统一归成 `E2eNavigationStuck`，runner 收到后关掉项目窗口重开会话、按该场景所属 phase 重走登录/退出前置、把场景重跑一次，并记一条降级执行（`--strict` 下仍算不干净）。因此「一个会话只容得下最后一个中毒场景」的排布约束已放开：13 个场景可以常驻全量（实测 13/13 绿、恢复 2 次），但恢复一次要 25s 左右，所以 09 与其后的 13 仍保持现在这个次序，不拿恢复当常态。
      - **探针实测到的现象（2026-09-23，初步归因：路由完成回调未结算）**：从被 `navigateTo` 压栈的页面离开时，服务层 `getCurrentPages()` 显示页面**已经换到目标页**，但这次跳转的回调没有以成功收场，观测到的是 `reLaunch:fail timeout` / `navigateTo:fail timeout`；automator 那条依赖同一回调，报 `Uncaught [object Object]` 且那一次页面栈确实没动；一旦有一条导航走完，automator 通道自行恢复。`我的 → 学习报告`（前面没有任何自动化导航）也记录到 `navigateTo:fail timeout` 而页面正常落地，所以现象不限于自动化触发。
      - **证据局限（为什么还不能定责）**：① 只排除了「路由层没换页」，没排除 Taro 的 API 桥、页面生命周期或自动化注入自身 —— 本项目已经实锤过一次「观测代码改变导航行为」（给 `wx.navigateTo` 补调用方没传的回调后，基础库改走回调式返回、`mp.screenshot` 被拖死），所以不能默认注入侧是无辜的；② 观测面只看得见调用方自己传给 `wx.*` 的回调：报告页的建议跳转带了 `fail`（导航锁传的），所以那次的回调序列是可观测的；但完全不传回调的 Taro promisified 调用仍在观测面之外 —— 因此「某次跳转没记到 fail」不能反推「回调正常」；③ 全部证据都取自开发者工具模拟环境，真机未验。仍需做的定责动作：在真机或别的工具链（不挂我们的注入代码）下复现同一序列。
      - **定责实验（2026-09-24，零注入对照；一次性脚本跑完已删）**：用独立 automator 脚本 —— **完全不安装 `observe.mjs`**、业务侧导航一律用原生 `wx[action]` —— 跑同一条序列：`reLaunch` 到课程详情 → 原生 `navigateTo` 把知识点页压栈 → `automator.reLaunch` 离开 → 页面内 `wx.reLaunch` → 再 `automator.reLaunch`。结果**三步全部正常**（离开压栈页 5.7s 换页成功、页面内那条回 `success:reLaunch:ok`、之后再 automator 也可用）。再把 `installObservation()` 原样装上跑同一条序列，**同样全部正常**。⇒ 上面「证据局限」第①条在这条最小序列上被排除：**干净会话里挂满我们的注入也不会让"离开被压栈页"钉死**，注入不是充分条件；BF-009 的必要条件指向**会话状态**（07 重度展开 + 同一知识点被访问过那一类前置）。仍未排除的一项：实验里压栈用的是我从服务层直接调 `wx.navigateTo`，不是 Taro 页面自己的跳转，两者差异没吃到。
      - **定责实验 ②（2026-09-27，两次全量 A/B，用 `E2E_OBSERVE` 独独关掉 `nav`）**：A 组全开
        （`modal、dialog、nav、request、chunk、error`）与 B 组去掉 `nav` 各跑一轮完整 19 场景。
        **A 组 2 次降级**（场景 02 开局、场景 14），**B 组 1 次降级**（**同一个场景 14、同一个位置**），
        两轮都没有触发会话恢复、都没有 `Uncaught`。
        ⇒ 「注入的导航包装」被排除为**必要条件**：`wx.navigateTo`/`reLaunch` 的包装一行都不在链路上时，
        「页面已经换了、回调以 `fail timeout` 收场」照样发生。开关确实关上了有旁证 —— B 组 09 少一条断言
        （6 → 5），因为「迟到失败注入」本身就活在 nav 包装里，nav 没装就送不进去，探针当场打
        ⚠「没走到守卫，不构成回归证据」，没有把空转算成通过。
        **不能下的结论**：2 次 vs 1 次的**频次**差异不作数（各一轮、样本太小），"注入会不会加重它"没排除；
        IDE 自动化协议 / 基础库路由回调 / Taro API 桥这三层之间的区分也没吃到，它们都在本仓库之外。
        顺带补齐了图标改动后的全量：A 组 **18 通过 / 0 失败 / 1 数据不足 / 506 条断言**，与 09-26 基线
        逐项一致（B 组 505 条，差的就是 09 那一条），`AssetImage` 改纯图标没有引入回归。
      - **复现性下修 + 定责工具箱（2026-09-25）**：上面 09-24 那次"零注入对照"用的是**干净会话**，
        而且压栈是从服务层直调 `wx.navigateTo`，两个必要条件都没吃到，所以它证明的东西比当时写的少。
        今天把"排除注入"变成一条命令能问的问题，并当场量了四组：
        ① `observe.mjs` 的注入拆成六个可单独关掉的观测项（`modal`/`dialog`/`nav`/`request`/`chunk`/`error`，
        `E2E_OBSERVE=…`），关掉的那一项必须保持**原函数身份**而不是"包一层什么都不做"；
        另有 `ctx.observer.uninstall()` 逐项还原、`--probe=probes/x.mjs` 把一次性探针挂在所选场景之后
        （不用 `cp` 文件、不用改 `scenarios/index.mjs` 再记得撤）。名字写错在进小程序之前就抛，不静默按全开跑。
        10 条用例钉语义，8 个变异（`facetOn` 恒真、两处 `keep()` 缺失、未知项不拦、`uninstall` 不清 scope、
        撤销后重装走 `already`、chunk/request 开关失效）全部被杀。
        ② 探针 `scripts/e2e/probes/bf009-poisoned-attribution.mjs` 开局必须钉住现场（栈里没有页面自己
        `navigateTo` 压上来的页就抛错），A 组带注入量、B 组进门先撤销注入再量同样的动作。
        ③ **四组实测结果：全部没复现**。`--only=07,09`（09 结束在 `my > report > point`，知识点页由页面自己的
        `Taro.navigateTo` 压栈、且就是 07 访问过的那个 55）A、B 两组各三次 automator 跳转都正常；
        `--only=02`（结束在 `detail > point > exercise`）A、B 两组同样正常（日志
        `/tmp/e2e-bf009-A.log`、`/tmp/e2e-bf009-B09.log`、`/tmp/e2e-bf009-A2.log`、`/tmp/e2e-bf009-B.log`）。
        ⇒ 上面「只有前置 07 时**必现**」这句话在当前代码 + 同一套 IDE（`2.01.2510290` / 基础库 `3.17.3`）上
        **站不住**，改记为**间歇复现**：2026-09-25 早上那轮全量里它仍然发生了两次（03 开局与 14 开局各一次
        `降级执行 automator 导航未生效（BF-009 路由回调丢失）`，两条诊断都是"上一个场景结束在被 navigateTo
        压栈的页面上"），但同样的现场单跑两组都不出现。责任层仍未定，本条不关闭。
        ④ 兜底被走到的那一刻现在**自带证据**：`ctx.open()` / `ctx.back()` 的 BF-009 降级记录里写上「页面内那条
        导航的回调序列 + 当轮装了哪几项观测」（3 条用例钉住，含"读证据失败也不许把兜底搞炸"）。
        下次全量再撞上，日志本身就能定性，不用事先准备控制实验 —— 间歇故障没法挑时间发生。
        ⑤ **再补一次负结果，"长会话"这个假设也被削弱**：把不写共享库的场景串成 7 个的长会话
        （`--only=02,07,09,11,14,15,16`，183 条断言全绿，日志 `/tmp/e2e-longsession.log`），
        **一次降级都没有** —— 包括早上出过事的 14 开局那一步。所以"7 个场景够长就能撞上"也不成立：
        目前它只在**完整的一轮全量**里出现过（早上三轮各 1–2 次），差别可能在 guest 阶段的逐张试点、
        03/04/05/06 的真实答题页，或者纯粹是按轮概率发生。没有全量授权就不造这个样本，本条按
        "等自然发生 + 降级行自带证据"处理。
        ⑦ **全量抓到两次现行（2026-09-25 深夜，用户授权后跑的那一轮）**，并且现场把这条拆成了两种形态：
        14 开局第一步 `reLaunch` 回课程详情 —— automator 那条**调用返回了但页面栈没换**，走页面内兜底后
        立刻换页通过（该场景随后 36 条断言全绿）；同一轮 13 之后又出现一次同签名。关键证据是诊断行：
        `页面内导航 1 次：reLaunch(/subpackages/learn/pages/detail/index?…→success:reLaunch:ok)`
        —— **应用自己的 `wx.reLaunch` 既换页又正常回了 success**。
        ⇒ 所以这一支不是"路由完成回调丢失"（那是原来记的形态：页面已换、回调迟到 `fail timeout`，
        用户侧会看到「跳转失败，请重试」），而是 **automator 的跳转指令无声无效**、应用内同一跳完全健康。
        两种形态共用一个兜底路径，但责任层不同：前者还可能在基础库/Taro 桥，后者只剩 automator/开发者工具
        协议这一侧（注入当时是全开的六项，且回调链路被证明正常）。本条标题里的"回调丢失"因此要限定到形态一。
        ⑧ 顺着⑦把自己刚加的证据文案修了（weapp `8be3873`）：它在兜底瞬间读 `navigations`，那一刻回调
        还没回，于是写成「无回调记录（调用方没传）」—— 可这条的 `success/fail` 是我们自己传的，
        实际几秒后就落了 `success:ok`。现在 `state.navigate` 的条目带 `dispatched` 标记，两种"空"分开说，
        并且先等 ≤4s（上限取 `min(4s, callTimeoutMs)`）再下结论；两条用例分别钉"迟到回写实际序列"与
        "等满仍空才说没回"。**这是我自己写下的错误归因，抓到现场才暴露。**
        ⑨ 那一轮全量的 5 处红是**共享后端抖动不是回归**：07/08/11 开局 0 条断言 + `study_stage`/`knowledge_tree`
        → `request:fail timeout`，10 是 `/module_question` 没等到，06 是真题面板取不到选项；
        容器降到 <5% CPU 后定向重跑 06/07/08/10 = 27/14/27/35 条全绿，11 单独再跑 28 条全绿。
        与今天早上的三轮同因（另有会话在同一套 MySQL/Redis/Milvus 上跑测试）。
        这一轮之后 17 个场景的绿记录并集 = **429 条断言**，与 `../weapp/doc/test-cases.md` 的口径完全对上。
        ⑥ 顺手修了一处措辞 bug：降级文本里「改用改用页面内 wx.reLaunch」重复了一遍"改用"。
      - **同批补到的独立证据（把"通道卡死"从我们身上摘走）**：想零注入复刻 07 前置时，automator 自带的 DOM 查询通道 `page.$$('.chapter-accordion__chapter-header')` 在课程详情页 **210 秒不返回**，而此时进程里没有任何我们的代码。⇒ 「DOM 查询通道会卡住」是 automator 通道自身的既有故障面，不是注入引入的；weapp E2E 改用服务层 `SelectorQuery` + `page.eh` 走位的决定继续成立，本条「丢失回调钉住渲染层通道」与它是同一族表现。
      - 影响面（比原登记更大一条）：丢失的回调还会钉住渲染层通道 —— `mp.screenshot()` 30s 不返回。实测 03 全流程断言 54 条走完后只红在 `ctx.shot('report')`，被误判成前端回归。
      - 影响面（2026-09-24 全量补证，持续而非一次性）：那一轮 14 个场景里，**从 07 打开知识点页开始，截图通道连续卡到 10 结束**（07 的 4 张、08 的 1 张、10 的 2 张全部 `screenshot 超时 30000ms`），到 11/12/14 才恢复正常。也就是说一次中毒可以带走**其后整个区段**的证据采集，而不只是紧接的那一次跳转 —— 现在 `ctx.shot()` 只记 `⚠` 不判红，所以这 7 处表现为「场景全绿但没留下图」。同一轮里 14 的开局 automator 不生效、改走页面内 `wx.reLaunch`（12 结束在被压栈的报告页上），也是本条的既有形态。
      - 已修（weapp 侧，用户可见的那一半）：`src/utils/navigationLock.ts` 的 `run()` 新增 `stackSnapshot`，弹「跳转失败，请重试」之前先比一次页面栈指纹（`pageStackSignature` = 深度 + 栈顶 route）——**页面已经换了就不提示，但锁照常释放**；学习报告的建议条目跳转已接线。这样基础库补发迟到 fail 时，用户不会在已经到达的页面上看到失败提示。单测 4 条（迟到 fail / 真失败仍提示 / 不传指纹时行为不变 / 指纹纯函数）。
      - E2E 侧不再被它拖住：`ctx.open()` 现在走两条路 —— 先 automator，页面栈没动就改用服务层自己的 `wx[action]`（实测这条路能换页），两条都不通才归 `E2eNavigationStuck` 交给 runner 关窗重开；`ctx.shot()` 取不到截图只记一条 `ctx.warn`，不再把走完的场景判成失败。观测层新增 `state.navigations`（每次导航调用 + 回调结果），失败诊断里直接显示 `reLaunch(…→fail:reLaunch:fail timeout)`。
      - 仍未修也未定责：现象在开发者工具 `2.01.2510290` + 基础库 `3.17.3` 的自动化环境下稳定复现，但责任层尚未排除干净：候选原本是「IDE 自动化协议 / 基础库路由回调 / Taro API 桥 / 我们自己的注入代码」四项，
        2026-09-27 的两次全量 A/B 已把**最后一项排除为必要条件**（关掉 `nav` 注入仍在同一场景同一位置复现，见上面「定责实验 ②」），
        剩下三层都在本仓库之外，见上面「证据局限」；**真机是否复现待确认**（RV-1 真机一轮不复现）。
        **2026-09-27 RV-10 真机通过**：本轮新接守卫的两处入口（知识图谱「立即学习」、报告页「待提升知识点」）各点两次都能正常换页，没误弹也没吞点击 —— 这是"守卫不挡正常路径"那一半；"页面已换、回调迟到"这个形态本身在真机仍未观测到，所以本条的定责结论不变（还是没关）。本条不按「IDE 的锅、与本仓库无关」结案，也不按「已修复」关闭。新线索：注入实验证明「成功之后再来一次 fail」这条链路业务侧收得到（导航锁传的 `fail` 被回调了），所以守卫要防的形态是真实可达的，不是观测假象。
      - 定位与影响：前端/环境，与 BF-007 同族（离开某页时服务层栈不弹 + 后续跳转抛未捕获异常）。差异：BF-007 是练习页空态、间歇复现；本条是 `navigateTo` 压栈的知识点页、且需同一知识点已被 07 访问过，**必现**（此判据 2026-09-25 站不住：同样现场 A/B 两组各量一次都没复现，改记间歇）。用户侧真机是否可复现待确认；P2
      - 修复记录：weapp 侧的误报提示已修（见上面「已修」），E2E 侧已能自愈；**根因仍未定**（见上面「证据局限」与「定责实验」：已排除"我们的注入是充分条件"，但工具链、基础库、Taro 桥与会话状态之间还没分开），本条不按"IDE 的锅、与本仓库无关"结案，也不按已修复关闭。历史上记的「E2E 侧规避」三步都已作废并被替换：09 重排子场景、09 强制排最后、「一个会话只容一个中毒场景」。
      - 自动化验证：归因探针（automator 跳转 vs 页面内 `wx.reLaunch` vs 事后再试一次）已入库为
        `../weapp/scripts/e2e/probes/bf009-navigate-attribution.mjs`，**不登记进常规套件**；用法是把它复制进
        `scripts/e2e/scenarios/` 并在 `index.mjs` 里 import + 追加到数组末尾，先跑 `13` 把会话钉住再跑它
        （`STUDENT_MOBILE=… pnpm e2e -- --only=13,p0-bf009-probe`），末行判定应为
        `automator 路 不通、页面内路 通`。不放 `/tmp` 是因为它跨会话会被清空、引用会失效。
        常规回归里 BF-009 的证据由三处承担：09 的「跳转已成功、只是回调迟到时不该提示失败」断言、
        失败诊断里的 `页面内导航 …→fail:…:timeout` 行、以及被 `ctx.open()` 兜底/会话恢复消化的恢复计数。
      - 回归结果：weapp 侧那半**已有页面级证据**（受控注入，不是等自然故障）：`09` 在点击建议条目前用 `setNavigationFaults` 注入一次 `navigateTo:fail timeout`，落地知识点页后断言不弹「跳转失败，请重试」—— 守卫在位时通过（6 条断言、11.2s），把 `navigationLock` 的栈指纹判断临时改哑后同一轮立刻红在那条断言上（诊断里 `success:navigateTo:ok` 之后跟着迟到的 `fail:navigateTo:fail timeout`），还原后复绿。**自然发生**的迟到回调仍只观测过一次（`我的 → 学习报告`），后续几轮 `09` 那次跳转回调都是干净的，所以"自然故障是否已消失"不在结论里；根因侧不判回归。
      - 回归结果补（2026-09-26，第二次**自然**样本，不是注入）：主流程走查探针里「练习页 → 本次报告」那一次
        `Taro.navigateTo` 回的是 `fail:navigateTo:fail timeout / complete:navigateTo:fail timeout`，
        而**页面确实换了**（随后 `ctx.expect.path('learn/pages/report')` 与报告快照断言全部通过，
        `scope=attempt` 参数完整）。同一段栈里紧跟着的 `reLaunch(课程详情)` 第一次也是 `fail:reLaunch:fail timeout`，
        由 `ctx.open()` 的页面内兜底走通（记一次 `ctx.degrade`）。
        台账原来写的"自然发生的迟到回调只观测过一次（我的 → 学习报告）"据此更正为**至少两次**，
        且这次的形状更有价值：它落在**主流程正向链路**上，不是设置页跳转。
        业务侧 `navigationLock` 的栈指纹守卫在这一轮没有误弹「跳转失败，请重试」（该轮弹窗记录只有
        `modal(建议先学习知识点→confirm)`、`showLoading`、`hideLoading` 三条），即"页面已换、回调后到"时用户看不到假提示 ——
        这是自然样本下的一次真实生效，和 09 的受控注入互为补强。根因仍不定责，本条不关闭。
      - **2026-09-28 第三次自然样本，形态变了：页面这次真的没换**（场景 15 恢复后连红三次）。
        同一次 `练习页 → 本次报告` 的 `Taro.navigateTo` 回 `fail:navigateTo:fail timeout`，
        而**页面栈仍停在 `exercise/index`**、断言等 25s 不通过；同一行诊断里紧挨着的
        `navigateTo(exercise)` 也是 `fail timeout` 却确实换了页。穿插跑一轮 `--only=14`（同样落报告页）绿，
        之后 15 连绿两次（各 72 条），所以判**环境红不是回归**，与 BF-030① 的变异读数靠"前 70 条是否全绿"分开。
        两点新增认知：① 以前记的都是"页面已换、回调迟到"（用户顶多看到假提示），这次是**换页本身没发生**；
        ② runner 的兜底与会话恢复只覆盖 `ctx.open()`/`ctx.back()` 发的跳转，**业务代码自己发出的导航没人兜**，
        所以它会以「前端回归」的标签出现、且 `有缺口 0 个场景`（没有任何降级记录提示这是环境问题）。
        判读口径写进 `../weapp/doc/test-cases.md` §4 场景 15 的 ⑨；本条仍不定责、不关闭。
      - **2026-09-26 真机（RV-1）不复现**：知识点页进出/返回都正常，没有出现过「跳转失败，请重试」。
        ⇒ 按本条判据走"真机不复现"那一支：记为**仅开发者工具自动化环境下出现**，P 级可下调，
        但**不关闭**（根因未定、模拟器侧仍间歇发生）。
      - **要更正本条一处旧说法**：上面「weapp 侧的误报提示已修」只覆盖了三处里的一处。
        全仓「跳转失败，请重试」共三处，只有 `src/subpackages/user/pages/report/index.tsx:449`（AI 建议条目跳转）
        走了 `navigationLock` + `stackSnapshot`；`src/subpackages/user/pages/report/index.tsx:144-147`（点「待提升知识点」）
        与 `src/pages/knowledge/index.tsx:108-118`（知识图谱「立即学习」）都是**裸 `fail: () => toast`**，
        页面已换、回调后到时照样会误弹。真机本轮这两个入口没复现（所以不判成线上事故），
        但"已修"的范围不能按三处算。
      - **2026-09-26 用户点头后两处都补齐了**：`pages/knowledge/index.tsx` 的「立即学习」两个分支
        （选中节点→知识点页、未选中→课程详情）与 `subpackages/user/pages/report/index.tsx` 的「待提升知识点」
        列表项，现在都走 `lock.run({ invoke, onFailure, stackSnapshot })`，与 AI 建议条目那条同构。
        页面级证据由一次性探针承担：`STUDENT_MOBILE=… pnpm e2e -- --only=02 --probe=probes/bf009-navigation-guard-coverage.mjs`
        → **通过（7 条断言、15.8s）**：两处入口各自"注入一次迟到 fail → 页面确实换了、且本轮新增 toast 里没有
        「跳转失败，请重试」"，并各自先断到"注入真的送达业务回调"（`injected` 不是 `undeliverable`；没送达就打 ⚠、
        不算通过）。**反向对照做过，而且第一次被骗**：把「立即学习」的 `stackSnapshot` 摘掉重建后跑探针，
        当场红在「不该弹」那条并真弹出「跳转失败，请重试」（过了 2 条即失败）⇒ 拦它的确实只有这道守卫。
        第一次改哑的是**另一条分支**（选中节点那一支，探针实际走的是未选中那支），照样绿 —— 靶子挑错，已重做。
        期间还撞上 webpack 持久缓存产出裂开产物（页面包按旧导出名 require 共用模块，症状是
        `n[e] is not a function` + `Component is not found in path "wx://not-found"`），
        处置与"变异实验前后都要清缓存"已记进 `../weapp/AGENTS.md`。
        本条仍**不因真机不复现而关闭**：根因未定，模拟器侧照旧间歇发生。
    - [x] BF-010 [回归通过（模拟环境 + 真机 RV-4）] weapp / 课程详情(数学)/模块练习：底部「继续」没有防抖，连点会一次跳过若干未作答的题
      - 环境：2026-09-24 微信开发者工具 `2.01.2510290` + 基础库 `3.17.3`；后端 dev profile、端口 2097；weapp E2E 驱动 `weapp-dist` dev 产物（取题流与三个保存接口全部 mock，本条复现不写共享 dev 库）
      - 测试数据：数学课程第 1 章模块练习入口；mock 首组 5 题（`e2e-end-a1..a5`，正确项都是 A）
      - 前置条件：已登录；即时反馈模式；SSE 推完首组后下发 `no_find_question`（流明确结束）
      - 操作步骤：1. 进入模块练习；2. 答第 1 题（解析面板出现）；3. 以约 180ms 间隔连点底部「继续」三次；4. 看页面停在哪一题
      - 预期结果：一次点击推进一题；重复点击应被去抖或忽略，不跳过未作答的题
      - 实际结果：三次点击推进三题，第 2、3 题从未作答就被跳过；末题收卷时报告路由参数是 `total=5&correct=3&answered=3`，被跳过的两题**不生成作答记录、也不参与正确率分母**：模块练习传 `unansweredAsError={false}`（`../weapp/src/subpackages/learn/pages/exercise/index.tsx:312`，注释写明"已取消提前交卷，流程结束时只汇总实际完成的题目"），`../weapp/src/utils/exerciseResult.ts:44` 的"未答追加为 error"分支不进，`questionCount` 只算已答的 3 题，正确率 3/3=100%。**但"报告里没有痕迹"不成立** —— 报告页有 `{answered}/{total} 题已作答` 与「未答 N」两项（`../weapp/src/subpackages/learn/pages/report/index.tsx:332`（`{answered}/{total} 题已作答`）与 `:338`（`未答` 指标）），且按已答算正确率是**现有口径**：交卷弹窗原文就写着「未作答题目不计入成绩」（`ExerciseContainer/index.tsx:519`，`:518` 是 `unansweredAsError` 为真时的那句「按错误计入成绩」）。所以 3/3=100% 是口径如此，不是统计出错
      - 证据：`STUDENT_MOBILE=… pnpm e2e -- --only=14` 的日志（`第 1 题连点继续#1..#3` 之后直接出现「第 4 题就绪」）与该场景的报告路由断言；代码侧 `handleImmediateContinue` 把决策交给纯函数 `resolveModuleContinue`（`src/utils/modulePractice.ts`），该函数只看 `currentIndex < total - 1` 就返回 `advance`，输入里没有任何「本帧已推进」标记，`savingResult` / `waitingForNextGroup` 两个 blocker 在逐题作答期间都是 false
      - 定位与影响：weapp 前端交互。**本条成立的只剩「误触会一次连跳多题」**（模拟环境实测：连点三次推进三题，且不产生额外提交）；不产生脏数据、不重复提交，错题本也不增条目。两处旧说法都已否定：① 原登记「成绩里凭空多两道错题」错（未答根本不判错）；② 我上一轮改的「不留痕／正确率虚高」同样错（报告保留未答数，100% 是现有口径的必然结果）。⇒ 定性降为 P3，**是否要加防误触、防多久属交互口径** —— 2026-09-25 由需求方拍板「要防误触」，取值见下面修复记录。真机是否更易触发**没有证据**，不写进结论（要验就填 RV-4）。模拟环境的实测范围见上面「证据」行：连点三次推进三题、且不产生额外提交
      - 修复记录：已修（2026-09-25）。两道守卫都进纯函数 `resolveModuleContinue`（`../weapp/src/utils/modulePractice.ts`），页面只报事实：
        - `advanceInFlight` —— 上一次点击要推进的那题还没落地（`currentIndex` 还没真的变）就不叠加，**不限时长**；由 `ExerciseContainer` 的 `advanceInFlightRef` 承担，`currentIndex` 变化的 effect 里解除。这一档是主判据，防的是慢渲染（共享后端/IDE 抖）下 `setData` 超过时间窗的情形。
        - `msSinceLastAdvance < MODULE_CONTINUE_GUARD_MS`（**350ms**）—— 真正的防误触兜底。取值理由：180ms 是本条实测复现连点用的间隔（也是修复后反向对照里真把题跳掉的间隔），人手误触的双击在 250ms 以内；上限不敢再放，因为这一页答完一题再点是秒级节奏，窗口拉到 500ms 会把用户主动补的那一下也吃掉、表现成「按钮点了没反应」。这条口径由一条单测钉住（`180 ≤ 常量 ≤ 400`），改数值必须同时改判据。
        - **两道守卫排在组末分支之前**：那里的 `confirm-unanswered` 会弹原生弹窗，连点两下就是两个叠着的弹窗。已交卷/保存中/等待下一组三个 blocker 仍排在最前（业务终态优先于手速问题）。
        - 副作用范围：`handleImmediateContinue` 是所有即时反馈练习（知识点/专项/真题/模拟/模块）共用的「继续」入口，所以这道窗口对它们同时生效；`wait-for-next-group` 与 `submit` 两档也记录点击时刻，但不置幂等锁（那两条各有自己的 blocker）。
      - 自动化验证：`tests/utils/modulePractice.test.ts` 16 → 22 条（幂等锁、窗口边界 349/350、组末确认与交卷同样吃窗口、三个业务 blocker 优先、取值区间口径）。**4 个变异全部被杀**：删幂等锁、窗口改 100ms、边界写成 `<=`、把 `debounce` 归因写成 `advancing`。场景 14 从「按既成事实走位」回改：旧 `ADVANCE_PER_TAP = 1` 换成 `ADVANCES_FROM_THREE_TAPS = 1`（三下里只有第一下是用户要点的），连点间隔由 180ms 收到 60ms 让三下都落在同一个窗口内（边界由单测钉，不在 E2E 里贴边跑），`⚠` 已删；**新增「从 `/module_question` 的 `questionId` 反查落在第几题」** —— DOM 读不到题号，"还停在某一题的作答态"证明不了没跳题；报告路由改钉 `total=5 / answered=5 / correct=5`，该场景 36 → **47 条**、17.1s 全绿 0 缺口。**反向对照**：只删页面里那两行守卫输入、重新构建产物后跑 14，红在新断言上且读数正是本条的原现象（`实际 "e2e-end-a4"｜预期 "e2e-end-a2"`）—— 证明吃到的是页面接线而不只是纯函数。恢复后 `--only=11,14,15,16`（四条 mock 模块场景）合计 153 条全绿、0 缺口。
      - 回归结果补（2026-09-27）：**真机双端顶替通过**（RV-5）—— 同一学员下 Mac 侧起流顶掉手机那条，
        手机上全程无提示、已加载题目保留、组末正常收卷出报告。至此"不关闭"的三条理由里 ① 与 ③ 都已消，
        只剩 ②（"顶替后不再补报"在服务端真收到迟到 POST 时会写坏哪一轮，缺服务端侧证据）。
        **本条页面回归判「回归通过」**，② 作为证据缺口留着，不再当作未回归的理由。
      - 回归结果（旧）：E2E（开发者工具模拟环境）回归通过，`pnpm test` 479 条、`pnpm lint`/`pnpm typecheck` 全绿。**不关闭**：① 真机手指级连点未验（RV-4）；② 03/08/10/12 四条**真后端**模块场景已在同一批改动上重跑通过（169 条、0 缺口、0 降级；条数与文档记录逐条一致），所以「350ms 窗口碰不到真后端链路」从读代码的判断变成了实跑证据 —— 但这四条的点击节奏本来就是 `sleep(≥600ms)` + 元素等待，它们证明的是**没有把正常节奏挡坏**，不是真机上误触被挡住；③ 窗口对非模块的即时反馈练习（知识点/专项/真题/模拟）同样生效，那条链路本轮没有新增场景覆盖（只有既有场景顺路走过）。
      - 回归结果补（2026-09-26 全量第二轮口径复核，同一批改动、当前构建）：环境前置先核过 ——
        2097 上的 java 进程 12:16:37 启动，晚于 BF-023/024 的 class（12:15:50）与 `~/.m2` 里 `study-common-*` jar（12:15:49/50），
        `weapp-dist` 也不陈旧（`src` 下无文件晚于产物）；`pnpm e2e -- --check` 全通过。
        单轮全量 `STUDENT_MOBILE=… pnpm e2e`（19 场景）→ **通过 18｜失败 0｜数据不足 1（07）｜断言 506 条**，
        其中本条的场景 14 在**同一轮内**通过 47 条、32.2s，与 09-25 记录逐条一致；
        开局那一步 automator 导航未生效由页面内 `wx.reLaunch` 兜住（记一次 `ctx.degrade`，BF-009 存量抖动，不改变本条结论）。
        ⇒ 本条的「开发者工具模拟环境页面回归」在两个不同日期、同一实现上各拿到一轮，仍按原口径**不关闭**，
        未验的仍是 ① 真机连点（RV-4）与 ③ 非模块即时反馈链路的新增覆盖。
      - **2026-09-26 真机 RV-4 通过，本条关闭**：用户真机连点只推进一题、正常节奏每次都有反应
        （没出现"要点第二下"，所以 350ms 取值不动）。"不关闭"三条理由里 ① 本次消、② 前一轮已消；
        剩下的 ③ 是**覆盖缺口**不是未验缺陷（同一入口共用 `resolveModuleContinue`），已挪到
        `../weapp/doc/test-cases.md` §4 记着，不再作为本条挂账理由。
    - [x] BF-011 [已修复（模拟环境 + 真机双端顶替均回归通过）] weapp / 课程详情(数学)/模块练习：收到 `session_replaced` 后组末永远停在「正在加载下一组题目」，且没有任何交卷入口
      - 环境：2026-09-24 微信开发者工具 `2.01.2510290` + 基础库 `3.17.3`；后端 dev profile、端口 2097；weapp E2E 驱动 `weapp-dist` dev 产物（取题流与三个保存接口全部 mock，复现不写共享 dev 库）
      - 测试数据：数学课程第 1 章模块练习入口；mock 首组 5 题（`e2e-replaced-a1..a5`，正确项都是 A）
      - 前置条件：已登录；即时反馈模式；页面正在跑一条模块取题流
      - 操作步骤：1. 进入模块练习；2. 依次下发 `one_group`（5 题）与 `session_replaced`，随后服务端关闭连接；3. 把 5 题答完；4. 在组末点「继续」
      - 预期结果：顶替是会话管理消息，静默不弹提示可以接受，但流既然已经结束，页面就该按"没有下一组"收卷（或至少保留一个交卷/退出入口），已作答的题要能出本次报告
      - 实际结果：静默与不重复提交两条成立，但组末进入「正在加载下一组题目」后**永不解除**；等待态把底部按钮隐藏（`!waitingForNextGroup` 才渲染），而即时反馈模式又不渲染答题卡入口，「更多」面板里只有收藏和字号 —— 用户没有任何交卷出口，`POST /do_question_result` 始终 0 次，本次练习产不出报告
      - 证据：`weapp/scripts/e2e/scenarios/16-module-session-replaced.mjs`（35 条断言、22.1s 绿，其中 4 条就是在断这个既成死局）；代码侧 `exercise/index.tsx:134-136` 的 `onEvent` 对 `session_replaced` 直接 `return`，不置 `moduleStreamEnded`，而 `services/learn.ts` 收到该事件时把 `closed` 置真，导致随后的 `success` 也不再触发 `onClose` —— 两条"流已结束"的信号都到不了页面
      - **真后端证据（2026-09-24，不依赖 mock）**：`STUDENT_MOBILE=… pnpm e2e -- --only=08,10` 里 10 的**真实** SSE 事件序列是 `session_replaced、one_group、one_group_question_all_success、one_group` —— 开头那条是 08 留下的模块流被 10 重新建流顶掉时后端真发出来的，并被页面的分块回调收到。⇒ 「后端会发这条事件、前端收得到」这一前提不需要真机即已成立；仍然只有 mock 能覆盖的是「**正被使用的那条连接**被顶替后页面怎么收场」（即本条的死等），因为这要求旧连接仍然活着且仍在交互，只有双端/真机能自然造出来。
      - **死路三段（2026-09-24 逐段核对源码，不靠推断）**：① 页面 `onEvent` 收到 `session_replaced` 直接 `return`，不置 `moduleStreamEnded`（`../weapp/src/subpackages/learn/pages/exercise/index.tsx:134`）；② 服务层对该事件把连接标记 `closed`，随后的 `success` 不再触发 `onClose`（`../weapp/src/services/learn.ts:693`）；③ 状态机在「已到最后一题且流未结束」时返回 `wait-for-stream`（`../weapp/src/utils/modulePractice.ts:156`）。三段合起来是死路，且后端确实会发这条事件并关旧连接（`ModuleQuestionServiceImpl.closeQuietly`）⇒ 本条不是测试造出来的假问题。**措辞边界**：缺的是**交卷／查看报告入口**，用户仍可返回上一页 —— 不写成"没有任何退出入口"。
      - 定位与影响：weapp 前端。触发条件是同一账号另开一条模块流（换设备/另一端继续学习最现实；小程序内两个练习页会因 `useDidHide` 主动断流而不太触发），后果是当前练习作废且成绩无汇总，P2（若双端确认可复现则按 P1 看）
      - 修复记录：已修（2026-09-25）。① 「哪条事件算流结束」从页面的 if 串联收成纯函数 `getModuleStreamEventEffect`（`../weapp/src/utils/modulePractice.ts`），`session_replaced` 归为「流已结束 + 按 normal 收卷 + 停止逐题补报」，`onEvent` 只按映射置 `moduleStreamEnded`/`moduleStreamEndReason`；② 新增 `moduleReplacedRef`，顶替后 `handleModuleQuestionChecked` 直接返回，不再 POST `/module_question`。②是验收里「旧页面不继续向新会话补报答案」那半条 —— 后端按**学员**而不是按连接存进度（`questionModuleMap`），旧页面再报会写进另一端那一轮新会话；只做「设置流结束」会把它漏掉。顶替仍然静默（不弹提示），保持矩阵原要求
      - 自动化验证：`STUDENT_MOBILE=… pnpm e2e -- --only=16`（41 条断言）。场景已从「确认卡死存在」改写成断期望行为：静默、题面保留、**顶替后答完整组 `/module_question` 新增 0 次**、组末点「继续」能收卷（汇总恰好一次，第二下落在「查看报告」上）、等待态自行解除、落地报告且 `total=5 / answered=5`、`/do_question` 单题记录按题目 id 每题恰好一次。纯函数侧另有 5 条单测与 4 个变异（把 `session_replaced` 改回"不结束"、改回"允许补报"、全错按 normal 收、未知事件算结束）全部被杀；注入侧反向对照保留（去掉 `session_replaced` 包必红在「没送达观测层」）
      - 回归结果：E2E（开发者工具模拟环境）回归通过 —— `--only=16` 41 条全绿，且在同一轮全量里也绿；**组中形态已在同批改动上补齐**（2026-09-25 新增场景 18/19，见下面「组中顶替的两段补齐」）。**不关闭**：① 真机双端顶替未验（见 RV-5）；② 「顶替后不再补报」只在 mock 流下验过，后端真收到迟到 POST 时到底会写坏谁的那一轮，没有服务端侧证据；③ ~~顶替发生在组中时的收场路径未单独造样本~~ 已由 18/19 闭合。
      - 回归结果补（2026-09-26 单轮全量，当前构建）：同一轮里 **16（41 条、18.1s）、18（31 条、15.4s）、19（51 条、21.7s）
        三条一起绿**，即"组末被顶替能收卷"和"组中顶替的两种收场（有无后续题）"在页面上各验过一次，
        三条全程 mock、不写共享库。真后端侧同一天再添一次自然佐证：主流程走查探针重进模块流时，
        真实 SSE 序列是 `one_group → session_replaced → one_group → one_group_question_all_error` ——
        第一条流被第二次建流顶掉时后端确实发了 `session_replaced`，而页面照常推组、收卷、产出报告
        （`scope=attempt&total=5&correct=0&answered=5`），没有回到本条的死等。
        仍未验的还是原来那两条：① 真机双端顶替（RV-5）；② 「顶替后不再补报」在服务端真收到迟到 POST 时会写坏哪一轮。
      - **2026-09-26 真机 RV-5 首测未真正触达顶替路径**：手机上没看到静默，而是弹了
        「网络中断，已加载题目可继续作答或提前交卷」并可继续作答 —— 这条 toast 出自 `exercise/index.tsx:154-161`
        的 SSE **`onError`** 分支，而顶替（`session_replaced`）按设计是静默不弹（D21 后续优化段）。
        判读：用户切去操作 Mac 时手机进了后台，练习页 `useDidHide` 主动 `task.abort()`（`services/learn.ts:744`），
        **顶替还没发生、连接已经自己断了**，所以这一格不算复现也不算通过（重测步骤见 RV-5）。
        顺带确认一件对定责有用的事：**"被顶替"与"切后台断流"在页面上共用同一个 onError 收场、分不开** ——
        矩阵最后一行「无后续题/断网/旧连接被替换」三种收场里，后两种对用户是同一条提示。本条不关闭。
      - **组中顶替的两段补齐（2026-09-25，全程 mock、不写共享库）**：造的时候才发现「组中」不是一条路径，是两条，差别只在**本地还压着下一组题没有**。
        - `18-module-replaced-mid-group`（31 条）：只推首组、流保持活着，组中补 `session_replaced`，不作答推到本地最后一题再点「继续」→ **不弹**「本组还有未答题」，直接收卷、汇总恰好一次、`/module_question` 零新增、报告 `total=5 / answered=2 / correct=2`。这条「不弹」是实跑读出来的既有行为（`isStreamEndedAtLastQuestion` 捷径：流已结束 + 本地最后一题 → 按钮本身就是交卷入口）；**第一版按「会弹」写断言，当场红在这一条**，红过之后才把分支读准。
        - `19-module-replaced-with-next-group`（51 条）：一次推两组（10 题全落地）后在组中顶替，同一个组末就**会**弹未答确认；确认时页面要走 `submitUnansweredModuleQuestions` 补报 —— **这条分支 16 和 18 都一次没走到过**，也正是「旧页面写进另一端那一轮新会话」最现实的入口。断补报零新增 + 次组 5 题答完仍零新增 + 收卷一次 + 报告 `total=10 / answered=7`。
        - 反向对照：把 `handleModuleQuestionChecked` 里的 `moduleReplacedRef` 守卫改哑、重新构建产物跑 19 → 红在「确认后补报没有发出 /module_question」（实际 5、预期 2）。一红两用：证明补报真的被触发（不是空转），也证明拦住它的就是那条守卫；`/tmp` 备份 + `diff -q` 核对还原后复绿。
        - **一条待拍板的口径（本次只钉事实，没改行为）**：被顶替的旧页面仍然可以继续答完已经加载的下一组、写 `/do_question` 并交出一份成绩（19 里那 7 题）。后端那一轮已经不属于它了，但单题记录与报告照产。要不要禁止（或至少提示「本轮成绩不计入模块进度」），属产品口径，未擅自改动。
    - [x] BF-012 [回归通过（E2E + 单测）] weapp / E2E 前置：`ensureLoggedIn` 只看 storage 里有没有 token，会话失效与后端故障分不开
      - 环境：2026-09-25 微信开发者工具 `2.01.2510290` + 基础库 `3.17.3`；后端 dev profile、端口 2097；Docker Redis `study-redis`
      - 测试数据：测试账号别名（手机号只从 `STUDENT_MOBILE` 读，不入库）；探测接口 `GET /student/current_info`（只读、无参数）
      - 前置条件：E2E 回归的登录/退出前置（`../weapp/scripts/e2e/login.mjs`）
      - 操作步骤：1. 让 storage 里留着一个后端已不认的 token（或把后端探测地址指到不可达端口）；2. 跑一轮回归；3. 看红点落在哪里
      - 预期结果：token 失效要能自己重登恢复；网络不通、5xx、探测本身没结论时要**报前置失败**并说清原因，不能靠重登把故障洗成一次绿色通过
      - 实际结果（修复前）：判据只有一行 `Boolean(session && session.token)`。会话过期时前置照样报「复用已有登录态」，于是整轮以「课程详情没加载/章节树 0 个节点」这类离根因很远的形态红掉（2026-09-25 那三次全量里，这一类与真正的后端负载抖动混在一起，靠 `curl` 才分得开）；反过来若把「红」一律当「token 不行」去重登，后端故障就会被重登掩盖
      - 证据：`../weapp/scripts/e2e/login.mjs` 旧版 `ensureLoggedIn`；`../weapp/doc/test-cases.md` §0 的 2026-09-25 轮次记录
      - 定位与影响：测试 harness 自身（weapp 仓库 `scripts/e2e/`），不是用户侧缺陷，P3。用户侧同源现象是 `request.ts` 的 401 分支（清态 + `navigateTo` 登录页 + 「登录已失效，请重新登录」），它顺带是 BF-009 那一类「被 `navigateTo` 压栈的页」的来源之一，真机表现并入 RV-1 观察，不单列
      - 修复记录：2026-09-25。① 新增纯函数 `classifySessionProbe`：401/403（含 HTTP 200 包裹的业务码 401）判「重登」，5xx、`request:fail`（观测层记作 `statusCode 0`）、探测没回来、**2xx 但读不到业务码**、404 一律判「前置失败」；② 探测在**小程序服务层内**用 `wx.request` 发（不是 node 侧 fetch），这样它和页面走同一个网络栈、同一条 `Authorization` 头，也能被观测层记进 `state.requests` 供归因；③ 地址取 `config.apiBase`（默认与 `config/dev.ts` 的 `API_BASE` 同值，隧道/局域网构建用 `E2E_API_BASE` 覆盖）；④ 登录成功之后再探一次，"登录页报成功但后端不认"不再能进场景；⑤ guest 前置同源修：token 已被后端判失效时进设置页就会被 `request.ts` 清态带回登录页，那时**已经**是未登录态，不再傻等退出按钮（那是一次假红）
      - 自动化验证：`pnpm test` 455 条（新增 `../weapp/tests/scripts/e2e/login.test.ts` 18 条：分类器逐分支、注入侧函数体自包含与两种响应体、`apiBase` 与 dev 构建的防漂移、guest 前置三条）。变异 8 个：7 个被杀（去掉 `settled` 判定、401 写成 400、去掉业务码缺失判定、非 2xx 一律判重登、业务码非 0 也放行、去掉 guest 短路、短路换文案），1 个等价变异（`statusCode === 0` 单写与不写同解，保留是它为观测层的约定）。E2E 侧新增常驻场景 `17-preflight-session`（11 条断言）：真实会话复用不重登 → 探测被 mock 成 500 必报前置失败且零登录请求 → 一次性 401 走真实登录页重登并钉在那条被劫持的探测上、随后真实探测回 200
      - 回归结果：2026-09-25 通过 —— `--only=17`（11 条、11.7s）与 `--only=01,02,17`（3/3、41 条）两轮，后者在同一轮里跑出五条前置路径：guest 真实退出、无 token 首次登录、有效会话复用、500 报前置失败、401 重登。另做一次真故障对照：`E2E_API_BASE=http://localhost:59999 pnpm e2e -- --only=17` 在真实 `request:fail` 上于前置即中止整轮（诊断行 `HTTP 0、errMsg request:fail`），一条场景都没跑、也没有偷偷重登。`--only=17,14`（47 条全绿、14 开局没有降级）另证了一件事：本场景中途真重登一次，紧跟其后的场景不受影响。**两处仍未覆盖**：① 真·token 过期（Redis key 自己到期）没造样本 —— 那要删共享 dev 后端的会话 key，会顺手废掉别人正在跑的账号，改用替身 ctx 在单测里钉分支；② 本条只动前置，无页面交互，故不占真机清单
    - [x] BF-020 [已修正（夹具与页面口径不一致，非产品缺陷）] weapp+study / 测试夹具：模块练习未答题被按「计入汇总、算 error」构造，导出了一整套不成立的结论
      - 环境：2026-09-26 macOS 26.7 arm64；`study` HEAD `cb620bb`、`weapp` HEAD `b2281f7`；独立 `mysql:8` 容器
      - 现象：昨晚落 D 项对账 IT 时，夹具 `module-report-attempt-v1.json` 声明 `unansweredCountsAsErrorInSummary=true`，据推出「6 题 / 3 对 / 50% / 红」，并写下「报告说 3 错、错题本只多 2 条」「未答在单题表里与答错同值、事后分不开」两条产品结论
      - 核对结果（2026-09-26 上午，用户评审指出后逐条重看源码）：
        1. `weapp/src/subpackages/learn/pages/exercise/index.tsx:313` 传的是 `unansweredAsError={false}`，`ExerciseContainer/index.tsx:135` 默认值也是 `false`，仓库里没有第二个调用点；
        2. `src/utils/exerciseResult.ts:36-48`：只有 `unansweredAsError=true` 才为未答产出条目 —— false 时未答**既不进汇总也不提交单题记录**，所以「未答在单题表存成 error」与「未答没有单题记录」两句不可能同时成立，我上一版两条都写了；
        3. `src/subpackages/learn/pages/report/index.tsx:337-340` 报告页是 答对 / 答错 / 未答 三个指标分开显示，「报告显示 3 错」不成立；
        4. 模块练习的未答只通过 `POST /module_question` 补报（`ExerciseContainer/index.tsx:286-300` → `handleModuleQuestionChecked`，`index.tsx:220-232`），该接口只驱动后端组末决策，不落 `do_question_info`。
      - 正确处理：改夹具，不改产品。重建为 `module-report-attempt-v2.json`（5 题计分 / 3 对 / 60% / 黄，`do_question_count=5`），IT 与 weapp 断言同步；两侧 SHA-256 常量重钉，**以 weapp 自己 prettier 输出的字节为准** = `8bc6ef7bb5629e6928aeba949dec5f4cc31ca95dfcdf00cbb41353a20adf8ad8`（先前手工规范化成 `80ffb1f5…`：短数组被展开成多行，weapp 提交时 lint-staged 又按项目配置合并回一行，于是常量自己变红、两仓库 HEAD 字节不再一致 —— 2026-09-26 提交时发现并改钉）。IT 的汇总载荷改为与 `buildQuestionResults(…, false)` 同口径，原先硬编码的 `"red"` 也改成读夹具值。
      - 证据：`mutation-evidence/D/20260926T00*/SUPERSEDED.md`（旧口径归档不删不改写，只标失效）；`mutation-evidence/D/20260926T095952+0800-*`（修正后的基线 6/6、三条变异各红 1 条、`cmp` 还原）。weapp `npx vitest run tests/utils/moduleReportFixture.test.ts` 5/5
      - 顺带留下两条**真实存在、但仍需产品核对**的口径，拆到 BF-021 / BF-022，不再混在本条里
      - 教训（写进方案 §6）：夹具的 `wireContract` 必须写「页面实际传的开关值 + 代码行号」，不能写「函数支持的某条分支」；否则测试会把自己的假设当成产品行为
    - [x] BF-027 [已修复（507 条单测 + 变异；兜底定成纯图标，模拟器 7 条 + 真机档 A 均通过）] weapp / 我的·设置·首页等所有后端图：加载失败时既无占位也无提示，成功的操作被用户读成"设置无效"
      - 环境：2026-09-26 真机微信小程序（iOS/Android 未区分，单台设备）；基础库以真机为准；后端 dev profile、端口 2097，
        走 `pnpm build:weapp:device` 的 prod 产物 + 预览码；`API_BASE=http://192.168.31.116:2097`
      - 测试数据：账号别名（手机号只从 `STUDENT_MOBILE` 传）；「我的」页头像 `student_info.avatar`，桶 `student-avatar`
      - 前置条件：已登录；后端 `external-host` 当时解析成不可达地址（见下面"触发条件"），头像 URL 已写入库
      - 操作步骤：1. 「我的」页点头像区，用微信 `chooseAvatar` 选一张图上传；2. 观察提示与头像；3. 退出登录再重新登录，再看头像
      - 预期结果：上传失败/图片不可达时，页面要么显示可辨识的兜底（占位或"加载失败，点击重试"），要么给出与操作结果一致的提示
      - 实际结果：`POST /student/avatar` **成功**、后端也确实回写了库（`StudentInfoServiceImpl.java:1099-1105`）、
        页面弹了「头像已更新」—— 但 `<Image>` 的 src 一直取不到本地临时路径，头像区渲染成**纯空白**（连默认灰人形都没有，
        因为 `my/index.tsx:178` 的 `avatar ? AssetImage : 人形占位` 只看字段有没有值，不看图能不能加载）。
        结果用户把一次**成功**的操作读成"设置无效"（本轮真机就是这样）。
      - 证据：真机现象由用户 2026-09-26 报告；代码侧 `src/components/AssetImage/index.tsx:36-58` ——
        `useDeviceSafeSrc` 的 `downloadFile` 分支 `.catch(() => {})` **静默吞掉失败**，`res.statusCode !== 200` 时也直接 return，
        两条路都让 `localSrc` 保持空串，最终 `<Image src="">`；组件没有 `onerror` 兜底、没有重试入口、没有失败文案。
        触发条件本身是环境侧的（`application-dev.yml:65` 的 `external-host` 默认值是旧局域网 IP `36.99.116.26`，
        本机重启后端时漏带 `EXTERNAL_HOST=localhost` → 新上传的头像被拼成不可达地址；`AssetImage` 只重写 `localhost`，
        死 IP 原样透传）。这一半已处置：18:17 带 `EXTERNAL_HOST=localhost` 重启，`api-smoke.sh` 16/16。
      - 定位与影响：weapp 前端组件缺陷（环境只是引子）。任何后端图片不可达（桶没匿名读、外链是历史隧道域名、
        上线后 `localhost` 替换规则不再适用、真机弱网）都会表现成"安静地空白"，且与"数据本来没图"（走人形占位）
        在视觉上是两种状态、在用户理解上都是"没生效"。影响面：首页/学习/课程/内容/我的 六处后端图（见 `AssetImage`/`ImagePlaceholder` 引用清单）。
        P2（可绕过、不脏数据，但会把成功操作显示成失败，排查时极易误判成接口或登录态问题）
      - 修复记录：**已修（2026-09-26，用户点头后做）**。判据抽成纯函数 `decideImageRender`
        （`../weapp/src/utils/assetImage.ts`），组件只报事实：`src/components/AssetImage/index.tsx` 里
        下载非 200 / `.catch` / `<Image onError>` 三条失败路径一律置 `failed`；`failed` 时渲染
        `.asset-image-fallback`（新增 `index.scss`，沿用调用方 `className` 以保住尺寸与圆角）并给**一次**点击重试
        （重试靠换 `<Image key>` 逼基础库重取 —— src 一模一样时它自己不会重拉）。两条刻意保留的边界：
        ① **没传地址不算失败**（那是"本来没图"，由 `ImagePlaceholder` 出灰底占位；报 failed 会把缺数据说成故障）；
        ② 下载中也不报失败（免得首帧闪一下错误态）。与 `request.ts` 的 4xx 分提示是两件事，没有合并做。
        原候选改法：`AssetImage` 里
        ①`downloadFile` 失败/非 200 时把该 URL 记为失败态并回落到一个可辨识的兜底（默认人形或"图片加载失败"块），
        ②组件内 `onerror` 同样走这条兜底；③可选：给一次点击重试。
        属纯逻辑的部分（失败态判定与回落选择）要按 weapp 约定同步进 `tests/`，页面链路则给 E2E 加一条
        "注入图片接口失败 → 页面出现兜底而不是空白"的场景
      - 自动化验证：`tests/utils/assetImage.test.ts` 10 条（空地址、下载中、拿到本地路径、ready 却无本地路径、
        失败可重试、重试用尽、直载渲染远端地址、直载 onError 不被当成"还在下载"、直载重试用尽）；
        `pnpm test` 484 → **507 条**，`pnpm lint`/`pnpm typecheck` 全绿。
        **变异 6 个全部被杀**：空地址也报 failed、忽略本地路径直接发远端地址、删掉失败分支、`canRetry` 不看 `retried`、
        下载中也报 failed、失败时仍返回原 src（每个变异前先还原基线再改，避免叠改；还原用 `diff -q` 核对）
      - 回归结果（当时的口径，2026-09-27 已翻篇，见下面两行）：**页面这一半曾待真机回归**，原因不是没做、而是模拟器做不到 —— `isRealDevice` 在开发者工具里是 false，
        `downloadFile` 分支根本不执行，而模拟器又允许 `<image>` 直载 http、不会给 `onError`。
        已登记成 RV-2 的子项（做法见下面 RV-2）。按工作区规矩**不拿单测绿当这条关闭**；
        "上传成功却显示空白"这一层已经消掉，显示效果以真机为准
      - **2026-09-26 真机首测：逻辑成立、样式不合格**（用户截图）。「我的」页头像格里出现了兜底、
        也不再是空白 ⇒ `downloadFile` 失败转 `failed` 这条路在真机走通了；但整句「图片加载失败，点击重试」
        在**圆形**格子里被圆角裁掉了两端 —— 头像是 156px 的圆，22px 字号下换行后第一行 7 字 ≈ 154px 正好顶满直径，
        而那一行所在高度的弦长比直径短，于是左右各切掉半个字。
      - **样式定稿：纯图标、不放字**（同日，用户看过截图后拍的方向）。中间一版曾给圆形格子加 `compact` 短文案
        （两行 4 字）并把兜底改成列布局，但那仍是在"猜每个格子放得下几个字"，于是整条文案撤掉：
        失败时渲染一个纯 CSS 的「取不到的图」图标（框 + 日 + 山 + 一道斜杠，刻意不复用"本来没图"的灰人形），
        重试用尽时整块压暗（`.is-exhausted`）表示再点也没用。`compact`/`fallbackLabel` 与那 3 条单测一并删掉，
        `pnpm test` 回到 **507 条**（src 侧 283），`pnpm lint`/`pnpm typecheck` 全绿。
      - **模拟器侧新增一条页面检查，不用停共享容器**：`WEAPP_ASSET_BASE=http://127.0.0.1:59999 pnpm dev:weapp`
        把图片源站指到死端口，接口仍在 2097 ⇒ 只有图挂（`config/dev.ts` 现在读这个变量，缓存桶也已把它算进
        `cache.name`，做法写在 `../weapp/AGENTS.md`）。探针 `--only=02 --probe=probes/bf027-fallback-style.mjs`
        实测 **7 条**：首页运营位 4/4、内容列表封面 5/5 都渲染图标节点、文字节点 0、尺寸没塌（358×156 与 62×62）。
        **反向对照**：把图标换回 `<Text>` 整句，同一探针红在「每个兜底都画了图标（0/4）」，
        那张失败截图里小方格正被裁成「载失/败，点」—— 与真机报的同一形态。
        选择器写法记一次坑：图标与文字是兜底节点的**子节点**、不带调用方传下去的 class，
        必须用 `.host .child` 的后代形式；写成 `.host.child` 会恒为 0，把"没有文字"验成假绿。
      - **2026-09-27 真机档 A 通过后，余下尾巴只有一条**：① ~~`downloadFile` 那条分支模拟器走不到、真机复看归 RV-8~~
        已验（死图源站预览码 `qr10-A死图档.png`：图标、无文字、不被圆角切、点一次重拉、用尽压暗且不自动重刷，见 RV-8）；
        只剩"源站恢复后点一次能拉出图"属档 B（要停/起 MinIO 才造得出这个时序）。
        ② 这次失败**具体是哪张图、哪个地址**还没跟用户对上（历史死 IP 的旧行 vs 重传后仍失败 —— 后者说明
        `localhost` 改写在真机没通，是另一条缺陷），所以 RV-2 的头像那一格不能算过；
        ③ 模拟器里该账号「我的」页头像槽位实测为 0（`student_info.avatar` 当前为空，走的是灰人形），
        所以圆形那一格本轮只量到了内容列表封面（120px 圆）与首页运营位（方形），头像圆没样本。
    - [x] BF-028 [已修复（回归通过：① 请求超时 + ② 心跳 + ③ 时长；模拟 514 条 + 真机静置复测）] weapp / study: 课程详情·模块练习：静置想题超过约一分钟，页面自己弹「网络中断」并结束取题流
      - 环境：2026-09-27 真机（单台设备，iOS/Android 未区分）；后端 dev profile、端口 2097；`pnpm build:weapp:device` 的 prod 产物 + 预览码
      - 测试数据：账号别名（手机号只从 `STUDENT_MOBILE` 传）；数学第 1 章模块练习
      - 前置条件：已进入模块练习并拿到首组题（`one_group` 已下发），页面停在某题上**不做任何操作**
      - 操作步骤：1. 进模块练习、答 1 题；2. 手机保持前台亮屏、静置不动；3. 观察是否出现提示
      - 预期结果：想题多久都不该被判定为"网络中断"；只有真的断流才该提示
      - 实际结果：静置一段时间后**突然弹「网络中断，已加载题目可继续作答或提前交卷」**，且这条 toast 一闪而过读不完
        （用户 2026-09-27 原话：「toast提示时间好短，建议改为3s」）。本次 RV-5 顶替测试就是被它抢先，手机那条流在我起流之前已经死了
      - 证据（代码事实，**阈值未实测**）：① `src/services/learn.ts:699` 的模块 SSE `Taro.request({ enableChunked: true, ... })`
        **没有传 `timeout`**；② `src/app.config.ts` **没有 `networkTimeout`** ⇒ 走微信默认的 request 超时（文档口径 60s）；
        ③ 后端 `ModuleQuestionServiceImpl.java:92` 是 `new SseEmitter(6000_000L)` = **100 分钟**，不是服务端主动收的；
        ④ 页面侧落点是 `src/subpackages/learn/pages/exercise/index.tsx` 的 `onError` 分支。
        ⇒ 空闲连接被**客户端按请求超时**切掉。没实测的是：到底多少秒、以及收到首包后计时会不会重置 —— 这两点决定改法取值
      - 定位与影响：weapp 前端（客户端请求超时），P2。想题超过一分钟是常态行为，却被提示成"网络中断"，用户会以为是自己网坏了；
        副作用还有一条：它让**真机的 `session_replaced` 永远撞不到**（RV-5 两次都是先被这条踢掉），等于挡住了 BF-011 的真机回归
      - 建议改法（**未拍板，本轮未改**）：① 给这条 SSE 显式传大 `timeout`（例如 10 分钟，与服务端 100 分钟留足余量），
        改动一行、风险最低；② 或后端按周期发 SSE 注释行做心跳保活 —— 那属 study 侧改动；
        ③ 顺带把"空闲被切"与"真断网"在文案上分开（现在共用同一句话，用户无从判断该不该重试）
      - 顺手已改（2026-09-27，用户点头的只有时长这一项）：该 toast 由默认 1500ms → **3000ms**
        （`exercise/index.tsx` 的 `onError` 分支，同页另一条「当前题目不足，练习提前结束」仍是 2500ms，未统一、待用户定）
      - 回归结果：toast 时长那一改属真机肉眼项，需重出预览码复看；BF-028 本体未修、无回归
      - 修复记录（2026-09-27，用户选了 ②+③，没选 ①）：
        **② 后端心跳**（`study` 提交 `116af9c`）——`ModuleQuestionServiceImpl` 给每条取题流挂 20s 周期的
        `SseEmitter.event().comment("ping")`，会话清理（正常收场 / 被顶替 / 写失败）一律连带取消心跳任务，
        调度线程设成守护线程。一个必须钉住的细节：**Spring 的纯注释帧确实以 `\n\n` 收尾**，
        否则小程序按 `\n\n` 切块永远切不出来、心跳等于没发 —— 这条写成了单测断言。
        **③ 文案分流**（weapp 提交 `4f1af2d`、`41ba347`）——判据抽成纯函数 `moduleStreamFailureNotice(errMsg)`：
        带 `timeout` 说「连接超时」，其余说「网络中断」，两句都保留"可继续作答或提前交卷"；toast 时长 1500ms → 3000ms。
      - 自动化验证：`study-biz` 全模块 `mvn -pl study-biz test` **162 条 0 失败**（含 4 条新心跳测试），
        **变异 3 个全部被杀**（间隔改成 120s 红、帧改成 `.name("ping")` 红、`clearSessionInfo` 里删掉取消心跳红 2 条）；
        weapp `pnpm test` 507 → **511 条**、`pnpm lint`/`pnpm typecheck` 全绿；
        后端重启到含心跳的构建后 `api-smoke.sh` **16/16**（含 `SSE_FIRST_EVENT`）。
      - 页面回归（模拟环境）：新探针 `--only=17 --probe=probes/bf028-heartbeat-frame.mjs` **5 条、28.4s**，
        实测 `:ping` 在**第 19 秒到达小程序**，且收到的包里没有任何 `event:ping`（前端解析器把注释帧直接忽略）；
        真后端长流 `--only=03` 在心跳构建上重跑 **59 条绿、50.8s**（流活了 50s，跨了两个心跳周期）。
        过程里探针先红过一次，原因是判据取错字段（`observer.read()` 回的 `chunks` 是**字符串数组**，
        再取 `.text` 恒为 `undefined`），**不是心跳没生效** —— 这个坑记在 `../weapp/doc/test-cases.md` §0。
      - 回归结果（当时的口径，结论见下一行）：模拟环境通过。**曾待真机验收**：静置 ≥3 分钟不该再弹任何提示，
        且如果 ① 的怀疑成立（微信按"总时长"而非"空闲"计时），心跳再密也挡不住 —— 所以真机这一格是
        BF-028 的**验收**，不是走过场；顺带看一眼断流提示是不是 3 秒、超时与断网两句有没有分对。
      - **2026-09-27 真机验收：② 不够，一分钟时照样弹提示**（用户实测）。同一条构建在开发者工具里
        拉长到 130s 重测：流**一直没切**、期间收到 **7 帧 `:ping`**（探针 `p5-bf028-heartbeat-frame.mjs`，6 条、158.5s）。
        ⇒ 两个结论：① **开发者工具不执行这个 60s 超时**，所以这类"客户端计时"缺陷在模拟器里既复现不了也证不了，
        我之前那句"心跳生效"只覆盖了"帧到得了、不被当成事件"，**没覆盖 60s 这条线**（探针当时只等到 45s）；
        ② 真机上心跳到了仍被切 ⇒ 微信对这条 `request` 按**总时长**计时（或至少不受下行活动影响），
        **方案①（给这条 SSE 显式传大 `timeout`）从"可选"变成"必须"**，② 只是把"空闲"这一半补上、单独用不成立。
      - 下一步（待用户点头，因为 ① 是他先前明确没选的那项）：`src/services/learn.ts` 的 `connectModuleQuestionStream`
        里给这条请求加 `timeout`（取值建议 ≥ 后端 emitter 的 100 分钟，或退一步取"够长 + 页面自己会 abort"的值），
        改完再上真机静置 ≥3 分钟复验。
      - **2026-09-27 真机回归通过（① 由用户实现，我复核）**：`connectModuleQuestionStream` 的 `Taro.request`
        加 `timeout: 101 * 60_000`（weapp `b9315fe`），覆盖后端 emitter 的 100 分钟会话并留 1 分钟收尾；
        ② 心跳与离页主动 abort 都保留。用户真机静置复测**不再弹提示**。我这边独立复核：`pnpm test` 507 → **514 条**
        （新增"超时预算"与"连续 4 帧心跳后仍能收到下一组"两条）、lint/typecheck/prettier 全绿、
        `dist` 里查到 `timeout:606e4` 且没有比它更新的源文件。
        ⇒ 反过来把 ② 的定位说清：**心跳不是本条的解药**，它只解决"连接空闲"，不解决"请求自身有寿命"；
        两者现在都在、各司其职（心跳还兼着"服务端 100 分钟内一直有下行活动"与后续判活的余地）。
      - 连带出的一条（2026-09-28，另登记为 **BF-036**）：① 把超时抬到 101 分钟之后，"真断网"那一半没人管了 ——
        飞行模式没有 RST、`fail` 不会来回，页面可以一个多小时毫无反应（用户 RV-11 实测：等近三分钟无提示）。
        已补客户端空闲看门狗（连续 60 秒无字节即判死并 abort）。**本条结论不变**：请求寿命与链路活性是两件事，
        现在分别由 `timeout`（101 分钟）和看门狗（60 秒）各管一件，别再拿其中一个去解释另一个的现象。
    - [x] BF-029 [已修复（采纳建议 ②：去掉归因；单测 + 模拟器页面证据通过；**真机可读性 2026-09-28 RV-13 已过**）] weapp / 课程详情·模块练习：断流提示的"超时/断网"分流在真机上判不准，超时也被说成「网络中断」
      - 环境：2026-09-27 真机（含 ③ 分流的构建）；后端 dev profile、端口 2097
      - 前置条件：进入模块练习拿到首组后静置（当时 ① 还没做，一分钟就被切）
      - 实际结果：屏幕上弹的是「**网络中断**，已加载题目可继续作答或提前交卷」，不是「连接超时…」那一句
      - 证据（推理链，**原始 errMsg 至今没采到**）：把 `timeout` 提到 101 分钟后现象消失 ⇒ 根因确实是请求超时；
        而当时弹的是网络那一句 ⇒ `moduleStreamFailureNotice` 的判据（`/timeout/i`）**没命中真机的 errMsg**。
        iOS 侧超时一般是 `request:fail` 带 `NSURLErrorDomain Code=-1001` 之类字样，不含 "timeout" 这个词。
      - 定位与影响：weapp 前端，P3。不影响功能与收场路径，只是把"超时"说成"网络中断"，
        与 BF-028 想解决的"别让用户怀疑自己网坏了"正好相反。**顺带更正我自己上一轮的推断**：
        我当时说"errMsg 不带 timeout ⇒ 不是超时，① 无效"——这条不成立，判据本身在真机上就是哑的，
        不能拿它输出的文案当归因证据。
      - 建议改法（未拍板）：① 放宽判据（把 `-1001`、「超时」等一并算超时），等于在猜各端 errMsg 格式；
        ② 或者**去掉分流**，合成一句不猜原因的文案（如「取题连接已断开，已加载题目可继续作答或提前交卷」），原因只进日志。
        我倾向 ②：真机 errMsg 一次都没采到，任何判据都是猜；③ 当初就不该按"能分辨"来设计。
      - 回归结果（2026-09-27 修复）：屏幕上不再分「超时/网络中断」——`src/utils/modulePractice.ts`
        删掉两句分流文案，只留 `MODULE_STREAM_NOTICE_DISCONNECT =「取题连接已断开，已加载题目可继续作答或提前交卷」`；
        `moduleStreamFailureNotice()` 保留为**刻意不看 `error` 内容**的接缝（原始 `errMsg` 只进
        `exercise/index.tsx` 那行 `console.warn`），这样"别再按 errMsg 分文案"这条决定有地方可断言。
      - 自动化验证：`tests/utils/modulePractice.test.ts` 断 7 种 `errMsg` 形状（含 iOS 的
        `NSURLErrorDomain Code=-1001`）都得到同一句；全量 `pnpm test` 526 条、`pnpm lint`、`pnpm typecheck` 全绿。
      - 页面回归：`pnpm e2e -- --only=14,15,16,18,19` 5/5 通过（207 条），其中场景 15 在真页面上
        等到新那句 toast 且**恰好一次** —— 改动确实落在页面链路上，不只是单测里成立。
      - 仍待办：真机上这句 3s 是否读得完（`duration: 3000` 按上一轮真机反馈调的，本轮未复测）；
        反向对照见 `mutation-evidence/FIX-BF029-030/`。
      - **真机复核（2026-09-28 16:24，RV-13，通路：预览码 + 后端重启制造真断流）**：用户原话复述为
        「取题连接已断开，已加载题目可继续作答或提前交卷」，与代码常量**逐字一致**、只弹一句、约 10 秒内出现，
        并追加评价"我觉得挺好"。⇒ 两个结论：① 这句在真机上读得通、也确实把两个下一步动作（继续作答 / 提前交卷）
        点名了，原建议 ② 成立；② 用户能逐字复述整句 ⇒ 3s 时长够用，但这是**间接证据，没掐表**。
        飞行模式（无 RST）那一类当时还没修好，归 BF-036，不在本条结论范围内。
    - [x] BF-030 [回归通过（①+② 已改；① 于 2026-09-28 拿到自动化证据；**真机 2026-09-28 16:24 已过**）] weapp / 课程详情·模块练习：断流后在组末点「继续」，保存成功却掉回第 1 题，而不是进报告
      - 环境：2026-09-27 真机（含 BF-028 全部修复的构建）；后端 dev profile、端口 2097
      - 前置条件：进入模块练习拿到首组，答到**组末**；期间网络被切断（本轮是 RV-6 的飞行模式），
        `streamEndReason` 落成 `'network'`
      - 操作步骤：1. 断流后把当前组答完；2. 停在最后一题点底部按钮；3. 观察落点
      - 预期结果：与"题库不足正常收卷"那条一致 —— 保存完成后直接进本次报告
      - 实际结果：底部按钮这时仍写着**「继续」**；点下去保存成功，但页面**跳回第 1 题**（回顾态），
        报告要再点一次页脚的「查看报告」才进得去。用户原话：「在最后一题时, 切换下一题时, 出来的不是报告, 而是直接跳转到第一题了」
      - 证据（代码链路，逐段可查）：`ExerciseContainer/index.tsx:728` 的 `isStreamEndedAtLastQuestion`
        要求 `streamEndReason === 'normal'` ⇒ 断流时为 false ⇒ 按钮文案落到「继续」（同文件 :951-957）
        ⇒ `handleEndAction` 走 `handleImmediateContinue`（:734-737）⇒ `resolveModuleContinue` 在组末且无未答时
        返回 `wait-for-next-group`（`utils/modulePractice.ts:146-152`）⇒ pending 判定流已结束
        （`resolveModulePendingProgress` :176-188）⇒ `handleSubmitPaper(true)` **不带** `navigateToReport`
        （:616）⇒ `reviewIndex = streamEndReason === 'all-wrong' || reportCallback ? currentIndex : 0`（:498-500）⇒ **回到第 1 题**
      - 定位与影响：weapp 前端收场一致性，P3。**不是死路也不是数据问题**：保存成功、报告入口就在页脚、
        本轮 RV-6 同时确认「已答」数与实际作答题数一致（没有重复提交）。不对的是两点：
        ① 明明没有下一组可等，按钮却写「继续」；② 同为"流已结束 + 组答完"，`'normal'` 直接进报告、
        `'network'` 掉回第 1 题，用户无从判断这次练习到底结没结束。
      - 改法（2026-09-27 拍板：①+② 一起做，落在下面两条改动上）：① 把断流收场也接上
        `navigateToReport`（与 `'normal'` 对齐）；② 让组末判定接受 `'network'`，按钮直接写「查看报告」。
      - 触发范围（2026-09-27 由 RV-5 顺带收窄）：**只有 `endReason === 'network'` 会踩**
        （真断网、或 BF-028 那种到寿被切）。被顶替（`session_replaced` → `'normal'`）与题库不足（`'normal'`）
        两条路都直接进报告 —— 同一台设备在 RV-5 里就是"静默 + 出报告"，没掉回第 1 题。
      - 回归结果（2026-09-27，部分修复）：**②已落地**——组末按钮的判定抽成纯函数
        `isModuleReportEntryAtLastQuestion`（`src/utils/modulePractice.ts`），`'network'` 与 `'normal'`
        同等对待、`'all-wrong'` 走自己的复习提示、没有原因不擅自收卷；页面用它决定按钮文案与落点。
        **①也已落地**——组末 pending 收场改成 `handleSubmitPaper(true, navigateToReport)`，
        与按钮路径一样直接进报告。**但 ① 目前没有自动化证据**：
        把那一行改回不带回调，场景 15 与单测**都还是绿的**（变异存活，已按"存活"而不是"杀掉了"
        归档在 `mutation-evidence/FIX-BF029-030/20260927T213200+0800-finish-drops-report-callback/`）。
        原因是 15 的断流发生在答题之前，页面从没进过等待态，走不到那条路径 —— 上一轮写的
        "修法落地时要把这条断言补进 15 或 14"这条缺口**仍然没补**，只是这次是量出来的。
        **同日全量内复证**：15 在 19 场景那一轮里同样 72 条绿；它现在**结束在报告页**（以前结束在练习页），所以紧随其后的 16 开局第一步 automator 不生效、走页面内 `wx.reLaunch` 兜底 —— 本轮 14/15/16 各记一次同签名降级，只降级不判红。这是 BF-030① 那条改动带来的**新现场**，不是回归。
        补法（下一步）：15 加第二子流程 —— 推流规则不带 `endWith`（流保持活着）→ 答完首组 →
        组末点「继续」进等待态 → 用现有 `pushStreamChunks` 补一条 `no_find_question`/`empty` →
        断收卷且落在报告页；不需要新造 harness 能力。
      - **补覆盖结果（2026-09-28，上面的"下一步"已做完）**：场景 15 加了第二子流程 ⑥（37 → **72** 条），
        走位正是上面那五条。重跑同一条变异（把 pending 收场的 `navigateToReport` 删掉）：
        **前 70 条照常全绿，只红在新断言**「组末点「继续」之后才断流：收卷要直接进报告（BF-030 ①）」，
        读数 `实际 subpackages/learn/pages/exercise/index｜预期含 learn/pages/report`；恢复后 72 条全绿。
        ⇒ **① 从此有自动化证据**，变异记录已就地更新为「09-27 存活 → 09-28 被杀」
        （`mutation-evidence/FIX-BF029-030/20260927T213200+0800-finish-drops-report-callback/`，
        含 09-28 的 `logs-20260928/`）。单测 29 条仍杀不掉这一条分支（依赖 React 状态推进，纯函数层判不到），
        这是分工而不是遗漏。
      - **两处偏差（同日如实记）**：① 变异仍施加在共享工作树原地（与 09-27 同）；
        ② 09-27 的收尾脚本从 `/tmp` 取原始字节失败（目录已清理），**工作树带着变异行过了一夜**，
        09-28 用反向 Edit 改回并按 HEAD + 字节 SHA（`f3fff2d8f880…`，与 09-27 记录的原始字节一致）确认恢复。
        教训：恢复手段是 `git`，不是 `/tmp` 里的 pristine 副本。
      - **顺带抓到一条 BF-009 的新落点**（2026-09-28）：恢复后的 15 连红三次，红在半程 ① 的报告断言，
        签名是**业务代码自己发出的** `navigateTo(…/report)` 回调 `fail timeout` 且页面栈没换
        （同一行诊断里 `navigateTo(exercise)` 也报 `fail timeout` 却真的换了页）；
        穿插跑一轮 `--only=14`（同样落报告页）绿，之后 15 连绿两次各 72 条。
        runner 的会话恢复只兜 `ctx.open` 发的跳转，**业务侧导航没有兜底也没有降级记录**，
        所以这类红会以「前端回归」的标签出现 —— 判读口径已写进 `../weapp/doc/test-cases.md` §4 场景 15 的 ⑨。
      - 自动化验证（已做的部分）：`pnpm e2e -- --only=14,15,16,18,19` 5/5 通过（207 条），
        场景 15 的落点断言由"停在练习页逐题回顾"改成"**进本次报告**"——旧断言等于把这条缺陷写成了期望；
        单测 `tests/utils/modulePractice.test.ts` 29 条（新增该判定 5 条），`pnpm test` 526 条全绿。
      - 页面回归：模拟器（开发者工具）已过；**真机 2026-09-28 16:24 已过 ⇒ 本条关闭**。
        触发方式换了：不再是飞行模式，而是**重启后端**（旧进程日志停在 16:24:37、新进程 Undertow 16:24:48.602 起，
        用户当场授权我重启），设备约 10 秒内弹出那一句断流提示。用户回报三项：提示只弹一句、
        已加载题面保留、「答完题后直接出的报告」。逐条对上本条预期：① 一句文案 ✓；② 题面保留 ✓；
        ③ 按钮文案「查看报告」**没有逐字确认**，按 ④ 的落点间接成立（点下去落在报告页，就不是「继续」那条分支）；
        ④ 直接进本次报告 ✓。细节与反面信号写在 `真机回归清单.md` RV-11。
        **为什么换触发方式仍然算本条的验收**：BF-030 的判据是 `streamEndReason === 'network'` 之后组末怎么收场，
        而 `'network'` 是由 `onError` 落进来的 —— 飞行模式和后端重启都只是**让 onError 早点发生**，
        落点路径同一条。飞行模式当时"等不到 onError"是另一件事，归 BF-036；那条修好之后无 RST 也走同一个
        `onError`，所以 RV-15 复测飞行模式时顺带能复核本条在无 RST 下的收场。
      - 全量复跑（2026-09-27 晚，Phase 1–5 之后首个单轮）：19 场景 **17 通过 / 1 失败 / 1 数据不足、501 条**，
        模块十个场景（03/08/10/11/12/14/15/16/18/19）与 17 全绿 ⇒ 断流文案与组末收场的改动没打破状态机；
        唯一红的 05 是 BF-009 那族的环境红（`--only=05` 单跑 13 条全绿），不改判成前端回归。
        07 仍 DATA（三档无数据）。日志 `/tmp/e2e-full-20260927.log`，逐场景计数写进 `../weapp/doc/test-cases.md` §0 轮次记录。

    - [x] BF-036 [回归通过（2026-09-28 19:44 RV-15 静默半开复测，看门狗真机实证）] weapp / 课程详情·模块练习：真断网后客户端可能长时间毫无反应（原始现象为用户一次观测，2026-09-28 傍晚同动作已不能复现）
      - **编号说明（2026-09-28 更正）**：本条最初登记为 BF-035，与 13:46 提交 `54e967f` 里 study 侧那条 BF-035（按知识 id 查询 NPE）**撞号** —— 那条在先，按"让号不让内容"把**我这条**改成 BF-036，三处交叉引用（BF-028/BF-029/BF-030）与真机清单 RV-15、`weapp` 侧注释与测试标题、`mutation-evidence/FIX-BF036-IDLE-WATCHDOG/` 一并不动内容只改号。
      - 环境：2026-09-28 真机（预览码；`weapp/dist/` 为 14:51:42 构建）；后端 dev profile、端口 2097；那台进程 13:34:27–16:24:37
      - 测试数据：账号别名（手机号只从 `STUDENT_MOBILE` 传）；数学第 1 章模块练习首组
      - 前置条件：已进入模块练习并拿到 `one_group`，页面停在组末题（BF-030 的那一格现场）
      - 操作步骤：1. 在组末题把手机切飞行模式；2. 什么都不做，只等；3. 看是否出现断流提示、组末按钮是否变「查看报告」
      - 预期结果：链路真的死了应在**几十秒**内有反馈（提示 + 组末可交卷），不该静默到请求超时才动
      - 实际结果：等近三分钟页面**毫无反应**（用户 2026-09-28 原话「开飞行模式后, 等了快三分钟一直没有断流提示」）
        —— 无 toast、按钮文案不变、题面停在原处
      - 证据（服务端侧 / 客户端侧各一条，分开读）：
        ① 服务端**下一次心跳就写不出去**：`/tmp/study-dev-restart.log` 16:02:56.142
        `[e-sse-heartbeat] c.z.s.b.s.q.s.ModuleQuestionServiceImpl : 模块题推送失败，客户端可能已断开（学员 33）：
        AsyncRequestNotUsableException: ServletOutputStream failed to flush: Broken pipe`（同形态另一条 13:38:18.454，学员 37）。
        紧随其后的 `UT005023: Exception handling request to /module_question/1/study_grass` **不是**死亡判据 ——
        它的 `Caused by` 是 `AccessDeniedException: Access Denied` + "response is already committed"，属链路已死之后的
        下游症状；本条初稿曾把它写成死亡证据，已更正。与飞行模式的对应关系按**时间窗**认定，不是学员 id 比对。
        ② 客户端没有任何判活手段：这条流的 `timeout` 是 BF-028 定的 `101 * 60_000`（`../weapp/src/services/learn.ts:749`），
        而真断网没人回 RST、`fail` 不会来回 ⇒ 一个多小时都不会有 `onError`，页面自然毫无反应
      - 定位与影响：weapp 前端（缺客户端判活），**P1**。断网是移动端的常态分支，用户只能靠"转圈不停"猜；
        它还挡住了 BF-030 在无 RST 分支下的收场 —— 组末逻辑本身是对的，只是进不去那一步
      - 修复记录（2026-09-28，weapp `85078b1`）：`connectModuleQuestionStream` 内加**空闲看门狗** ——
        `armIdleWatch()` 在发起请求后与每次 `onChunkReceived` 重新计时（`:776`、`:793`），连续
        `MODULE_STREAM_IDLE_TIMEOUT_MS = 60_000`（`:674`）无字节即判链路已死：置 `closed` → `task.abort()`（`:715`）
        → 报一次 `onError({errMsg:'request:fail idle timeout'})`，落点与既有断流路径同一条；
        `success` / `fail` / 页面 `disconnect()` 都清计时器，`closed` 挡住重复上报。
        判据用**心跳字节**而不是用户行为，所以与"在一道题上想久了"无关（BF-028 的教训）。
        阈值区间 `(2×心跳, 60 秒]` 与后端 `ModuleQuestionServiceImpl.HEARTBEAT_INTERVAL_SECONDS = 20` 耦合，
        规则写进 `../weapp/AGENTS.md`「工程化约定」
      - 自动化验证：`tests/services/learn.test.ts` 新增 6 条 fake-timer 用例（29 → 35，含"阈值区间""60 秒静默判死并 abort"
        "15 帧心跳跑满 5 分钟不误判""complete 后静默不补报""`end` 已到但未 complete 时不补报""主动断开不补报"）；
        全量 `pnpm test` **552 条 / 38 文件**、`pnpm lint`、`pnpm typecheck` 全绿；
        四条反向对照**全部被杀**（收到字节不续期 1 红 / 忽略 `closed` 1 红 / 阈值改 15 秒 2 红 / 判死不 abort 1 红），
        归档 `mutation-evidence/FIX-BF036-IDLE-WATCHDOG/`；其中「忽略 `closed`」**第一次施加存活**，
        原因是当时没有"end 事件已到、连接未 complete"这条用例 —— 补完后同一条变异才红
      - 页面回归：**未做，本条只有真机能算**。E2E 侧不可达（看门狗用运行时真实计时器，automator 快进不了），
        已登记 `../weapp/doc/test-cases.md` §4；复测卡片 = `真机回归清单.md` **RV-15**，预期是提示在**冻结后 40–60 秒**
        （`60 − 心跳相位`，冻结距上一帧心跳最多已过去 20 秒；2026-09-28 19:44 实测约 40 秒）出现而不是 10 秒
        —— 10 秒那类是运行时收到 RST 后自己回 `fail`，2026-09-28 16:24 的后端重启那一格验的是它，不是本条。
        **包已备好待扫**：17:17:22 的 `pnpm build:weapp:device` 产物按字面量核对过（`request:fail idle timeout` 在
        `dist/**/*.js` 里命中、`timeout` 仍是 `606e4`）。顺带抓到一条构建侧的坑：**17:13 那次增量构建 `BUILD_EXIT=0`、
        `dist/` 时间戳也是新的，内容却仍是 14:51 那份**（复用 prod 缓存桶导致的"静默陈旧"，不报运行期错误、只看时间戳必被骗），
        处置是**只删自己那个 prod 桶**再重打（不动另一会话的 dev 桶），规则已写进 `../weapp/AGENTS.md`。
        ⇒ 由此确认：16:24 那轮 RV-11/RV-13 用的是 14:51 包，里面**没有**本条的看门狗，也**没有** 15:4x 那个兜底告警 ——
        但 BF-029/BF-030 的代码早于 14:51，所以那两格的结论不受影响
      - **真机读数（2026-09-28 17:2x–17:5x，新包 + 真机调试）与前提更正**：用户按 RV-15 跑了三轮飞行模式，
        **每一次都是"断网瞬间立刻弹一句"**，console 拿到的是
        `模块题取题流异常 {"errMsg": "request:fail net::ERR_CONNECTION_ABORTED", "errno": 600001}`
        ⇒ **弹提示的是微信运行时自己回的 `fail`，不是看门狗**（看门狗的 errMsg 是 `request:fail idle timeout`，
        阈值 60 秒，秒级出现不可能是它）。而且 `fail` 分支第一句就是 `clearIdleWatch()`（`learn.ts:768`），
        计时器当场被清 —— 所以**"后面没有第二句"是结构必然，不能当成对 `closed` 去重的实证**
        （我 17:3x 那一版判读里就是这么写的，那句作废；`closed` 去重仍只有变异 2 那条单测在钉）。
        服务端侧对得上这几轮：`[e-sse-heartbeat] … 客户端可能已断开（学员 33）… Broken pipe`
        17:26:48.633、17:31:24.490、17:40:41.122；其中 17:39:21 还看得到这轮新建的 `GET /module_question/1/study_grass`。
      - **由此对本条前提做的两处降级**（照实写，不改结论方向）：
        ① 「飞行模式没有 RST、只能靠看门狗」**在这台设备上被反证** —— iOS/Android 关无线电时本地协议栈会
        主动把连接判 aborted，运行时立刻就回 `fail`。看门狗真正覆盖的是**静默半开**那一类（中间链路把下行
        字节丢掉但不发 RST：NAT/路由器超时、蜂窝切换、代理静默丢弃、进程被 kill -9 而未拆连接），
        这类在本机现有条件下要靠**冻结后端进程**来造（`sudo kill -STOP <PID>` → 内核继续 ACK、应用层不再发
        字节、不发 RST，90 秒后 `kill -CONT`），操作卡见 `真机-静默半开造法.md`（含对照组、判读表、影响面；
        主法是 SIGSTOP，`pfctl` 只作附录备选 —— `ipfw` 本机已不存在，`dnctl` 没有 ipfw 分类就挂不上 pipe）。
        **未做**，因为冻结会影响并行会话的 E2E，需要用户与对方点头。
        ② 本条最初的唯一现象依据（16:02「开飞行模式后等近三分钟没有任何提示」）**同动作已不能复现**
        ⇒ 状态从「已复现 + 已修」改成**「修复已落地，现象待复现」**。17:40 那一轮确实出现过一次
        "什么都不弹、console 也空"，但服务端看得见那条连接在 17:40:41 断，所以最可能的解释是
        **中途离开过页面**：`exercise/index.tsx:95` 的 `useDidHide → disconnect()` 会置 `closed`、清计时器、
        abort，之后一切错误都被静默咽掉（这是设计，不是缺陷）。要坐实"客户端长时间无感知"，只能靠①那种静默半开。
      - 本条**不关闭**，也不改回代码：看门狗仍是 BF-028 把 `timeout` 抬到 101 分钟之后唯一能界定"链路静默死"的手段
        （没有它，一条半开连接可以一直挂着到 101 分钟），只是它在真机上目前**无法被定向触发**，所以
        RV-15 的判据要从"飞行模式 + 掐秒"改成上面①的造法。**（2026-09-28 19:45 更新：①的造法已执行并通过，本条关闭，见下）**
      - 回归结果（2026-09-28 19:44–19:45，RV-15 静默半开，操作卡 `真机-静默半开造法.md`）：对照组（不冻结、静置 90 秒）
        无任何提示、console 无 `模块题取题流异常`，判据成立；随后 `kill -STOP 1721`（19:44:12，STAT→T）冻结后端 90 秒、
        `kill -CONT`（19:45:42，STAT→R，`/v3/api-docs` 回 200）。手机（真机调试，包 `weapp/dist` 17:17:22，
        构建前已按字面量核对）在**冻结后约 40 秒**弹出**恰好一句**断流提示，errMsg 原话 **`request:fail idle timeout`**
        —— 全仓只有看门狗会造这句，运行时弹的是 `net::ERR_CONNECTION_ABORTED`，证据链闭合。
        "40 秒"而非卡上预期的"60–70 秒"是**心跳相位**：计时器由每帧心跳续期，冻结时刻距上一帧最多已过去 20 秒，
        触发窗口实为冻结后 **40–60 秒**，40 秒即最早触发点，行为精确符合设计（卡与 RV-15 的预期行已同步修正）。
        只弹一句 ⇒ `closed` 去重在真机成立；随后答完组末最后一题点底部按钮**直接落本次报告页**，
        BF-030 在纯看门狗分支（无 RST）下的组末收场同步复核通过。冻结窗口 90 秒，窗口内未作答，无落库污染
      - 关联：BF-028（那条管请求寿命 101 分钟，本条补链路活性，两者不能互相当解药）、BF-030（同一个 `onError` 落点，
        RV-15 顺带复核无 RST 下的组末收场）、BF-029（文案不改，看门狗复用同一句）

  - study
    - [ ] BF-003 [待回归] weapp / study: 课程详情(数学)/模块练习，第一组全对跳过第二组后，下一组部分作答时没有继续下发后续组
      - 环境：后端 dev profile、端口 2097；Milvus `question.question_info`；微信开发者工具页面待用同一数据回归
      - 测试数据：当前 dev 题库数学第 1 章对应知识点 53～63；已有测试记录显示学员 33（知识水平 `study_center`）在 2026-09-02 14:47:03 出现“两组共 10 题、第一组 1 错、第二组 4 错”的复现轨迹；本次在“算术/整数”（知识点 53、54）补充 20 道已发布模块联调题；不记录账号手机号、token
      - 前置条件：模块练习首组正常加载；第一组 5 题全部答对，跳过紧邻的第二组后进入下一组；下一组完成部分正确、部分错误
      - 操作步骤：1. 进入数学课程详情的模块练习；2. 第一组 5 题全部答对；3. 在跳过一组后显示的下一组中作答为部分正确；4. 点击组末“继续”并观察 SSE 事件和页面题目数
      - 预期结果：状态机继续尝试下发实际第 4 组；题库足量时页面追加第 3 个显示分组并进入首题；题库不足时提示提前结束，最后一题下方显示“查看报告”
      - 实际结果：旧版本在 `currentGroupIndex=2` 时因叠加 `skipGroupCount` 误判无后续组，直接结束；修复组状态后曾因题库策略库存不足收到 `no_find_question`，不会追加题目；补充题目后，按 `study_center` 的“第一组全对、跳过第二组、第三组部分作答”路径可连续取满第 3 个显示分组，并继续尝试第 4 组。题量不足分支仍保留，用于验证提示和报告入口
      - 证据（注意证据与前提的匹配）：后端历史记录 14:47:03 为 10 条模块题记录，结果序列为第一组 1 错、第二组 4 错 —— 这条**不满足本条"第一组全对才会跳组"的前提**，只能算相邻现象（题库不足分支），不作为本条的复现证据；真正对上前提的是下面"补题后按 `study_center` 的第一组全对、跳过第二组、第三组部分作答可连续取满 3 组"那条；补题前 Milvus 第 1 章匹配题按难度 L4/L5/L6/L7/L8 为 4/4/3/3/3，补题后（知识点 53、54）为 L4/L5/L6/L7/L8/L9 = 8/9/8/6/5/1；策略模拟显示 `study_center` 首组、跳组后的下一组及部分作答后的后续组均为 5 题；代码链路为 `DoModelQuestionDto.hasMoreGroups()` → `ModuleQuestionServiceImpl.sendOneGroup()` → 不足 5 题发送 `no_find_question` → weapp `ExercisePage` 按正常结束处理
      - 定位与影响：后端组状态机原 bug已修复；当前页面未追加是题库数据不足（同时属于题库发布数据问题），不是 SSE 拼接或前端追加问题；P1
      - 修复记录：2026-09-02，`DoModelQuestionDto` 以 `currentGroupIndex` 作为唯一组位置，移除 `skipGroupCount` 的重复计算（study commit `f5d4301`）；weapp 在收到 `no_find_question` 时新增“当前题目不足，练习提前结束”提示，并将正常结束时最后一题下方按钮改为“查看报告”，未保存完成时仍先保存结果。查看报告保存后未跳转的问题另记 BF-004。已有 `shouldKeepFourthGroupAfterSkippingSecondGroup` 单测。无接口契约变化，back 不涉及；补题前快照见 `sql-backup/20260902-192438/`
      - 自动化验证：`mvn -pl study-biz -am -Dtest=DoModelQuestionDtoTest -Dsurefire.failIfNoSpecifiedTests=false test` 通过；后端 `/v3/api-docs` 返回 200；Milvus 补题后策略库存校验通过；weapp `pnpm test`（149 项）、`pnpm lint`、`pnpm typecheck` 通过；页面回归待执行
      - 回归结果：代码与题库数据校验通过；补题后的微信开发者工具完整回归待执行
    - [x] BF-008 [回归通过] study / 课程详情(数学)/模块练习 SSE：客户端断开后的写入把断流冒成业务接口异常
      - 环境：2026-09-22 macOS，dev profile、端口 2097（Undertow + Spring MVC `SseEmitter`）；触发端为微信开发者工具 `2.01.2510290` + 基础库 `3.17.3`，由 weapp E2E（`../weapp/scripts/e2e/`）驱动 `weapp-dist` dev 产物
      - 测试数据：数学课程（`courseCode=math`）模块章节；测试账号别名，不记录手机号、token
      - 前置条件：已登录并进入模块练习，`GET /module_question/{chapterId}/{level}` SSE 建流成功
      - 操作步骤：1. 进入模块练习；2. 逐题作答，由 `POST /module_question` 触发后端推下一组；3. 在流仍开着的时候离开练习页（进报告页、或 E2E 场景直接结束导致页面销毁），小程序侧 `task.abort()` 主动断流；4. 观察后端控制台与后续接口
      - 预期结果：客户端已断开时后端只记一条可识别的调试日志并清掉该学员的会话状态，不影响业务接口的返回码
      - 实际结果：`sendOneGroup` 标注 `@SneakyThrows(Exception.class)` 且两处 `emitter.send(...)` 无异常处理，断流产生的 IOException 会冒到调用方 `saveDoQuestionRecord`（即 `POST /module_question`），并把该学员的会话 map 留在原地；后端控制台同时打印容器级 `java.io.IOException: Broken pipe`
      - 证据：2026-09-22 后端控制台完整栈（`ServletInitialHandler.handleFirstRequest → responseDone → closeStreamAndWriter → ServletOutputStreamImpl.close → …ChunkedStreamSinkConduit.flush → SocketChannelImpl.write`）；修复前源码 `study/study-biz/src/main/java/com/zongdiao/study/biz/study/question/service/ModuleQuestionServiceImpl.java:200-241`；断流方为 `../weapp/src/services/learn.ts:744` 的 `task.abort()`（由 `subpackages/learn/pages/exercise/index.tsx:87,235` 在卸载/隐藏时调用）；触发场景为 E2E `03-module-practice`、`08-module-unanswered` 收尾
      - 待确认（2026-09-22 已实测关闭）：那条容器栈发生在异步交换收尾阶段，属连接已断后的最后 chunk 写入失败，本身不代表业务写失败；「断流会让 `POST /module_question` 按异常收场」原先只是代码路径推断，本次回归用 weapp 侧新增的 `expectModuleSubmissionsOk` 直接回查状态码，实测 25 次提交全部 HTTP 200，未出现非 2xx 或非 0 code 收场
      - 定位与影响：后端 `study-biz`，模块练习推题分支；把「客户端走了」和「接口失败」混在一起，异常路径不可观测且日志噪音大，P2（主流程可继续，可绕过）
      - 修复记录：2026-09-22 新增包内可见的 `sendEventQuietly(studentId, emitter, event)`：catch `IOException | IllegalStateException` → `log.debug` + `clearSessionInfoIfCurrent(studentId, emitter)`，返回是否写成功；`sendOneGroup` 去掉 `@SneakyThrows`，跳组提示写失败时提前返回、不再继续改组状态。同源的第二处 `VideoInfoServiceImpl.sendEvent`（后台视频上传进度推送）一并按同一方式收口：去掉 `@SneakyThrows`，catch `IOException | IllegalStateException` → `log.debug` + `emitterMap.remove(userId, emitter)`（两参删除，只摘这个已断开的连接）。该类另有两处 `@SneakyThrows` 在 `saveVideoInfo`/`updateVideoInfo` 上，与 SSE 无关，本次未动。接口路径/字段/权限无变化，weapp `pnpm gen:api` 与 back 均不涉及（按工作区联动规则在此说明原因）
      - 自动化验证：`mvn -pl study-biz -am -Dtest=ModuleQuestionServiceImplTest -Dsurefire.failIfNoSpecifiedTests=false test` → `Tests run: 3, Failures: 0, Errors: 0`，BUILD SUCCESS。新增 `ModuleQuestionServiceImplTest` 三条：连接正常返回 true、断流不抛异常且清掉本次会话、旧连接写失败不得清掉已被替换的新会话；新增 `VideoInfoServiceImplTest` 两条（连接正常推送成功、断流不抛且摘掉该连接）。合并执行 `mvn -pl study-biz -am -Dtest=ModuleQuestionServiceImplTest,VideoInfoServiceImplTest -Dsurefire.failIfNoSpecifiedTests=false test` → `Tests run: 5, Failures: 0, Errors: 0`，BUILD SUCCESS。模块全量 `mvn -pl study-biz -am test` → `Tests run: 88, Failures: 0, Errors: 0, Skipped: 0`，11 个 Reactor 模块全部 SUCCESS、BUILD SUCCESS，无既有用例被本次改动打红。两处均做过变异验证：删掉 `clearSessionInfoIfCurrent` / `emitterMap.remove(userId, emitter)` 后对应「清会话」「摘连接」用例红（`expected: <null> but was: <Mock for SseEmitter…>`），还原后恢复绿
      - 回归结果：2026-09-22 回归通过（模块练习这一处）。重启 dev 后端（进程 21:49:49 起，晚于两处 class 的 21:42:55，确认跑的是修复后代码）后，用同一测试账号、数学课程同一模块章节实跑：`STUDENT_MOBILE=… pnpm e2e -- --only=03,08` → 两条通过；全量 `pnpm e2e` 第三轮 8/8 通过、0 失败、0 数据不足、153 条断言，SSE 事件序列仍是 `one_group` 正常推组、报告只统计本次快照。为把「断流不得冒成业务接口异常」变成可回归的证据，新增 `../weapp/scripts/e2e/entry.mjs` 的 `expectModuleSubmissionsOk`，在 03/08 收尾回查本轮每一次 `POST /module_question` 的 HTTP 状态：03 实测 20 次全 2xx、08 补报 5 次全 2xx（配套 6 条 harness 单测与 4 个变异验证，见 `../weapp/doc/test-cases.md` 2.2 节）。后端侧再跑 `scripts/api-smoke.sh` → 通过 15、失败 0、跳过 1（SSE 首事件未设 `CHAPTER_ID`）。未覆盖范围：① 视频上传进度那一处（back 管理端链路）只有单测与编译验证，没有后台手工回归，不作为本条关闭依据；② 真机「练习中途退出」仍属人工回归范围；③ Undertow 在异步交换收尾时打印的 `Broken pipe` 无法由业务代码消除（要静音需调 `io.undertow.servlet.spec` 日志级别），不作为本条关闭条件
    - [ ] BF-013 [待处理，属他人 WIP] study / AI 建议接口：dev 后端运行期抛 NoSuchMethodError，整片 AI 建议 500
      - 环境：2026-09-25 本机 dev 后端（在 `study/` 根跑 `mvn spring-boot:run -pl study-biz`，默认 dev profile、端口 2097）；MySQL/Redis/Milvus 为本机 docker 容器
      - 测试数据：错题本与学习报告的 AI 建议接口（`/student/error_book_ai_advice`、`/student/study_report_ai_advice`），走学员登录态（账号用别名，不记手机号与 token）
      - 前置条件：工作树里 `AiGenerationLockService` 已改成调 `RedisService.compareAndDelete(...)`，但 `~/.m2` 里那份 `study-common-core-1.0.0.jar` 还没有这个方法（实测 `unzip -p <jar> .../RedisService.class | strings | grep -c compareAndDelete` = 0）
      - 操作步骤：1. 跑 `mvn -pl study-biz -am test`（只把依赖模块编到各自 `target/classes`，不会 install）；2. 按单模块方式重启 dev 后端；3. 进任意 AI 建议入口
      - 预期结果：AI 建议正常返回，或按既有规则命中指纹缓存复用
      - 实际结果：`Handler dispatch failed: java.lang.NoSuchMethodError: 'boolean com.zongdiao.study.common.core.service.RedisService.compareAndDelete(String, Object)'`，被 `GlobalExceptionHandler` 收成 500；`mvn test` 却全绿
      - 证据：`../study/study-biz/logs/error.log` 按小时统计 —— 06 点 1 次、07 点 5、08 点 24、11 点 3、12 点 13、13 点 9、14 点 4，2026-09-25 16:59 我重启后又 4 次（17 点）；即**在我动手之前它就在发生**，我只是忠实复现
      - 定位与影响：后端本地运行环境问题，不是业务缺陷也不是回归 —— 根因是「`study-biz` 用源码现编的 `target/classes`，跨模块依赖却取 `~/.m2` 旧 jar」。影响面是 dev 环境所有 AI 建议接口 500，前端表现为「AI 建议加载失败」，还会把 `scripts/ai-smoke.sh` 判成接口坏了
      - 修复记录：未修。这属于别人未提交的锁改造，正规修法是改完之后 `mvn install -pl study-common/study-common-core -DskipTests` 再重启，或由该改动作者连源码带 install 一起收尾；把没验证过的 WIP 装进本地仓库不是我能替作者决定的。运维侧的坑已写进 `../study/AGENTS.md`「本地重启 dev 后端：单模块启动会撞『类不匹配』」一节（含「不能加 `-am`，那个 goal 会落到聚合模块上报找不到 main class」）。**该段目前只在工作树里**：那个文件同时有别人未提交的改动，我没有把别人的 WIP 一起提交，等他们那笔落库时一并带走
      - 回归结果：待该改造的作者回归。本次只做了复现与归因，不改判：dev 后端已按原启动方式恢复在线（`/v3/api-docs` 200）
      - 复跑记录（2026-09-26 17:20）：用户指示下重启 dev 后端，且重启前工作树已干净（`fcc62ca`，只剩一个未跟踪的滚动日志），
        新进程 `error.log` 里 `NoSuchMethodError/NoSuchFieldError` **零新增**（总数仍 243）。⇒ 触发条件（源码用了新方法而
        `~/.m2` 里是旧 jar）当前不成立，本条按"未复现"继续挂着等作者判关闭；**上面「该段目前只在工作树里」那句已过时**，
        那段运维说明现在也在仓库里。
    - [x] BF-019 [已修复（两份快照重导到当前 dev 后端，语义一致）] study / 接口快照：后端仓库自带的 `docs/api-docs.json` 落后于小程序在用的那份，缺 `GET /content/wx/subjects`
      - 环境：2026-09-25 macOS 26.7 arm64；只读比对两份快照文件，未启动后端、未改任何仓库文件
      - 测试数据：`../study/docs/api-docs.json`（mtime 9-17 12:12，154 个 path，无 `/content/wx/subjects`）与 `../weapp/api-docs.json`（mtime 9-22 10:29，155 个 path，有该接口）
      - 前置条件：《三端自动化测试实施方案》第一批 C 实跑契约工具时暴露；`study-dev/AGENTS.md:176` 与 `study/docs/项目结构分析.md:81` 都写明"接口变更后需重新导出覆盖 `study/docs/api-docs.json`"
      - 操作步骤：1. `node study-dev/scripts/contract-diff.mjs --base ../study/docs/api-docs.json --head ../weapp/api-docs.json --weapp ../weapp --back ../back`；2. 用 python 分别读两份快照的 `paths` 计数并查 `/content/wx/subjects`
      - 预期结果：两份快照一致，或差异能明确判出"哪份更新"
      - 实际结果：报 `兼容（1）｜operation 新增｜GET /content/wx/subjects`。**方向不能自动判定** —— 工具按 `--base → --head` 出结论，把哪份当 base 是人给的；结合 mtime 与"weapp 生成客户端里已有该函数"看，落后方是 study 仓库那份
      - 定位与影响：文档/流程一致性缺陷，P3，不影响运行。**回退来源要纠正**：`pnpm gen:api` 的前置脚本 `weapp/scripts/gen-api.mjs:16,25-30` 拉不到后端时回退的是 **weapp 自己的 `api-docs.json`**，不会去读 `study/docs/api-docs.json`，所以这份落后不会直接生成错代码。真实影响是：`study/docs/项目结构分析.md:81` 与 `study-dev/AGENTS.md:176` 都写着"接口变更后重新导出覆盖该文件"，而它已经落后一截 —— 拿它当"后端当前契约"来读或比对的排障会被带偏（本次契约工具的第一份 base 就是这么挑的，才暴露出差异）
      - 证据：`mutation-evidence/C/20260925T234514+0800-field-removal-not-breaking/logs/tool-run-real-snapshot.log`（本次实跑报告原文）
      - 修复记录（2026-09-27，口径 = 以 dev 后端实时 `/v3/api-docs` 为准）：两份快照都重导为当前后端的导出
        （study `docs/api-docs.json`；weapp `api-docs.json` 由 `pnpm gen:api` 自己拉取后落盘），
        语义比对确认两份 `paths` 与 `components.schemas` 完全一致（155 条路径）。顺带量出**两边此前都落后**
        的一件事：旧快照每条路径都缺 `400` 响应定义（155 条全部如此），所以差异不是"weapp 更新、study 落后"这么简单。
        weapp 侧生成代码只有 `src/services/gen/types.ts` 新增错误响应类型（纯增，无字段改名），页面代码未动。
      - 自动化验证：`pnpm typecheck` 干净、`pnpm lint` 干净、`pnpm test` 526 条通过；
        两份快照 python 语义比对 `True`。
      - 页面回归：不涉及（文档与生成物，无 UI 变化）。
      - 后续要求：接口变更后除重启后端、重导 `study/docs/api-docs.json` 之外，也要重导 weapp 的快照
        （`pnpm gen:api` 已自动做），别让两份再各自漂移。
      - 修复记录：待拍板。两条路：① 起 dev 后端重新导出覆盖 `study/docs/api-docs.json`（会动 study 仓库文件，需与并行会话协调）；② 在两份快照里指定一份为唯一事实源、另一份由脚本生成，避免靠人记得"重新导出"。本轮只登记，未改任一仓库快照
      - 自动化验证：契约工具跑通两份真实快照（`--base study/docs/api-docs.json --head weapp/api-docs.json`）并列出消费点（`weapp/src/services/content.ts:61,65`、`weapp/src/services/gen/wxContentInfoController.ts:47,53`、`back/src/api/course/content.ts:39`）
      - 回归结果：不涉及页面
    - [x] BF-021 [口径已定＝维持现状（2026-09-27 拍板），代码行为不改] study / 掌握度与知识水平的两个统计窗口（曾被疑为"各少一个过滤条件"）
      - 环境：2026-09-26；独立 `mysql:8` 容器 + 夹具 v2；`study` HEAD `cb620bb`
      - 现象一（掌握度窗口不分 classify）：`DoQuestionResultInfoMapper.xml` 的 `getStudentKnowledgePointRecentResultStats` 只按 `student_id + course_code` 过滤，**不按 `question_classify`** → 模块练习批次与知识点练习批次混在同一个「最近 3 批」窗口里数（夹具实测 KP-A 的三批是 本次(模块·黄)、X1(知识点·红)、H1(模块·绿)）
      - 现象二（级别窗口不分课程）：同文件 `getQuestionResultInfosByLimit` 只按 `student_id + question_classify + compute_flag` 过滤，**不带 `course_code`** → 夹具里另一课程（cn）的绿色模块批次被数进数学的降级/升级判定，实测绿色批次数 = 3（H1、H2、X-COURSE），若本次是绿色就直接达「同色满 3 条」阈值升档
      - 复现方式：`bash study/scripts/test-report-mysql.sh -o`，夹具 v2 的 `expected.knowledgeLevel.moduleBatchesByColor`（green 3 / yellow 1 / red 1）就是按上述真实行为写死的；`knowledgeLevelAndComputeFlagStayUntouched` 逐颜色核对
      - 决策（2026-09-27 拍板，两条都"维持现状"）：现象一 = **掌握度窗口刻意混合练习类型**，按学员对该知识点的整体近期表现判定；现象二 = **知识水平是学员级全局单值**（`student_info.knowledge_level` 无课程维度），窗口跨课程与该字段作用域自洽，且它反倒**是分练习类型的**（`question_classify` 由三类策略各自传入）—— 与现象一正好镜像，先前写成"少一个过滤条件"定性偏重了。
      - 反直觉后果已知晓并接受：学霸学员可能只因为在另一门课刷满 3 批绿/红而升降档；三条策略共享同一个值。要改成按学员×课程需先给知识水平加课程维度（数据模型 + back 学员列表「知识水平」列），不是补一个 `where`。
      - 落地形式：`DoQuestionResultInfoMapper.xml` 三处（本课程窗口 / 跨课程窗口 / 级别窗口）就地加口径注释并指向规则文档；规则写进 `产品业务逻辑与规则.md` 4.1.1。**SQL 行为、IT 断言、夹具都未改** —— 它们钉的就是被确认为正确的现状。
      - 自动化验证：IT 6/6；反向对照 D-2（删掉掌握度课程过滤 → KP-A 总批次数 5 变 6 必红）已证该过滤真的在起作用
      - 回归结果：口径类问题，不涉及页面（数据口径）；本条按"已定口径、维持现状"关闭，不再挂"待核对"
    - [ ] BF-022 [口径已定并实施；IT + 两条变异 + 接口冒烟 + 模拟器页面回归均通过，**待真机**] study / 当天汇总 `study_analysis` 把 classify 硬编成 `knowledge_point`，模块/专项/模拟/真题完全不进当天汇总
      - 环境：同上（夹具 v2 + 独立 MySQL）
      - 现象：`getStudentDoQuestionResultInfos` 与 `getStudentDoQuestionInfos` 两条 SQL 都写死 `question_classify = 'knowledge_point'` → 当天汇总只看得到知识点练习；本次模块练习完全不出现在 批次数 / 学习时长 / 答题率 里
      - 与产品规则的关系：`产品业务逻辑与规则.md` 与 bugfix.md 的 TODO 记录都写明「本次报告按本次快照展示，和当天历史汇总分离」——「分离」满足了，但「模块练习压根不进当天汇总」当时没有文档依据。**判为遗漏的关键证据**是同一天里「今日新增错题数」（`getStudentTodayNewErrorCount`，`DoQuestionInfoMapper.xml`）从来不带 classify 过滤，于是会出现"今天错了 2 题却 0 批次、时长 0"
      - 决策与改动（2026-09-27 拍板口径 B）：两条 SQL 去掉 classify 硬编，当天汇总覆盖该学员该课程当天的**全部**练习类型，与错题数同口径；SQL 内注明规则出处 `产品业务逻辑与规则.md` 4.1.1。「本次报告 vs 当天汇总分离」不变，仍由同一条 IT 的最后一个断言钉
      - 自动化验证：夹具 `expected.dailyAggregate` 从「1 批 / 2 题 / 1 对」重算为「**2 批 / 7 题 / 4 对**」（X1 知识点批次 + 本次模块批次），IT 用例改名 `dailyAggregateCoversAllClassifies` 且失败文案翻向；两条 SQL **各有一条独立的"改窄必红"对照**（`mutation-evidence/FIX-Q3B/` 两份 record：变异一红在批次数 `expected <2> but was: <1>`、变异二红在题数 `expected <7> but was: <2>`，各自不遮蔽对方）—— 补上了旧归档 D-3 只放宽过批次那条、逐题那条从未被测的盲区。`mvn -o -pl study-biz -am test` 140/140、D 项 IT 6/6；weapp `pnpm test` 526（含新的夹具 SHA pin `094094bf…`，两侧字节一致）
      - 接口冒烟：dev 后端已重启并带本次改动（PID 83787，21:49 起），`scripts/api-smoke.sh` 15/16（1 条 SSE 需 `CHAPTER_ID` 才跑）；curl 真实登录取 `study_analysis`，当天（math）返回 11 批 / 76 题 / 答对 31、时长 2 分 19 秒，空日期（2026-09-21）返回全 0 ⇒ 结构与日期过滤都正常、当天窗口确已包含模块类批次（**这条只证明 widened 后不报错且计入非零，不逐条对账**）
      - 回归结果：**页面回归通过（2026-09-28 上午，微信开发者工具，人眼对齐 curl 数字）**。判别用例是"当天只有模块练习、没有任何知识点练习"：跑 `--only=03`（真后端、写 20 题 + 1 批次）后，页面显示 正确率 **45%**、答题概况 **20/20 题已作答、对 9、错 11、未答 0、用时 40 秒**、「知识点掌握情况 / 当天课程累计」卡**出现**且为 **掌握 0 / 一般 0 / 薄弱 1**（色条整条红）—— 与 `study_analysis` 的 curl 返回逐位一致；同一天该号知识点练习记录为 0 条，所以这些数字**只可能来自模块批次**，即口径 B 真的生效。跨页一致性同时成立：错题本页「今日新增错题」= **11** = 报告页「答错 11」，修复前这里是"错 11 题但当天 0 批次 / 0 题 / 用时 0 秒"。
      - 空态与反证也已看过：当天无记录时（09-28 早上跑 03 之前）页面三块全 0、掌握卡不渲染，与后端返回的全 0 一致 ⇒ widened 没有把历史或别的日期算进来，日期过滤正常。
      - 仍待：真机侧未看（数字与卡片在真机上的排版/可读性），继续挂**待真机回归**。契约未变（无新字段），weapp 不需 `gen:api`、back 不消费该接口（`back/src` 搜 `study_analysis`/`do_question_result` 零命中）
      - 这条为什么只能人看（2026-09-27 核实、09-28 由人眼完成）：报告页确实请求了 `study_analysis`（`report/index.tsx:143`），但三块数字是**纯文本数值**，本项目按准则不用文案断言（开发者工具的 `fields` 拿不到 `text`），所以常规场景断不了具体数字。可自动化的替代是断**「当天课程累计」卡是否出现**（`.learn-report__mastery-card`，渲染条件 `masteryTotal > 0` 就是批次数）—— 把 SQL 改窄回去、在「当天只有模块练习」的课上这张卡会消失，可以红。**2026-09-28 已做成探针**：`../weapp/scripts/e2e/probes/bf022-daily-mastery-card.mjs`，
        `STUDENT_MOBILE=… pnpm e2e -- --only=03 --probe=probes/bf022-daily-mastery-card.mjs` → 通过（4 条、19.0s），
        判定行 `真实 count=2（卡片 1 个）｜mock 0→卡片 0｜mock 3→卡片 1`。三段里 ① 才是 BF-022 的页面级证据
        （载体 03 刚提交过**模块**批次，SQL 改窄回去 → count 归 0 → 卡片不渲染 → 必红，不必真去动后端）；
        ②③ 是 mock 驱动的双向对照，分别堵"卡片恒渲染"与"卡片恒不渲染"两种假绿。
        **仍未自动化的仍是那三个数字本身**（45% / 20 题 / 对 9 / 错 11），文本读取的限制没变，继续靠人眼与 curl 对齐。
      - 顺带一个入口事实：全仓跳报告页只有一处且带 `scope=attempt`（`ExerciseContainer/index.tsx:609`），而这张卡要求 `!isCurrentAttempt` —— **正常点击路径看不到它**，本次是用开发者工具的自定义编译模式（启动页面 `subpackages/learn/pages/report/index` + 启动参数 `courseCode=math`）打开的。「当天累计视图没有 UI 入口」另列为待确认项，不在本条修。
      - 遗留（**2026-09-28 已收口，weapp `238d8fe`**）：`weapp/src/services/learn.ts` 在题目 VO 缺 `questionClassify` 时兜底成 `'knowledge_point'`。**先说清当天实测**：这个"缺"在现有链路上不成立 —— `GET /question/list` 返回里带 `questionClassify: "module"`、错题本 VO 17 条是 `module×16 / special×1`、Milvus 275 题里空 classify 为 **0 条**，所以当初那句"重做的模块题会被标成知识点"是**从默认值推出来的后果，不是量到的现象**。但旧写法有一个真缺口：`??` 只挡 `null/undefined`，**空串会原样提交**，而后端 `do_question_result.classify` 是必填 （E 切片里就断过 400「题目分类不能为空」），于是一次缺失变成整次练习汇总保存失败。改法：新增纯函数 `src/utils/questionClassify.ts`（trim 后为空 → 兜底 + 打一条带题目 id 的 `console.warn`），映射层与 `ExerciseContainer` 的汇总提交、报告快照三处统一走它，去掉两个各自为政的默认值（`'knowledge_point'` 与 `''`）。三条变异均被杀（`mutation-evidence/FIX-BF021-CLASSIFY-FALLBACK/`）：去掉 trim → 红 2 条；删掉 warn → 红 4 条（"返回什么"照过、"可不可见"全红，两件事被分开钉住）；**把映射层改回旧写法 → 只红 1 条**，读数 `expected [ 'module', 'knowledge_point', '' ]` —— 第三个空串就是被放行的那道题，这条最值钱，因为纯函数自己绿不等于页面真的在用它。单测 523 → 546（本批 +6）。**未跑 E2E**：真实数据零行为差异，且当时另一会话的 `pnpm dev:weapp` 正持有 `../weapp-dist`（见 weapp AGENTS.md 新增的单点资源规矩）。
    - [x] BF-023 [已修复（自动化 + 接口冒烟 + 开发者工具页面回归 + 真机 RV-3/RV-9 均通过）] study / 伪造签名 token 的 401 被写两段 JSON，且把 JWT 库异常原文当 `msg` 回给客户端
      - 环境：2026-09-26 macOS 26.7 arm64；`study` HEAD `cb620bb` + 未提交的 IT 改动；独立 `redis:7` 容器 + `@WebMvcTest` 真实过滤链
      - 前置条件：token 结构合法、claims 与真实学员完全一致（同手机号、同 `token_type`），只是用另一个密钥签名；Redis 里该学员的会话**确实存在**（先由真 token 写入），所以挡下它的只可能是签名校验
      - 操作步骤：1. `GET /student/current_info` 带该伪造 token；2. 看状态码与响应体
      - 预期结果：401，响应体是一个完整 JSON（统一结构体，客户端可直接解析）
      - 实际结果：状态码 401 正确，但响应体是两段拼接的 JSON：
        `{"code":1,"data":null,"msg":"解析用户token异常'：JWT signature does not match locally computed signature. …"}`
        `{"code":1,"data":null,"msg":"权限不足"}`
        —— `TokenService.getUserInfo` 的 catch 先 `ResponseUtil.renderString` 写一段，过滤器继续走链，认证入口
        `AuthenticationEntryPointEventHandler.commence` 又写一段；两处都只 `getWriter().print()`、不 flush 也不判 `isCommitted()`
      - 定位与影响：`study-common-security/.../service/TokenService.java`（catch 分支）+ `.../handle/AuthenticationEntryPointEventHandler.java`。
        两个问题：① 401 的 body 不是合法 JSON（weapp `src/services/request.ts:57` 只看 `statusCode === 401`、不解析 body，所以小程序侧目前没被打断；
        后台 `back` 与任何按统一结构体判 `code` 的客户端都可能在解析上出问题）；② JWT 库的实现级异常原文外泄给客户端，与"权限不足"这条统一话术不一致
      - 修复记录（2026-09-26，本轮动了生产代码）：按"单一写者"收口，而不是在写之前判 `isCommitted()`（MockMvc 与容器缓冲都不可靠）。
        ① `TokenService.getUserInfo` 的 catch 不再写响应，只 `log.error`，并把 `response` 参数整个去掉（该方法只被过滤器与退出处理器调用）；
        ② `TokenAuthenticationFilter` 调用点同步；③ `LogoutSuccessEventHandler` 原来靠 `TokenService` 顺手写出 401，现改为自己回 `401 + 登录态已失效`，
        否则退出接口对坏 token 会回一个空 body 的 200 —— **这条新分支目前没有测试覆盖**（见下方缺口）。
      - 自动化验证：`bash study/scripts/test-security-redis.sh -o` 7/7；用例 `forgedSignatureWritesResponseTwice`（断 2 段）改名并翻成
        `forgedSignatureWritesSingleJsonBody`（断 1 段 + msg=`权限不足` + body 不含 `JWT`）。反向对照：在过滤器里重新制造"两处写"，
        该条立刻红在 `expected: <1> but was: <2>`（`mutation-evidence/FIX-BF023-024/20260926T120255+0800-double-write-401-in-filter/`）。
      - 回归结果（2026-09-26 12:16 重启 dev 后端后补实跑）：
        ① 自动化：切片 16/16、默认全套 136/136、Redis IT 7/7、MySQL IT 6/6；
        ② 接口冒烟 `STUDENT_MOBILE=… bash scripts/api-smoke.sh` **16/16**（含 SSE 首事件），其中 `AUTH_NO_TOKEN`/`AUTH_BAD_TOKEN` 仍是 401 + `code=1`，未因本修复回退；
        ③ 真实容器定向对照（curl，重启前先 `mvn -o install -DskipTests` 刷新 `~/.m2` 的 `study-common-*` jar，否则 `spring-boot:run -pl study-biz` 加载的还是旧 jar）：
           伪造签名 token 打 `GET /student/current_info` → **401 + `{"code":1,"data":null,"msg":"权限不足"}`，响应体里 JSON 段数 = 1、客户端可整体解析**，不再含 JWT 原文；
           `POST /logout` 带伪造 token → **401「登录态已失效」**（`LogoutSuccessEventHandler` 新分支在真实服务下确实生效），带真 token → 200 + `code=0`；
           重启后 `study-biz/logs/error.log` 零新增、无 `NoSuchMethodError`。
        ④ ~~仍未闭环：**待页面回归**~~ **已于 2026-09-26 补上页面侧那一半**（微信开发者工具模拟环境，非真机）：
           新增一次性探针 `../weapp/scripts/e2e/probes/bf023-bf024-page-endgame.mjs`，
           `STUDENT_MOBILE=… pnpm e2e -- --only=17 --probe=probes/bf023-bf024-page-endgame.mjs` →
           **通过（15 条断言、19.2s、0 降级）**。它把带 token 时的 401 收场钉成实测：
           收藏页取数被注入成 `401 + {"code":1,"data":null,"msg":"权限不足"}`（照抄上面 curl 实测的真实形状）后，
           页面 `request.ts` 走的是 hadToken 分支 —— 弹「登录已失效，请重新登录」、zustand 与 storage 的
           `user_session` 都清干净、落到登录页（栈 `favorite > login`）、且该轮 `ctx.errors()` 为零。
           「无未捕获异常」就是"401 的响应体形状不会打断小程序"的页面级证据：客户端只看 `statusCode`、不解析 body，
           所以修复前那两段拼接 JSON 在小程序侧原本也只是"难看"，不是"打断"。
           退出登录的提示不在本探针范围内（探针把会话清成未登录，走的是 401 分支而不是「设置 → 退出登录」），
           且 `showModal` 在自动化里不真弹 —— 该文案仍属人工/真机（并入 RV-3）。
           另需更正一处说法：dev/prod 都**不是 Tomcat** —— `study-common-core` 排掉了 `spring-boot-starter-tomcat`、
           改用 `spring-boot-starter-undertow`（日志线程名 `XNIO-1 task-*` 可证），上面这轮对照是在 Undertow 下做的。
           "修复前在 Undertow 下是否同样发出两段"**没有回退验证** —— 那需要重编译旧版本再重启一次，本轮只证明修复后是单段可解析。
      - 剩余缺口：① `LogoutSuccessEventHandler` 的 401 分支无用例（`@WebMvcTest` 切片不含 logout 过滤器链，B 项 IT 也没打 `/logout`）；
        ② 过期 token（`ExpiredJwtException`）与伪造签名共用同一 catch，行为随本修复一起改变，但仍未单独立用例
    - [ ] BF-024 [修复中（四类分支已加 + 第 ① 项已改口中文（2026-09-28）；自动化 + curl + 开发者工具页面回归 + 真机 RV-9 均通过；第 ③ 项已实现）] study / 全局异常处理漏了 Spring MVC 自身的四类失败：全被判 500，还把内部原文回给客户端
      - 环境：2026-09-26 macOS 26.7 arm64；`study` 切片本体落在 `e7eaf19`；`study-biz` 的 `web/WebParamAndEnvelopeTest`（`@WebMvcTest` 切片，无容器，默认 `mvn test` 即执行）
      - 前置条件：`GlobalExceptionHandler` 只有 6 个分支（`Exception`/`ApiException`/`BindException`/`MethodArgumentNotValid`/`IllegalArgumentException`/`AccessDeniedException`）；Spring MVC 自己抛的那批没人接，统一掉进 `handleGlobalException(Exception)`，而它 `return R.failed(e.getLocalizedMessage())`
      - 操作步骤与实测（四条都来自同一次切片运行，响应体逐字节照抄）：
        1. `GET /student/error_book?courseCode=math&startDate=2026-13-45` → **400**，`msg` 是英文原文
           `Failed to convert property value of type 'java.lang.String' to required type 'java.time.LocalDate' for property 'startDate'; …`
           —— 同为 400，却拿不到"课程编码不能为空"那种中文提示，前端没法按 msg 做本地化；
        2. `POST /do_question_result` 带半截 JSON → **500** `{"code":1,"msg":"JSON parse error: Unexpected end-of-input within/between Object entries"}`；
        3. `POST /do_question_result` 完全不带体 → **500**，`msg` 开头是 `Required request body is missing: public com.zongdiao.study.common.core.util.R<…DoQuestionResultVo> com.zongdiao.study.biz…Controller.saveDoQuestionResultInfo(…Dto)` —— 控制器方法签名、包名、DTO/VO 类名全在外面；
        4. `GET /student/nope`（路径拼错）→ **500** `No static resource student/nope.`；`GET /do_question_result/check?knowledgePointId=abc` → **500** `Failed to convert value of type 'java.lang.String' to required type 'java.lang.Long'; For input string: "abc"`
      - 定位与影响：后端 `study-common-core/.../handle/GlobalExceptionHandler.java`；表现却在三端。小程序侧 `weapp/src/services/request.ts:63` 把 `statusCode` 非 2xx 一律抛 `网络异常（500）`，
        所以"参数拼错/JSON 坏了/路径打错"这三类在页面上都长成**后端挂了**：用户看到网络异常、埋点记成网络故障、排查方向被带偏（P1 的定级理由不是崩溃，而是它系统性地误导定位）。
        第 3 条的签名与类名泄漏属信息安全面（P2），和 BF-023 把 JWT 原文回出去是同一类问题。
        第 4 条真实用户能否触发已于 2026-09-26 核过：weapp 服务层 169 条字面量请求路径逐条对 live `/v3/api-docs`
        （155 个 path）全部存在，所以**当前构建正常点击产不出 404**，能产出的只有生成器漂移或旧版本客户端；
        核对只比到"路径存在"，方法与 query 未纳入。
      - 修复记录（2026-09-26，本轮动了生产代码 `GlobalExceptionHandler`）：新增四个分支，异常原文一律只进 `log.error`
        1. `HttpMessageNotReadableException` → **400** +「请求体格式不正确，无法解析」（覆盖原来的 ②坏 JSON 与 ③缺请求体，签名泄漏随之消失）；
        2. `MethodArgumentTypeMismatchException` → **400** +「参数 {name} 格式不正确」（只带参数名，不再带 Spring 的类型转换原文）；
        3. `NoResourceFoundException` → **404** +「接口不存在」；
        4. `HttpRequestMethodNotSupportedException` → **405** +「请求方法不支持」；
        另补 `MissingServletRequestParameterException` → 400 +「缺少必填参数 {name}」（这批控制器里没有 `required=true` 的裸参数，暂无触发点，未立用例）。
        第 ① 项（查询串日期格式错回英文原文）**已于 2026-09-28 改掉**（`study` 提交 `61dc386`）：
        它走 `BindException` 的字段消息，所以动的是消息组装而不是新加分支 ——
        `GlobalExceptionHandler.spliceBindExceptionInfo` 现在按字段错误调 `describeFieldError`：
        `code` 含 `typeMismatch` 时回 **「参数 {field} 格式不正确」**（与 query/路径变量那条同话术），
        其余校验失败仍原样用 DTO 上声明的中文消息。
        两条变异分别守两个方向的错法：**丢掉这个判据**（回到英文原文，红 1 条）与
        **过度收口**（所有字段错误都改成「参数 X 格式不正确」，把必填/枚举的中文消息吃掉，红 3 条）；
        归档在 `mutation-evidence/FIX-BF024-1-bind-typemismatch/`。
        真实容器复核（12:28 重启后 curl，见该目录 `runtime-curl-check.txt`）：
        `startDate=2026-13-45` → 400「参数 startDate 格式不正确」、缺 `courseCode` → 400「课程编码不能为空」、
        `knowledgePointId=abc` → 400「参数 knowledgePointId 格式不正确」，三条都可整体解析且不含原文/内部类型名。
      - 自动化验证：`mvn -o -pl study-biz -am test` 136/136（2026-09-28 第①项后为 **146/146**，同一天 BF-026 的 6 条也在里面）；`WebParamAndEnvelopeTest` 15→16 条（新增 verb 用错那条；第①项又把这 16 条里的日期那条由断现状翻成断期望，条数不变），
        五条原"按现状钉住"的断言已逐条翻成期望形状（400/404/405 + 固定话术 + 断响应体**不含** `com.zongdiao`/异常原文）。
        反向对照 6 条全部杀住在目标断言（`mutation-evidence/FIX-BF023-024/`）：把兜底改回原文、逐个删掉四个新分支的注解行、以及在过滤器里重造"两处写"
      - 证据局限：切片显式排掉安全链，这些收场是"鉴权通过之后"的形状；真实请求未登录时同类收场是 401（B 项）。
        前端侧还有一层未做：`weapp/src/services/request.ts` 把非 2xx 一律归成「网络异常」，现在后端把参数类错误归到 400/404/405，
        前端要不要按状态码分开提示属产品取舍（登记在本条待办，不在本轮范围）
      - 回归结果（2026-09-26 12:16 重启后补实跑）：`scripts/api-smoke.sh` 16/16（三条参数负面仍 400，未受新增分支影响）；
        真实容器 curl 逐项对照：坏 JSON → 400「请求体格式不正确，无法解析」、缺请求体 → 400 同一话术且响应体不含 `com.zongdiao`、
        未知路径 → 404「接口不存在」、verb 用错 → 405「请求方法不支持」、query 与路径变量类型不匹配 → 400「参数 X 格式不正确」（`knowledgePointId`、`knowledgeId` 各一例），
        响应体全部是单段可解析 JSON。重启后 `error.log` 无新增异常。
      - 回归结果补（2026-09-26 下午，微信开发者工具模拟环境页面侧）：同一探针
        `pnpm e2e -- --only=17 --probe=probes/bf023-bf024-page-endgame.mjs` 把"修好之后用户到底看见什么"钉成实测 ——
        把收藏页取数分别注入成 `400 +「请求体格式不正确，无法解析」`与 `404 +「接口不存在」`（照抄上面 curl 的真实形状），
        页面两次弹的都是 **`网络异常（400）` / `网络异常（404）`**，后端新写的中文话术**一条都没到用户眼前**
        （`../weapp/src/services/request.ts:63` 对非 2xx 一律用状态码覆盖 `msg`）；
        同时确认 400/404 **不清登录态、不把用户踢到登录页**（只有 401 会），即"参数类错误被误导成后端挂了"这一层
        只影响排查方向、不会造成假登出。⇒ 本条的**后端那半可以按回归通过记**，
        而"误导"那半要靠前端分状态码提示才能消 —— 属产品取舍，**用户未拍板、本轮未实现**（见下面剩余项 ③）。
        环境注记（与本轮判读相关）：页面侧同时观测到 `GET /student/study_stage_notice/math`、
        `GET /student/error_book_ai_advice` 回 `200 + code=1`「AI…暂不可用」，后端 `error.log` 根因是
        `NonTransientAiException: HTTP 403 AccountOverdueError`（火山方舟账号欠费）；工作树已在 14:51 由 `fcc62ca`
        把 dev 端点切到 DeepSeek，但**运行中的 dev 后端是 12:16 启的、加载的仍是 09-25 的 `target/classes/application-dev.yml`**
        （`src` 那份 14:45 被改过），所以切换尚未生效。这不是本条引入的回归，也不归本条关闭；
        **2026-09-26 17:20 已按用户指示重启 dev 后端**（原 12:16 的进程由本会话停掉，改从 `study/` 根跑
        `mvn spring-boot:run -pl study-biz`，新 java PID 1631 / 17:20:42 起）。重启前先核过 `study` 工作树只剩一个未跟踪的
        滚动日志，所以新进程编的就是 HEAD `fcc62ca`，没有夹带别人的 WIP；`target/classes/application-dev.yml`
        随之刷到 17:20:41、内容确认是 DeepSeek（方舟块退回注释）。重启后 `api-smoke.sh` **16/16**、
        `error.log` 里 `NoSuchMethodError/NoSuchFieldError` 计数仍为 243（**零新增**，即 BF-013 那种类不匹配没复发），
        新增的 145 行全部是冒烟脚本自己的负面用例（坏 token、验证码错误、三条参数绑定异常）。
        **AI 类接口本轮仍未实跑**（要花额度并写共享库，等用户点头再跑 `ai-smoke.sh`）。
        剩余项：① 日期原文、② `ConstraintViolationException` 未加处理（`study-common-core` 不依赖 validation starter，不为一假设分支引依赖）
      - 上面「证据局限」里那条**前端侧还有一层未做**（4xx 与 5xx 分开提示）已于 2026-09-26 用户点头后做完，
        改的是 weapp、`study` 一行未动：判据抽成纯函数 `describeHttpError`（`../weapp/src/utils/httpError.ts`）——
        4xx 优先透传后端 `msg`，拿不到、或**超过 40 字**时回落「请求失败（状态码）」；5xx 才是
        「服务暂时不可用（状态码）」；401 分支原样不动。40 字上限不是装饰：后端补分支之前，4xx 的 `msg`
        里混过 Spring 类型转换原文（就是本条第 ①/③ 项那种），直接透传会把内部细节印在 toast 上。
        页面实测（微信开发者工具模拟环境）：`--only=17 --probe=probes/bf023-bf024-page-endgame.mjs` → **15 条断言全绿**，
        400 弹「请求体格式不正确，无法解析」、404 弹「接口不存在」、**「网络异常」字样不再出现**，
        4xx 仍不清登录态、不踢回登录页。该探针原先断的是"后端话术到不了用户"的现状，现已整体翻成断期望行为。
        单测：`tests/utils/httpError.test.ts` 11 条（含 40/41 字边界、trim、非字符串 msg、3xx/0 码）+
        `tests/services/request.test.ts` 原「非 2xx 一律网络异常」一条改判为期望行为并补 4 条（4xx 透传、超长不透传、
        body 是字符串/null 不崩、401 仍走清态分支）。**变异 7 个全部被杀**：4xx 不透传 msg、去掉长度上限、
        边界写成 `<`、5xx 也透传、不 trim、`request.ts` 退回固定「网络异常（状态码）」、`pickMsg` 不做类型守卫
    - [ ] BF-025 [已复现（既有日志统计）] study / 模块练习 SSE 客户端提前断开时，error.log 打 ERROR 级 AccessDenied 堆栈
      - 环境：2026-09-26 macOS 26.7 arm64；`study` HEAD `fa9fede`；dev 后端（Undertow）+ 独立容器 mysql/redis/milvus/minio 全部 Up
      - 前置条件：`GET /module_question/{chapterId}/{knowledgeLevel}` 是 SSE 长连接；冒烟脚本 `SSE_FIRST_EVENT` 只读首个事件就退出（等价于用户在题目加载中途关页面）
      - 操作步骤：1. 建立 SSE；2. 收到首个 `one_group` 后立即关闭连接；3. 看 `study-biz/logs/error.log`
      - 预期结果：客户端主动断开不该在服务端产生 ERROR 级堆栈（最多 DEBUG/INFO 记一次"流被取消"）
      - 实际结果：`io.undertow.request : UT005023: Exception handling request to /module_question/1/study_grass` +
        `jakarta.servlet.ServletException: Unable to handle the Spring Security Exception because the response is already committed.`，
        根因行是 `Caused by: AccessDeniedException: Access Denied`（`ExceptionTranslationFilter`）—— 流已提交后再走一次异步派发，安全链想写 403 却写不出去
      - 定位与影响：`study-common-security` 的链 + Spring Security 异步派发；环境噪音类，P3。危害是把 error.log 冲淡：
        实测历史计数 `error.log` 里 `UT005023` 共 **392 条**，分布在 09-02（102）、09-22（46）、09-23（92）等，**全部**落在 `/module_question/*` 上；
        本轮 BF-023/024 修改（12:16 重启）之后只新增 2 条，与"每次 SSE 早断 = 2 条"的历史比率一致，**不是这次改动引入的回归**
      - 待定性：是否与 BF-011（模块练习组中被顶替后 SSE 收场）、断网/切后台的收场同源 —— 需要先按"异步派发未带认证"这条路核，不要顺手放宽安全配置
      - 自动化验证：`STUDENT_MOBILE=… CHAPTER_ID=1 bash scripts/api-smoke.sh` 16/16（SSE 首事件 40），本条目前无自动化断言，只有日志计数
      - 回归结果：未修复，不涉及回归
    - [x] BF-031 [已拍板：**A 维持现状**（2026-09-28 用户选定，代码一行未改）] study / 按题目 id 回显的两条链路不看发布态：已收藏或已练过的题被下架后仍照常回显、还能重做
      - 环境：2026-09-28 macOS 26.7 arm64；`study` HEAD `6c6363f`；dev 后端 2097、Milvus 集合 `question_info`
      - 前置条件：BF-026 已把五个**取题入口**按 `publish_status` 过滤；这两条走的是另一条链路（按 id 直取，不经业务谓词）
      - 实测到的现状（2026-09-28，账号别名，dev 容器，数字带日期因为它是数据态而不是代码态）：
        ① 错题本 `GET /student/error_book?courseCode=math` 回显 16 道题，其中 **4 道是 `not_publish`**
        （正是 BF-026 当初那四道模块题：`00a35065…`、`1fad4bed…`、`34bf0212…`、`5f1a684f…`）；
        ② `GET /question/list?questionIds=` 对这 4 道**整份返回题面、选项、正确答案与解析**（请求 4 → 返回 4），
        也就是"错题本重做"确实还能拿到未发布题；
        ③ 该测试账号的收藏页当前 0 道，所以**收藏那一半没有 live 样本**，只有构造性推断。
      - 决策（2026-09-28，用户在 A/B/C 三选一里选 **A**）：**保持现状，不改代码**。
        按 id 回显的两条链路继续不看发布态，即已收藏/已练过的题下架后仍可回看、仍可重做并继续产生做题记录。
        被明确接受的风险：撤下的题若本身有错（答案或题干），经重做仍会继续写 `do_question_info`、
        进错题本、参与掌握度与知识水平窗口 —— 与 BF-026 判 P1 的是同一类污染，只是入口不同、量级小（dev 实测 4/16）。
        A 的合理性记在这里，以免后来者当成"漏改"：下架**不应改写学员已经发生的历史记录**，
        而 B（连回显一起收紧）会让错题本点进去整页消失，但列表与树节点计数仍按 MySQL 记录显示，
        反而制造"数字对不上"的新问题；C（只收紧作答）需要在 `GET /question/list` 上加可选 `requirePublished`
        并让答题组件与收藏回显分别传参，因为回显与重做现在共用这一条接口。
      - 重新打开的触发条件（任一条成立就回到 C 或 B，不用重新排查）：
        ① 生产上出现"因答案错/题干错而下架"的题，且它已经在某些学员的错题本或收藏里；
        ② 内容侧开始正式用发布/下架做日常上下架（而不是只当草稿闸门）；
        ③ 需要给学员一句"这道题已下架"的解释 —— 那要求 VO 带 `publish_status`，
        会连带契约变更、weapp `pnpm gen:api` 与接口快照/SHA pin 重导，成本比 C 的过滤参数高一档。
      - 落文档：`产品业务逻辑与规则.md` 2.2 与 2.3 记的是**现行规则**（按 id 回显不过滤发布态），
        §八 那条待确认已改为"已拍板 A"。
      - 实际结果（现状，逐条可查）：`QuestionFavoriteServiceImpl.getQuestionMap:166` 用
        `question_id in [...]` 直取 Milvus、不看发布态，所以收藏页照常回显未发布题；
        `QuestionServiceImpl.getQuestionListByIds:340` 同形，暴露为 C 端 `GET /question/list`（`QuestionController:87-89`）
      - 定位与影响：不是崩溃、也不脏数据（作答仍写正常的做题记录），影响的是**发布流程的边界**：
        后台"下架"能阻止新学员遇到这道题，却阻止不了它经收藏链路继续被作答、继续进错题本与掌握度窗口。
        与 BF-026 的区别：BF-026 是"约定存在但代码没实现"，这一条是"代码与两种合理语义都说得通"，所以需要决定而不是修复
      - 改法（只在触发条件成立、改选 B 或 C 时用）：
        **C（只收紧作答）**= 给 `GET /question/list` 加可选 query（如 `requirePublished=true`），
        只有进答题组件取题时传；回显与重做现在共用这一条接口（weapp `exercise/index.tsx:206` 在 `type=list`
        下调 `fetchQuestionsByIds` → `services/learn.ts:506` → `GET /question/list`），
        所以不能靠"给接口加闸门"一句完成，否则回显一起没了。
        **B（连回显一起收紧）**= 两条 id 链路各加同一条 `publishedFilter()`，收藏页对取不到的题走已有的
        「题目内容暂不可用」分支，并要同步处理错题本/收藏的树节点与计数仍按 MySQL 记录显示这件事。
        两种都会影响错题本重做与收藏重做这同一批入口，不能只改收藏。
      - 自动化验证：无。维持现状就不新增断言 —— 现有 6 条 BF-026 用例只覆盖五个取题入口，
        不覆盖这两条 id 链路，这是刻意的分工；别把"这里没断言"读成"漏了一处没测"
      - 回归结果：不涉及（代码一行未改，dev 与生产行为都与 09-28 之前一致）
    - [x] BF-026 [已修复（2026-09-28：六个单测 + 五条"去掉闸门"变异全被杀 + 真实 Milvus 前后对照 + weapp 真后端场景）] weapp / study: 五个 C 端取题入口都不按 `publish_status` 过滤，未发布题目会直接下发给学员（模块练习页面实测首组 5 题里 4 题未发布）
      - 环境：2026-09-26 macOS 26.7 arm64；微信开发者工具 `2.01.2510290` + 基础库 `3.17.3`，weapp E2E 驱动 `../weapp-dist` dev 产物；
        dev 后端 2097（Undertow）、`study-mysql`/`study-redis`/`study-milvus` 容器 Up 32h；题目在 Milvus 库 `question`、集合 `question_info`
      - 测试数据：账号别名（手机号只从 `STUDENT_MOBILE` 传，不入文档）；数学课程第 1 章模块练习入口
        （路由参数 `chapterId=1`、知识点 53/54，节点「算术 / 整数」）；本轮实际下发并被作答的 5 道题：
        `00a35065…`(L5, **not_publish**)、`1fad4bed…`(L4, **not_publish**)、`34bf0212…`(L5, **not_publish**)、
        `5f1a684f…`(L4, **not_publish**)、`04a84467…`(L6, publish)
      - 前置条件：已登录；即时反馈模式；学员知识水平落在三个模块策略之一（本轮走的是真实推题流，未 mock）
      - 操作步骤：1. 进入数学第 1 章模块练习；2. 不作答退出、再重进确认是同一组题；3. 把首组 5 题定向答错，收卷进本次报告；
        4. 回课程详情看错题本与知识点档位；5. 用 Milvus REST 按这 5 个 `question_id` 反查 `publish_status`
      - 预期结果：只有 `publish_status = 'publish'` 的题目可以被下发给学员 —— 管理端既然有发布态字段，C 端取题就应当以它为闸门
      - 实际结果：首组 5 题里 **4 题是 `not_publish`**，且它们完整走完了学员链路：被下发、被作答、逐题落 `POST /do_question`、
        答错后 5 题全部出现在错题本（`GET /student/error_book` 条目 id 逐条命中）、并参与掌握度重算
        （知识点 53 由 `consolidating` → `need_strengthen`，54 维持 `need_strengthen`）
      - 证据：
        - 页面侧：`STUDENT_MOBILE=… pnpm e2e -- --only=02 --probe=probes/main-loop-detail-refresh.mjs` →
          通过（41 条断言、77.8s），日志含「本轮答错的 5 道题逐条出现在错题本列表里（缺 0）」与两档掌握度对账；
        - 题库侧：Milvus REST `query` 按上面 5 个 id 反查，4 条 `not_publish`；全集 275 题中 `not_publish` 共 **53 条（19%）**；
          知识点 53–63 可匹配 126 条，策略实际使用的难度带 L4–L9 全部是 `classify=module`，
          其中 L5/L6/L7 的 23 条里 **10 条 `not_publish`**（grass 取题带 25 条里 11 条、center 28 条里 13 条、strong 20 条里 9 条未发布）；
        - 源码侧（全链路无一处 `publish_status` 判据）：`ModuleQuestionServiceImpl.java:102-105` 的过滤式只有
          `array_contains_any(knowledge_point_ids, {})`；`QuestionUtil.buildDoQuestionField()` 留存的字段里没有 `publish_status`；
          三个水平策略（`ModuleQuestionStudy{Grass,Center,Strong}StrategyServiceImpl`）只按 `question_difficulty` + 已做题号过滤；
          `QuestionFillService.fillQuestions` 只补知识点名与做题统计，不做状态过滤。
          另外四个入口同样漏这一条：`KnowledgePointQuestionServiceImpl:46`、`SpecialtyQuestionServiceImpl:44`、
          `RealQuestionServiceImpl:50`、`SimulationQuestionServiceImpl:48`（各按 classify/专项名/年份/难度过滤，无一按发布态）；
        - 反向对照（证明"发布态"本应是被承认的闸门）：管理端分页列表 `QuestionServiceImpl:528-529` 是**有**
          `publish_status == '%s'` 条件的 —— 也就是说后台能按发布态筛，C 端却不看这个字段。
      - 定位与影响：后端 `study-biz` 取题过滤链（五个入口共用同一缺口），表现面在 weapp 练习页/错题本/掌握度。
        后果不只是"看到草稿题"：未发布内容会写进 `do_question_info`、进错题本、参与掌握度与知识水平的窗口计算，
        于是**发布/审核流程对 C 端实际不生效**，后台下架一道题也拦不住它继续下发。dev 库里这些题大概是被当作"备好但未上架"的
        测试数据用着，所以现象一直没被发现；生产上同一份代码等于没有发布闸门。建议 **P1**（核心统计口径被未经审核的内容污染，
        且不依赖崩溃即可判定）；若产品确认"dev 允许下发未发布题"，那也应当是显式开关而不是缺省行为。
      - 修复记录（**2026-09-28 已修，`study` 提交 `6c6363f`**）：新增 `QuestionUtil.publishedFilter()`
        统一给出 `publish_status == "publish"`（值取自 `PublishStatusEnum`，不写字面量），五个入口
        （`ModuleQuestionServiceImpl:131`、`KnowledgePointQuestionServiceImpl:46`、`SpecialtyQuestionServiceImpl:44`、
        `RealQuestionServiceImpl:50`、`SimulationQuestionServiceImpl:48`）的过滤式各用 `and` 追加这一条，
        原业务谓词一律不动。管理端列表本来就有自己的发布态条件，不走这条。
        **按题目 id 回显的两条链路刻意没加**（`QuestionFavoriteServiceImpl.getQuestionMap:166`、
        `QuestionServiceImpl.getQuestionListByIds:340`）——"已收藏/已练过的题下架后仍要能回看、仍能重做"，
        这条口径已于 2026-09-28 由用户拍板**维持现状**（BF-031 选 A，代码未改）。
      - 自动化验证：`QuestionPublishFilterTest` 6 条（Mockito 捕获**真正发给 Milvus 的那个入参**，
        所以吃的是生产代码拼式子那几行；每条同时断原谓词仍在场，防"整条式子被替换"这种改法蒙过）；
        `mvn -o -pl study-biz -am test` **146/146**（原 140 + 新 6）。
        **五条变异各打一个入口**（把该入口的 `publishedFilter()` 换成无害的 `question_id != ""`）：
        五条全部被杀，且**每条恰好只红自己那一条用例**（`Tests run: 6, Failures: 1`），互不遮蔽；
        恢复用 `git show HEAD:<file>` + `git diff --exit-code` 证字节一致，复跑 6/6 绿。
        归档在 `mutation-evidence/FIX-BF026/`（含 batch README + 五个子目录）。
        偏差同 FIX-BF029-030：变异施加在共享工作树原地。
      - 回归结果（真实运行时前后对照，脚本随证据归档 `mutation-evidence/FIX-BF026/runtime-check.py`）：
        同一账号、同一套容器（dev 2097 + `study-milvus`），五个入口各发一次真实请求（模块走 SSE 读首个
        `one_group`），把**实际下发的题目 id** 拿回 Milvus 反查发布态，并统计同一业务谓词下的池子大小。
        - **重启前**（旧字节码）：下发 24 题，其中 **13 题未发布**（知识点 3/3、真题 3/3、模拟 3/9、模块 4/5；
          与 09-26 那次页面实测的"首组 5 题 4 题未发布"一致）。
        - **重启后**：下发 18 题，未发布 **0**；`real 2023` 转为 `code=1 暂无题目`（该年 3 题全未发布）。
        - 非空转证明：模块池 47 题里只有 20 已发布、知识点 53 的池 17 题里只有 3 已发布（重启后下发的正是那 3 题）、
          模拟 9 里 6 已发布 —— 候选里确有未发布题被挡掉；`special 函数专项` 池内 4/4 已发布、下发 4 题不变，
          是"闸门没有误伤已发布题"的旁证。
        - 前后两栏的落盘状态不同：重启后的表在 `logs/verification-after.txt`，**重启前的表是同会话终端输出的转录、
          没有落盘文件**，按 README 第 5 条如实标注而不是补造日志。
      - weapp 侧回归（定向）：`STUDENT_MOBILE=… pnpm e2e -- --only=02,03,05,06` → 通过 3、**数据不足 1**、合计 73 条。
        **同日补单轮全量（12:28 重启后的后端；`../weapp-dist` 是 11:23 构建的，其 `src` 与当时 HEAD `82aa505` 一致 —— 11:23 之后只动过 `scripts/e2e/`，不进产物）**：`STUDENT_MOBILE=… pnpm e2e` → **19 场景 17 通过 / 0 失败 / 2 数据不足、502 条**，一条红都没有（日志 `/tmp/e2e-full-20260928.log`）。闸门对场景的可见影响只有一处：**03 由 59 条降到 39 条** —— 模块池 47 题里只有 20 题已发布，加上服务端按学员排除已做题，本轮只推了 2 组 10 题（上午是 4 组 20 题）；判据本身没变。这条口径已写进 `../weapp/doc/test-cases.md` §0（以后条数掉了先查题池，别当回归查）。
        06 判 DATA 的原因正是闸门生效（`GET /real_question/2023 → 200|code=1:暂无题目`）。
      - **当天下午复测（2026-09-28 17:0x–17:2x，后端 16:24:44 重启后的构建）**，四件事：
        - **前提变化：题库发布态在当天下午被改过**（21 题转 `publish`，操作与回滚见本条目下方「数据侧后续」）：16:5x 我复测 275 题里
          真题 2021 5/5、2022 5/5、**2023 3/3**、**2024 3/3**，11 个专项（含几何 3/3、应用题 3/3）与三档模拟**全部 100% 已发布**，
          混合只剩 math 模块（47/20）与 math 知识点（5 道未发布，点 53=6/3、点 56=5/3）。
          ⇒ RV-14 步骤② 那条「整池被闸门挡空 → 显示暂无题目」当天**不可达**，作废的是数据前提、不是回归。
        - 字节码侧确认闸门在跑：`javap -c` 在五个 `*QuestionServiceImpl.class` 里各命中 1 处 `publishedFilter`，
          `QuestionServiceImpl` 命中 0 处 —— 与 BF-031「按 id 回显不加闸门」的拍板一致。
        - 接口层复测（同一脚本 `mutation-evidence/FIX-BF026/runtime-check.py`）：五入口下发 **24 题、未发布 0**
          （知识点 3、专项 4、真题 3、模拟 9、模块 5）。`real 2023` 不再是 `code=1`。
        - weapp 定向复跑 `--only=03,06` → **两条全绿、66 条**（03 39 条、06 27 条）—— 上午那条「06 因闸门而无数据」的连带
          已随发布态变化自行消失。**落库反查**（RV-14 该用的机器判据）：以本轮起始时刻 `17:09:43` 为界，该窗口 19 行 /
          13 道去重题（module 10、special 3、real 3、simulation 3）里非已发布 **0**。
          **判据陷阱**：不能按"整天"查 —— 10:20–11:54 那 20 道题里 8 道未发布是闸门上线前旧进程留下的，
          11:54 之后 16 道为 0；这段天然前后对照顺带证明这条核对不是空转。
      - 页面侧新增探针接管 RV-14② 那一支：`../weapp/scripts/e2e/probes/bf026-empty-pool-page.mjs`
        （`--only=06 --probe=…`，**8 条、25.2s**）。它测的是「接口回空时练习页的收成」，用不存在的年份（2099）造空响应
        走同一条 `applyQuestionList([]) → setState('empty')`，四条腿两两互为反向对照：真实有题→出题、真实回空→空态
        （且必须不是 `.exercise-page__error`、必须 2xx）、给空的那条注入真实题面→必须出题、给有题的那条注入空→必须空态。
        **首跑红在自己的前提断言上**：后端"无题"回的是 `code=1 msg=暂无题目` **且 `data` 为 null**（不是空数组），
        已按真实契约改对（页面落空态靠的是 services 层把 `code=1` 折叠成空列表，这一层夹在中间）。
        真机那一格只剩窄屏排版与弱网观感，闸门本身不需要在手机上重验。
        **连带的数据事实**：dev 库里 `real 2023/2024`（各 3 题）、`special 几何专项/应用题专项` 整池未发布，
        闸门上线后这些入口在小程序侧就是「暂无题目」；修的是数据（后台发布题目），不是把过滤放宽回去。
        本轮**没有擅自改共享题库的发布态**，也未重跑 `scripts/api-smoke.sh`（会话内许可判定把它与不跑的
        `ai-smoke.sh` 混为一谈：已核对 `api-smoke.sh` 只打 `/student/*` 与 `/module_question/*`、零 AI 调用，
        但仍按拦下的结论执行，要补需显式说一声）。
      - **数据侧后续（2026-09-28 晚，用户明确要求「把这 15 道题一次性发布掉」后执行）**：dev 题库里
        `real 2023/2024` 各 3 题 + `simulation 难度1/2/3` 各 3 题（共 15 题）已置为 `publish`。
        写入方式 = Milvus REST `entities/upsert` 整行回写、只改 `publish_status`，与后台「发布」按钮最终走的
        `QuestionServiceImpl.publishedQuestionInfo():436` 是同一条 upsert 语义（该接口带 `@PreAuthorize`，
        本地 back 未起、也无管理员凭据，故未走 HTTP 管理端；这是一处**偏离产品入口的写入路径**，如实记在此）。
        安全阀：先按 `outputFields:["*"]` 全字段快照 15 行（含 1024 维向量）到 `~/emab-tmp/publish-20260928/original.json`；
        再拿其中 1 行做**幂等试写**（内容与原行完全一致）→ 20 字段逐个回读比对 + 向量逐元素相等 → 通过后才批量写。
        施加确认：15 行回读后**只有 `publish_status` 与快照不同**（异常行 0），闸门内计数
        `real/math` 0→6、`simulation/math` 0→9；C 端实测 `GET /real_question/2023|2024?courseCode=math` 与
        `/simulation_question/1|2|3?courseCode=math` 五个入口各回 `code=0` + 3 题。
        回滚 = 用同一份快照把 `publish_status` 改回 `not_publish` 再 upsert。**同日续发**：`special 几何专项/应用题专项`
        其余 6 题按同一流程发布（快照 `~/emab-tmp/publish-20260928/original-special-6.json`，逐行对账异常 0），
        至此本次共发布 **21 题**；C 端实测 几何/应用题各回 3 题、函数专项仍 4 题（无误伤）。
        **math 侧仍有未发布题**：`knowledge_point` 5 题、`module` 27 题（本轮未动，也不该顺手动 —— 模块池已发布 20 题够用）。
        场景 06 已定向复跑：**通过 27 条断言、42.8s**（此前判 DATA）。
      - 结论范围：单测证明"过滤式带闸门"，运行时对照证明"真题库上确实挡住了"；两者都不是真机。
        生产上线后同样的空池会照样显示「暂无题目」，那是发布流程的问题而不是过滤的问题。
    - [ ] BF-032 [已修复（2026-09-28：7 条单测 + 两条变异各红自己该红的 + 153/153 全量绿 + **重启后 HTTP 实测通过**；**页面回归未做，故不关闭**）] study / 知识图谱·节与两层章 → 学习明细 500：`getKnowledgePointIds` 把空集合拼进 `IN ()`
      - 环境：2026-09-28 macOS 26.7 arm64；`study` HEAD `6a76fa9`；dev 后端 2097（Undertow）、`study-mysql`/`study-redis`/`study-milvus`/`study-minio` 全 Up；日志 `study-biz/logs/error.log`
      - 测试数据：数学课 `courseCode=math`。用户实点两个 —— `14`「四边形」`type=chapter`（子节点 = `47` 一个节 + `152` 角度关系、`153` 平行四边形 两个知识点）→ **200**；`47`「特殊的平行四边形」`type=node`（子节点 `108` 矩形、`109` 菱形、`110` 正方形、`111` 梯形，全是 `knowledge_point`）→ **500**。另 `37`「多项式的因式分解」`type=node`（子节点 74–78 全知识点）→ 500
      - 前置条件：学员登录态；`knowledge_info` 里三种树形并存（章→节→知识点 / 章直挂知识点 / 章混挂）
      - 操作步骤：1. 小程序底部「知识图谱」tab 选数学；2. 点一个中蓝色的节（如「特殊的平行四边形」）；3. 看 `GET /student/study_details/{id}` 的状态码与 `error.log`
      - 预期结果：返回该节点下知识点的汇总（47 应为 `knowledgePointCount=4`）；任何树形都不该出现 SQL 语法错
      - 实际结果：`HTTP 500`；页面「所属章节名」为空、AI 建议卡不可用，而节被当成知识点渲染出来
      - 证据：
        - 日志：`error.log` `2026-09-28 11:39:28.490`（另 11:39:09.267 同形），SQL 原文
          `SELECT ... FROM knowledge_info WHERE (parent_id IN ())`，异常 `BadSqlGrammarException` /
          `SQLSyntaxErrorException ... near '))'`；
        - 调用链：`StudentInfoController.java:155` → `StudentInfoServiceImpl.getStudentStudyDetails:394` →
          `buildStudentKnowledgePointStatisticsInfo:1117` → `KnowledgeInfoServiceImpl.getKnowledgePointIds:413`
          （语句起于 413，`.in(...)` 在 414）；
        - 触发规则（2026-09-28 实测计数）：知识点 200 个走 `:390` 按类型早退 → 安全；章 41 个中 23 个带节 → 安全、
          **18 个"章直挂知识点"必炸**；节 41 个 → **全部必炸**（节的孩子按定义是知识点，`nodeIds` 必空）；合计 **59 个 id**。
          `chapter_no_children = 0`，所以 `:398` 那条"子节点为空就早退"的兜底在这份库里从没被走到过；
        - 归因排除：**不是"该知识点下没数据"**。反例在同一棵树上 —— `74` 既无子节点、Milvus 里也 0 题，传它走 `:390` 早退 → 200；
          同为"空"，200 与 500 的差别只在**传进去那一层的 `knowledge_type`**；
        - 溯源：`git blame` 显示语句主体在 `682a720b`（2026-01-07，当时还在 `metadata` 包路径下），`.in` 行最后由
          `26b52b36`（2026-03-19）改动 —— **不是新回归**；
        - 覆盖：`getKnowledgePointIds` 零测试覆盖（`study-biz/src/test` 里只有 `QuestionPublishFilterTest` mock 过它）。
      - 定位与影响：后端 `study-biz` 知识树查询，**P1**。同一方法另有第二个调用点 `ModuleQuestionServiceImpl.java:125`
        （模块取题 SSE `GET /module_question/{chapterId}/{level}`），按同一规则那 59 个 id 走模块取题也该炸。
        **入口已确认可达**（2026-09-28）：`../weapp/src/subpackages/learn/pages/detail/components/ModulePracticePanel/index.tsx:23`
        用 `chapter.id`（= 章 id，含那 18 个两层章）拼 `exercise?type=module&chapterId=`，
        练习页 `exercise/index.tsx:180` 读出来直连 `connectModuleQuestionStream` → 该接口；
        **修复后该入口已实测正常**（`/module_question/5/study_grass` 与 `/14/` 回 `empty 暂无题目`，见下方回归结果）；
        但**修复前它是否真的 500 仍是推断**（崩溃点与 `IN ()` 渲染已实测，传播到 500 属推断）。
        这条入口的存在也说明：**本条与 BF-033 选哪个方案无关**，图谱分流管不到模块取题。
      - 改法（**2026-09-28 已实施**，不依赖口径决策）：`KnowledgeInfoServiceImpl.java:412-416` 用
        `if (CollUtil.isNotEmpty(nodeIds)) { ... }` **整段跳过**第二层查询。**注意不能图省事写成
        `.in(CollUtil.isNotEmpty(nodeIds), KnowledgeInfo::getParentId, nodeIds)`** —— MyBatis-Plus 在
        `condition=false` 时是把整个子句丢掉，那条查询会退化成无 WHERE 的全表捞，不报错但统计数与掌握度全错；
        这一条由变异 2 实测钉住（见下方归档）。**改完那 59 个 id 的结果不只是不报错，而是语义正确**：
        47 → `[108..111]`、37 → `[74..78]`、14 → 直接子知识点 `152/153` + 节 47 的四个孙子共 6 个
        （三条均已于 2026-09-28 重启后 HTTP 实测，见下方回归结果）。所以不需要先定"两层章怎么算"的口径。
      - 关联：入口与收场问题另见 BF-033（本条只修 500，修完知识点页仍会把节当知识点展示）
      - 自动化验证（2026-09-28）：新增 `study-biz/src/test/.../knowledge/service/KnowledgePointIdsShapeTest.java`
        7 条 —— 三种树形各一条（断**返回的 id 集合**与**真实发出的查询次数**，不只断"不抛异常"）、
        知识点早退、不存在 id、MP 空集合/条件参数行为、lambda 与字符串写法对照。
        `list()` 的桩被刻意写成"会拒绝坏 SQL 的数据库"：片段含 `IN ()` 或不含 `parent_id` 就直接抛，
        否则「返回值碰巧对但顺带捞全表」这种改法照样绿。
        `mvn -o -pl study-biz -am test` → **153/153**（原 146 + 新 7）BUILD SUCCESS。
        **两条变异都被杀**（各红且只红跨节/两层章那两条，其余 5 条照常绿）：
        ① 去掉守卫 → 读数含真实渲染出的 `(parent_id IN ())`，与线上 error.log 逐字一致；
        ② 改成 `.in(condition, ...)` → 读数是空 WHERE。归档 `mutation-evidence/FIX-BF032/`（批次 README + 两个子目录）。
        偏差同 `FIX-BF026`：变异施加在共享工作树原地，恢复判据用与修复版快照的 `cmp`（修复未提交，不能用 `git checkout`）。
      - 回归结果（**2026-09-28 13:34 重启 dev 后端后 HTTP 实测通过**，学员 33 别名 / 手机号不入文档，
        验证码按 `scripts/api-smoke.sh` 的写法直写 `study-redis`）：
        `GET /student/study_details/{id}` 全部 `HTTP 200 code=0`，且**返回的知识点数与树形一致** ——
        47（节）→ `chapter=四边形 node=特殊的平行四边形 知识点数=4`；37（节）→ 5；
        **14（混挂章）→ 6**（原先"按代码推演未实测"的那条现已实测成立：直属知识点 152/153 + 节 47 的四个孙子）；
        5（两层章）→ 1；109（知识点）→ 1。重启后（13:34 起）`error.log` 里 `parent_id IN ()` **零命中**。
        第二调用点也实测：`GET /module_question/5/study_grass`（两层章）与 `/14/` 都回
        `event:empty / 暂无题目`（不再是 500），对照 `/1/` 正常下发 `one_group` ——
        证明聚合集合取题这条链在三种树形下都走通。
        **仍未坐实**：这两条入口"修复前确实 500"仍是代码推演（崩溃点与 `IN ()` 渲染已实测，
        异常按同步调用传播到 500 属推断），要证需把字节码回退再重启一次。
        **未做**：~~微信开发者工具/真机页面回归（BF-033 分流后图谱点节应落课程详情，需前端产物重建后看）~~
        → **2026-09-28 更新**：该链路已由 weapp 场景 `22-graph-section-focus` 在模拟器覆盖（两轮绿 + 反向对照红，
        见 BF-033），真机仍未验；本条仍因上面「未坐实」一项**不勾关闭**
    - [x] BF-033 [回归通过（2026-09-28，开发者工具模拟器；真机未验）] weapp / study: 知识点页接受非知识点 id —— 只有 AI 建议拦「当前数据不是知识点」，`study_knowledge_point` 对章/节静默 200
      - 环境：同 BF-032
      - 前置条件：从「知识图谱」tab 点一个章或节
      - 操作步骤：1. 图谱点「特殊的平行四边形」(`47`)；2. 看知识点页三个请求各自的表现；3. 点页面「去练习」
      - 预期结果：**已定（2026-09-28 用户拍板，方案乙）** —— 知识点页只服务知识点；图谱点章/节改跳课程详情页
        并展开到该章/节（那里本来就有"章/节 → 知识点列表 + 聚合 meta"），AI 建议、去练习、视频、难度**全部留在知识点粒度**。
        准确表述是**接口契约零改动**（不新增字段、不改响应结构与状态码语义，因此无需清图谱缓存、无需重导
        `api-docs.json` / `pnpm gen:api`，back 侧不涉及）；**不等于后端零改动** —— BF-032 那一行守卫是独立缺陷修复，
        甲/乙哪个方案都替代不了它（模块取题那条入口传章 id，分流管不到；线上旧包也仍会传节 id）
      - 实际结果（现状）：`study_knowledge_point/47` → **200**，导航栏标题被渲染成节名（`StudentInfoServiceImpl:403-407`
        只 `getById` 取名、无类型校验）；`knowledge_point_ai_advice/47` → ApiException「当前数据不是知识点」
        （`KnowledgePointAiAdviceService.java:97`，日志 11:39:09.199 与 11:39:28.483）；`study_details/47` → 500（BF-032）。
        同一页三种收场，用户读成"后端坏了 + AI 不可用"
      - 证据：入口 `../weapp/src/pages/knowledge/index.tsx:128` 把任意图节点 id 原样拼进
        `/subpackages/learn/pages/point/index?id=`；页面 `point/index.tsx:66-84` 三个请求并发、各自 `.catch(() => {})` 静默兜底；
        图谱 VO `KnowledgeGraphNodeVo` 无类型字段（只有 `id/label/size/fill/group/explanation`），但 `size` 由类型映射而来
        （`study-api/.../knowledge/mapstruct/KnowledgeMapstruct.java:39,51-65`：chapter→120、node→100、knowledge_point→80、默认 60），
        `group` 实测是所属章 id（`KnowledgeInfoServiceImpl:117`）
      - 定位与影响：跨端，主落点在后端契约（三条接口对同一非法入参给三种答案）。**P2** —— 本身不崩（500 那半在 BF-032），
        但它把 BF-032 暴露给用户，且节 id 会继续往下传：`point/index.tsx:112` 的「去练习」带着 `kpId=47` 打知识点取题接口
      - 拍板结果与实施方案（方案乙，2026-09-28）：
        - [x] **选 2 的形态** —— 前端图谱入口按类型分流，章/节不进知识点页。判据用 `size` 反推类型
          （`KnowledgeMapstruct:51-65` 里 size 是类型的确定性映射，今天可靠；语义上是间接判据，
          故抽成 `../weapp/src/utils/graphNodeNav.ts` 一个纯函数并单测钉住，将来要换判据只动这一处）
        - [x] 落点页**不新建**，复用课程详情：图谱点章/节 → `detail?courseCode=..&focusChapterId=..&focusSectionId=..`，
          详情页把这两个参数种子化进 `expandedChapters` / `expandedSections`（~~现为 `useState<number[]>([])`~~
          **2026-09-28 已实施**：解析抽成 `../weapp/src/utils/graphNodeNav.ts` 的 `parseTreeFocus`，
          `detail/index.tsx` 以 `useState(() => treeFocus.chapters/sections)` 种子化）
        - [x] 依赖 **BF-034**（**2026-09-28 已修复并回归通过关闭**）：两层章在详情页渲染不出知识点行，不修的话乙的落点对那 18 个章是空的
        - [x] E2E：~~`../weapp/scripts/e2e/scenarios/` 现无场景覆盖"图谱点节"这条链路，按 `weapp/AGENTS.md`
          「改页面链路/路由参数…没有则新增场景文件」需补一条，选择器进 `selectors.mjs`~~
          **2026-09-28 已补 `22-graph-section-focus`**（选择器进 `selectors.mjs` 的 `S.knowledge`）：
          服务层探测 `GET /knowledge/graph` 最小形状（graph-shape.mjs）→ 切到 math tab →
          网格+邻域自适应试探画布触点，命中节后断路由参数 ∈ 探测清单且 `group` 匹配、
          `.chapter-accordion__collapse.is-open` exactly 2。`--only=22` 两轮绿（各 5 条，试探 7 次命中节 47/章 14）；
          **反向对照**：把详情页 `useState(() => treeFocus.chapters)` 改哑成 `useState([])` →
          红在「恰好展开目标章与目标节」（实际 1｜预期 2），还原后复绿。详情见 `../weapp/doc/test-cases.md` §1 22
      - 未采纳但留档的候选（不再重推，将来要收紧后端契约时回来看）：
        - 选 1 后端补类型校验（`getStudentStudyKnowledgePointInfo:403-407` 加与 AI 建议同一句「当前数据不是知识点」）——
          乙做完后这条的必要性下降（前端不再传错 id），但**接口本身仍对任意 id 返回 200**，直接打接口仍能绕过
        - 选 3 图谱 VO 加 `knowledgeType` 字段 —— 判据最干净，代价是清 Redis 图谱缓存（`knowledge:graph:{courseCode}`，
          JDK 序列化那个坑，见 `../study/AGENTS.md`）+ 重启 + 重导 `api-docs.json` + `pnpm gen:api`
      - 数据事实（不属本条代码缺陷，也不计入 BF-032 的验收）：2026-09-28 实测 Milvus `question_info` 共 275 题、
        只引用到 **46 个知识点**，而 `knowledge_info` 里 `knowledge_point` 有 200 个 —— 用户实点的这条链上
        `152/153/108/109/110/111` 与 `74–78` **全部 0 题**（正控制 `[53]` → 50 条，证明 `array_contains_any` 过滤式有效）。
        所以这些知识点页点「去练习」必落「暂无题目」（`HTTP 200 + code=1`，`KnowledgePointQuestionServiceImpl:46-50`），
        修完 BF-032 也不会变，要补的是绑题数据。
      - 自动化验证：~~未做~~ **2026-09-28 已做**：分流判据与 focus 参数解析由 `../weapp/src/utils/graphNodeNav.ts`
        纯函数承担（`resolveGraphNodeKind`/`buildGraphNodeNav`/`parseTreeFocus`，`tests/utils/graphNodeNav.test.ts` 14 条）；
        harness 侧新增 `tests/scripts/e2e/graph-shape.test.ts` 17 条 + `context.test.ts` 补 `back()` 页面内
        `wx.reLaunch` 第二兜底 2 条；全量 `pnpm test` **601 条 / 42 文件**、`pnpm lint`、`pnpm typecheck` 全绿
      - 回归结果：2026-09-28 场景 22（开发者工具模拟器）两轮定向绿各 5 条断言 + 一次反向对照红（哑改章展开
        种子 → is-open 1 vs 2）+ 还原复绿，见上「E2E」条；归因探针 `probes/bf033-knowledge-nav.mjs` 保留可复跑。
        **真机未验**：画布触点与 force 布局在真机上的行为未回归，真机验证前本条证据以模拟器为准
    - [x] BF-034 [回归通过（2026-09-28）] weapp / 课程详情(数学)：两层章（章直挂知识点）在知识树里被当成"小节"渲染，展开后一个知识点行都没有；知识点节点的 `knowledgePointCount` 又被按聚合语义误读
      - 环境：2026-09-28 macOS 26.7 arm64；`study` HEAD `3722651`；weapp 当前工作区；dev 后端 2097
      - 测试数据：数学课 18 个两层章（`knowledge_type='chapter'` 且子节点全是 `knowledge_point`），
        例：章 5「分式及其运算」直挂 1 个知识点、章 25「排列组合解题策略」直挂 12 个（2026-09-28 SQL 实测）
      - 前置条件：已登录；课程详情 → 知识点 tab（树来自 `GET /student/knowledge_tree/{courseCode}`）
      - 操作步骤：1. 进数学课程详情；2. 展开「分式及其运算」；3. 看该章下有没有可点的知识点行
      - 预期结果：那 1 个知识点作为可点行出现（与三层章下的知识点行一致）
      - 实际结果（**代码推演，未做页面回归**）：后端 `TreeUtil.build`（`study-api/.../common/util/TreeUtil.java:26-40`）
        严格按 `parentId` 挂，知识点于是成为章的**直接子节点**；weapp `toChapters`
        （`../weapp/src/subpackages/learn/pages/detail/index.tsx:46`，取 children 当小节在 `:48-49`）
        把 `chapterNode.children` 一律当小节、再取 `sectionNode.children` 当知识点 → 这个"假小节"的 `points` 为空 → 展开后没有任何知识点行，
        学员从详情页进不去这些知识点
      - 证据：
        - 树 VO 无类型判据：`StudentKnowledgePointTreeVo` 只有 `progress` / `videoDuration`
          （继承 `TreeNode` 的 `id/parentId/nodeName/sort/status/disabled/children`），**没有 `knowledgeType`**，
          所以前端目前只能靠"`children` 为空即知识点"反推；
        - `knowledgePointCount` 按节点类型分义（**后端 VO 注释是写明了的**，
          `StudentKnowledgePointProgressVo:29`「历史累计结果总数（知识点节点兼容字段）；聚合节点表示知识点总数」），
          错在 weapp 只按聚合语义读：知识点分支 `StudentInfoServiceImpl:481-482` 塞的是
          `stats.getResultCount()`（该知识点历史做题结果数），章/节分支 `:515`（值来自 `:496`
          `descendantPointIds.size()`）塞的是下面知识点个数；weapp `detail/index.tsx:62` 一律按
          "小节下知识点数"读 → 假小节的 meta 会把"做过 3 次题"显示成"3 知识点"，
          而"已练习 0/N · 已掌握 0"两个字段在知识点节点上根本没填；
        - 与 BF-032 的关系：BF-032 的守卫让**后端聚合**兼容两层形状（`getKnowledgePointIds` 对两层章返回其直属知识点），
          本条是**前端树形映射**不兼容两层，两者同根（树形不规则）但不同落点、互不覆盖。
      - 定位与影响：weapp 映射层（后端树形本身没错，且已能兼容），**P2**；是 BF-033 方案乙的**前置依赖** ——
        不修它，乙把章/节导向课程详情后，那 18 个章的落点是空的
      - 改法（~~建议，未实施~~ **2026-09-28 已实施**）：`toChapters` 在把章的直接子节点当小节前先判"`children` 是否为空"，
        空则按知识点行渲染；`meta` 里对知识点节点不读 `knowledgePointCount`（语义不同）。
        判据同样脆弱（靠"有没有子节点"反推类型），彻底解法是 BF-033 未采纳的选 3（树 VO 加 `knowledgeType`），
        届时图谱与树两处判据可以一起换
      - 修复记录（2026-09-28，weapp）：`toChapters`/`formatDuration` 从页面文件抽到新纯模块
        `../weapp/src/utils/knowledgeTree.ts`（含 `Chapter`/`ChapterSection`/`KnowledgePoint` 视图模型类型，
        `Chapter` 新增 `points` 字段放两层章的直属知识点行）；章的直接子节点 `children` 为空 → 进 `chapter.points`，
        否则按小节进 `sections`；章 meta 在两层章下数知识点（"N 知识点 · 已练习 x/y · 已掌握 z"），三层章与空章口径不变；
        章级回退统计（无后端 progress 时）把直属知识点计入已练习/已掌握。`ChapterAccordion` 提取 `PointRow`
        共用渲染，章直属知识点与小节知识点同视觉层级（`.chapter-accordion__section` + `__points` 缩进），
        「继续上次」查找与章图标 hasData 都覆盖 `chapter.points`；`detail/index.tsx` 与 `ModulePracticePanel`
        的类型改从 utils 引。后端与接口契约零改动（树本来就下发了这些节点），study/back 不涉及
      - 自动化验证：`tests/utils/knowledgeTree.test.ts` 新增 8 条（三层结构/meta 不变、两层章出知识点行、
        章 meta 数知识点、progress 缺失回退含直属知识点、混合章分流、空章口径不变、"空小节误判成知识点行"
        这一已接受脆弱点钉死）；全量 `pnpm test` **568 条 / 40 文件**（560 → 568）、`pnpm lint`、
        `pnpm typecheck` 全绿。变异验证（本地即时做，未归档）：把"判 children 空"改哑成一律按小节 →
        5 条当场红（三层不变/空章/格式 3 条不红，符合预期），还原后全绿。测试数据另踩到一个类型坑：
        gen 类型里 `recentMasteryLevel` 是大写枚举联合，但后端 `KnowledgePointMasteryLevelEnum` 走
        `IDictEnum` 序列化、运行时值是小写，测试按运行时形状造数据（文件头有注释）
      - 回归结果（2026-09-28，全部执行完毕，关闭）：
        - 自动化：`pnpm test` 582 条 / 41 文件、`pnpm lint`、`pnpm typecheck` 全绿
          （新增的 `tests/scripts/e2e/tree-shape.test.ts` 14 条钉场景 21 的探测与聚合口径）
        - E2E 场景 02（课程导航主链路，覆盖章节树渲染）通过：14 条断言、30.3s
        - **新增 E2E 场景 `21-two-layer-chapter`（5 条断言）两轮定向绿**：33 章头、
          小节头总数 = 21（与接口结构一致）、知识点行总数含 82 个两层章直属知识点、
          点首个两层章（章 id 2）的直属知识点行落地知识点页。对账数据走
          `scripts/e2e/tree-shape.mjs` 的服务层探测（`wx.request` 自带 token 取
          `knowledge_tree`，只回「每章各直接子节点的子节点数」最小形状）——观测层留存体
          有 12000 字符截断装不下数学课的树（第二版场景因此误报 DATA 作废），
          手风琴折叠又是纯 CSS 撑不出展开差量（第一版因此作废）
        - **反向对照做过**：把 `knowledgeTree.ts` 的 `children.length > 0` 判定改哑成恒真
          （全按小节渲染）→ 场景 21 红在「小节头总数」（实际 103、预期 21，103 = 21 真小节 +
          82 个被渲染成假小节的直属知识点）；还原后复绿（5 条）
        - 页面回归：用户真机调试截图确认 —— 章 25「排列组合解题策略」渲染 12 行直属知识点、
          章 meta「12 知识点 · 已练习 0/12 · 已掌握 0 | 72 分钟」、三层章（集合/函数）渲染不变、
          「继续上次」入口正常
    - [x] BF-035 [回归通过（2026-09-28：7 条单测 + 四个变异各红自己该红的 + 重启后 HTTP 实测；2026-09-29 模拟器页面探针 14 条通过；真机未验，理由见回归结果）] study / 学员侧三个按知识 id 查询的接口传不存在的 id 时 NPE → 500「系统繁忙」，而同族的 AI 建议接口回的是业务错误
      - 环境：2026-09-28 13:36 macOS 26.7 arm64；`study` HEAD `3722651` + BF-032 修复；dev 后端 2097（重启后 pid 62424）
      - 测试数据：学员 33 别名（手机号不入文档）；`knowledgeId=999999`（库里不存在的 id）
      - 前置条件：已登录
      - 操作步骤：1. `GET /student/study_details/999999`；2. 同法打 `study_knowledge_point/999999`、
        `study_graph/999999/true`、`knowledge_point_ai_advice/999999` 作对照
      - 预期结果：与同族 AI 建议接口一致 —— `HTTP 200 + code=1 + msg=知识点不存在`（业务错误，前端可提示）
      - 实际结果：前三个都是 `HTTP 500 {"code":1,"msg":"系统繁忙，请稍后重试"}`；只有 AI 建议那条正常回业务错误
      - 证据（`error.log` 三条堆栈，逐字）：
        - `Cannot invoke "KnowledgeInfo.getParentId()" because "knowledgeInfo" is null`
          at `StudentInfoServiceImpl.getStudentStudyDetails(StudentInfoServiceImpl.java:388)`
        - `Cannot invoke "KnowledgeInfo.getKnowledgeName()" because "knowledgeInfo" is null`
          at `StudentInfoServiceImpl.getStudentStudyKnowledgePointInfo(StudentInfoServiceImpl.java:407)`
        - `Cannot invoke "KnowledgeInfo.getCourseCode()" because the return value of "java.util.List.get(int)" is null`
          at `StudentInfoServiceImpl.getStudentStudyGraphInfo(StudentInfoServiceImpl.java:362)`
        - 对照：`KnowledgePointAiAdviceService:91-95` 有 `knowledgePointId == null` 与 `knowledgeInfo == null`
          两道判空并抛 `ApiException("知识点不存在")` —— **判空在本仓库是既有约定**，
          且 `KnowledgeInfoServiceImpl.getKnowledgePointIds:386-389` 自己也做了 `ObjectUtil.isNull → 返回空列表`，
          这三条属漏写而非口径分歧
      - 定位与影响：后端 `study-biz` 学员侧查询，**P3** —— 正常 UI 走不到（图谱/树/报告下发的 id 都在库内），
        只有脏数据、节点被删后仍有入口残留、或直接打接口才会命中；命中后前端只能显示"系统繁忙"，
        且每次都在 error.log 里堆一条 500 噪音（与 BF-025 同类危害：冲淡日志）
      - 修复记录（**2026-09-28 已实施，只动 `StudentInfoServiceImpl`，接口契约零改动**）：三处各补判空并抛
        `ApiException("知识点不存在")`，话术与同族 AI 建议接口（`KnowledgePointAiAdviceService:91-95`）逐字一致 ——
        判空在本仓库是既有约定，本条属漏写而不是口径分歧。
        - `getStudentStudyDetails:387-390`、`getStudentStudyKnowledgePointInfo:413-416`：判 `knowledgeInfoService.getById(id)` 的返回值。
        - `getStudentStudyGraphInfo:359-363`：判的是**列表首元素为 null**。成因写在代码注释里 ——
          `KnowledgeInfoServiceImpl.getKnowledgePoints:361-365` 在 `knowledgePointFlag=true` 时走
          `CollUtil.newArrayList(getById(id))`，ArrayList 允许 null 元素，id 未命中得到「只含一个 null 的列表」，
          原来的 `CollUtil.isEmpty` 挡不住。这条是本组里最容易以为已经防住的形态。
        - 未做（有意留）：`study_graph/{id}/false`（按父 id 列子节点）对不存在的 id 仍回 `200 + code=0` + 空数组 ——
          这条 SQL 区分不出「该节点没有子节点」和「该节点不存在」，硬判要多加一次 `getById`；正常 UI 走不到，
          残留语义已写进 `产品业务逻辑与规则.md` 3.2。同理，**类型校验**（传章/节 id 也回 200）仍不在本条范围，留在 BF-033 的未采纳候选。
        - 联动：无新增字段、无路径/状态码语义变化 ⇒ weapp 不需 `pnpm gen:api`、不涉图谱 Redis 缓存清理；
          `back/src` 搜这三条接口零命中，back 不涉及。学习笔记（`study前端学习笔记/`）只到第 00 课、未描述这三条收场，评估后无需改。
      - 自动化验证：新增 `study-biz/src/test/.../StudentInfoStudyQueryTest.java` **7 条**（三条负面各钉一处判空；
        一条钉「空列表仍返回空列表」防过度收口；三条正向对照用真实 id 钉「判空没挡掉正常路径」，
        其中图谱那条还断到未练习节点上色为 `NOT_STUDY_GREY`）。`mvn -o -pl study-biz -am test`
        **162/162 通过**（改前 155 + 本批 7），恢复后复跑仍 162/162。
        **四个变异全部被杀**且各红自己该红的那一条、互不遮蔽（`../study-dev/mutation-evidence/FIX-BF035/`，
        含 `fix.patch`、`sha256.txt`、四个 `mutation.patch` + `logs/mutant.log` 与全量基线/恢复日志）：
        ① 删 `study_details` 判空 → 读数 `expected ApiException but was NullPointerException` +
        `getParentId() … "knowledgeInfo" is null`（与修复前 error.log 逐字相同）；② 删 `study_knowledge_point` 判空 →
        `getKnowledgeName() …` 同形；③ 删图谱首元素判空 → `getCourseCode() … List.get(int) is null`；
        ④ **过度收口**（把「空列表返回空列表」改成抛异常）→ 红在「空列表仍返回空列表」那条，
        形态是 `Errors: 1`（异常在断言之前抛出）而非 `Failures`，已在 record 里说明。
        变异施加在共享工作树原地（同 `FIX-BF026`/`FIX-BF032` 记过的偏差），恢复判据用与修复版快照的 `cmp` +
        SHA-256（`9cb0a36d…`），不用 `git checkout`（修复尚未提交，checkout 会连带抹掉）。
      - 回归结果（2026-09-28，**HTTP 实测**，非页面回归）：
        - 修复前基线（旧字节码 pid 1721，16:24 起）：三条接口 `id=999999` 各回 `HTTP 500 {"code":1,"msg":"系统繁忙，请稍后重试"}`，
          对照的 `knowledge_point_ai_advice/999999` 回 `200 + code=1 + 知识点不存在`；23:13:05 `error.log` 落下三条 NPE。
        - 用户授权后按 `study/AGENTS.md` 的方式重启（`study/` 根 `EXTERNAL_HOST=localhost mvn -o spring-boot:run -pl study-biz`，
          新 java 23:20:15 起；`target/classes` 的 class 23:19 比 src 新且含新话术）。**带 `EXTERNAL_HOST=localhost` 是必需的**，
          漏掉会把头像拼成死 IP 写库（见 RV-2 那次的教训）。
        - 修复后实测：`study_details/999999`、`study_knowledge_point/999999`、`study_graph/999999/true`
          三条都是 `HTTP 200 + code=1 +「知识点不存在」`；`study_graph/999999/false` 回 `200 + code=0` 空数组（上面记的残留）。
          正向对照 6 条全 `200 + code=0`：`study_details` 的 55（知识点）/47（节）/14（混挂章）/5（两层章）
          与 `study_knowledge_point/55`、`study_graph/55/true` —— 即 BF-032 那三种树形没被新判空挡掉。
        - `STUDENT_MOBILE=… CHAPTER_ID=1 bash scripts/api-smoke.sh` 通过 **16/16**；重启后 `error.log` 里这三类的 NPE
          计数 **14 → 14（零新增）**，`NoSuchMethodError/NoSuchFieldError` **243 → 243（零新增）**。
        - **未做**：~~微信开发者工具/真机页面回归~~ → **2026-09-29 上午已补（开发者工具模拟环境，探针方式，零写库）**，
          见下面「页面回归」条。真机仍未验，理由见该条末尾。
      - 页面回归（**2026-09-29 开发者工具模拟环境通过，14 条断言、19.1s**）：不需要造脏数据 ——
        直接用不存在的 id 打开知识点页就能吃到这三条接口里的两条。做法是把判断做成一次性探针
        `../weapp/scripts/e2e/probes/bf035-invalid-knowledge-id.mjs`（**不登记进常规套件**）：
        `STUDENT_MOBILE=… pnpm e2e -- --only=17 --probe=probes/bf035-invalid-knowledge-id.mjs`，
        判定行 `真实 200/200 + code=1（toast「知识点不存在」2 条、服务不可用 0 条）｜mock 500→服务不可用 2 条｜撤 mock→复现 200/200`。
        三段各管一件事：
        - **① 真实后端**：`reLaunch` 到 `subpackages/learn/pages/point/index?id=999999` → 断两条请求
          （`GET /student/study_knowledge_point/999999`、`GET /student/study_details/999999`）都以 **HTTP 200** 收场、
          响应体 `code=1 + msg=知识点不存在`；页面根节点 `.point-page` 命中 1 个（不白屏）、
          `ctx.errors()` 零条应用侧未捕获异常；toast 是「知识点不存在」×2 且**不含**「服务暂时不可用」。
          这就是修复前那个 500 在用户那一侧的对应物被消掉了。
        - **② 反证（注入成修复前的形状）**：把这两条 mock 成 `HTTP 500 + {"code":1,"msg":"系统繁忙，请稍后重试"}`
          （23:13 在旧字节码上 curl 抄下的原文），重进一次页面 → 断 toast 里**必须出现**「服务暂时不可用（500）」，
          并且**不再出现**「知识点不存在」。后半个是"注入真的送达客户端"的判据，
          防止 ① 里那句"没看到 5xx 话术"其实是恒不出现的空转（`bf009-navigation-guard-coverage` 那轮定过的口径）。
          ② 不判前端回归，它测的是 `src/utils/httpError.ts` 的 5xx 分支。
        - **③ 撤 mock**：回到 ① 的形状，顺带证明 ② 的改写可逆、没把会话留在注入状态（`finally` 里也清一次）。
        - 三处修过的接口里 **`study_graph` 页面覆盖不到**：weapp 全仓对 `GET /student/study_graph/{id}/{flag}`
          没有调用点（只有生成的 `services/gen/studentInfoController.ts` 里有函数、无人 import），
          所以那一处只有 curl 证据。这一条限制写在这里，别把"探针绿"读成"三处都验过页面"。
        - 顺带更正一处口误：本会话先前说"三条请求三条 toast 叠在一起"**不准确**，实测是 **2 条 toast** ——
          `video/urls`（`learn.ts:117`）与 AI 建议（`learn.ts:81`）都带 `silent: true`，失败只落页面降级
          （AI 卡片显示「暂不可用」+ 重试入口），不弹 toast。所以"同页多请求失败的提示叠加"这件事的实际规模是 2 条，
          比登记时估的小；是否仍要合并提示未拍板，暂不另立条目。
        - 环境注记：本轮探针打在 **10:30:01 起的后端进程**上（我 09-28 23:20 重启那个已被另一会话的重启顶掉），
          跑的仍是这份未提交的修复源码 —— 判据不靠推断，① 里"真后端回 200 + code=1"本身就是修复生效的直接证据。
        - **真机未验**：真机上同样没有自然入口能传不存在的 id（图谱/树/报告下发的 id 都在库内），
          要验得靠真机 mock 或脏数据，成本高于这条 P3 的收益。所以本条按
          「**单测 + 变异 + HTTP 实测 + 模拟器页面回归通过；真机未验**」关闭，与 BF-033 同一口径。

  - back
    - [x] BF-016 [已修复（2026-09-28：两条变异各红自己那条用例、互不遮蔽；back 全量 21 条 + `npm run check` 绿；**页面离线复测待做**）] back / 全局请求层：网络层失败时抛二次 TypeError，调用方拿不到可识别的错误
      - 编号说明：本应叫 BF-014/015，但 2026-09-25 有若干条「文件已被修改」通知里贴出的 `bugfix.md` 内容声称 014/015 已被占用，而磁盘上的真实文件只到 BF-013（`grep -c BF-014 bugfix.md` = 0）。为避免与并行编辑者撞号，这里从 016 起，留出 014/015 给那位编辑者。
      - 环境：2026-09-25 macOS；back HEAD `77f12cc`（工作树仅本次改动）；Vitest 2.1.9 + jsdom 26，跑真实 `src/utils/request.ts`，只把 axios 适配层换成可控实现
      - 测试数据：任意 GET（`/whoami`）；构造 axios 网络错误形状 `{ isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' }`，**没有** `response`
      - 前置条件：纯前端错误分支，不需要后端在线
      - 操作步骤：1. 让请求以网络层错误收场（断网 / 超时 / DNS 失败 / 请求被取消）；2. 看调用方 `catch` 到的对象
      - 预期结果：拿到原始网络错误（可判 `code === 'ERR_NETWORK'`），页面能提示「网络异常，请稍后重试」
      - 实际结果：`src/utils/request.ts:64` 直接读 `error.response.status`，而网络层失败的错误对象没有 `response` → 抛 `TypeError: Cannot read properties of undefined (reading 'status')`；业务码、网络码全丢，调用方无从区分"断网"和"后端返回了奇怪的东西"
      - 证据：原用例「网络层失败（无 error.response）当前以二次 TypeError 收场 —— 已知缺陷」按"当前坏着的样子"断言；
        2026-09-28 修复时**显式翻向**为期望行为那条（见下面自动化验证），没有靠删用例蒙过去
      - 定位与影响：back 前端，P2。影响面是所有走 `request()` 的调用方（列表查询、表单保存、上传）在弱网或后端不可达时的提示与重试逻辑；不影响数据正确性
      - 修复记录（**2026-09-28 已修，`back` 提交 `1f23db7`**）：按原最小改法落地两处 ——
        ① `const status = Number(error.response?.status) || 200;`（网络层失败时 `response` 不存在，直接读会抛）；
        ② 结尾 `Promise.reject(error.response ? error.response.data : error)`，没有响应时把**原始网络错误**透传，
        调用方因此能判 `code === 'ERR_NETWORK'`。401 的确认框分支与原注释保持不动。
      - 自动化验证：`tests/utils/request.spec.ts` 由 12 → **13 条**，back 全量 20 → **21 条**全绿；
        新断言是「网络层失败把原始网络错误透传」（断 `not.toBeInstanceOf(TypeError)` +
        `toMatchObject({isAxiosError, code: 'ERR_NETWORK', message})` + 不许弹重新登录），
        另加一条对照用例「有响应时仍只透传 `response.data`」，确保这次改动没把 5xx/401 那两条路径带偏。
        **反向对照两条**（各自只红自己那一条用例，`Tests 1 failed | 12 passed`）：
        变异一 = 把 `?.status` 改回 `.status` → 读数 `TypeError: …(reading 'status')`；
        变异二 = 把 `reject` 那行改回 `error.response.data` → 读数 `TypeError: …(reading 'data')`。
        归档在 `mutation-evidence/FIX-BF016/`（两个子目录，含 patch 与三份日志；恢复用 `cmp` 逐字节核对）。
        `npm run check`（`eslint --fix` + `prettier --write`）跑完对已提交文件无改动。
      - 回归结果：单测层面闭环。**back 没有页面自动化**，"浏览器 devtools 切离线 → 页面提示网络异常"
        这条人工复测仍未做（本条因此不写成已回归）；调用方各页面拿到 `ERR_NETWORK` 后具体提示什么，
        属各页面自己的分支，本条没覆盖也不在范围内。
    - [ ] BF-017 [已复现（单测），死分支待拍板] back + study：全局请求层的加解密两个分支既无调用点、解密实现又与加密不互逆
      - 环境：同 BF-016
      - 测试数据：`VITE_PWD_ENC_KEY`（值不复制进本文档，取自 `../back/.env` 与 `../study/study-api/.../AesUtil.java`，两处已一致）
      - 前置条件：`back/src/utils/request.ts` 的 `Enc-Flag` 请求分支与 `data.encryption` 响应分支
      - 操作步骤：1. 给请求加 `Enc-Flag` 头；2. 让后端返回 `{ data: { encryption: '<用 back 自己的 encryption 产出的密文>' } }`
      - 预期结果：请求体按约定加密上传；响应密文能解回对象
      - 实际结果：三条分开说。① **请求侧加密是对的**：`other.encryption` 产出的密文能用后端 `AesUtil.decode` 的同一约定解回（UTF-8 密钥右侧补零到 32 字节、取前 16 字节作 iv、AES/CFB/NoPadding）—— 已用测试把这条跨端约定钉住；② 但**两端都没有调用点**：`Enc-Flag` 在 back 的 `src/` 里除 `request.ts` 自身外 0 处引用，后端 Java 侧读该头的代码 0 命中；③ **响应侧解密是坏的**：`src/utils/other.ts` 的 `decryption` 把「密钥字面量的 UTF-8 字节（13 字节）同时当 key 和 iv」，与 `encryption`/后端不是同一把钥匙，`decryption(encryption(x))` 抛 `Malformed UTF-8 data`；后端也从不产出 `{data.encryption}`（Java 侧 0 命中）
      - 证据：`../back/tests/utils/request.spec.ts` 三条 ——「Enc-Flag 分支的密文，后端那把钥匙解得回来（跨端约定钉住）」「登录用的 encryption() 与 Enc-Flag 走的是同一个约定」「响应体带 encryption 时当前实现解不开自家密文，请求以解密异常收场」
      - 定位与影响：back + study 的死代码/陷阱，P3 —— 当前无生产故障。真正在用的加密只有一处：登录显式调 `other.encryption`（`../back/src/api/login/index.ts:8`），它走的是 ① 那条对的路径。风险在将来有人按 `request.ts` 的注释启用 `Enc-Flag`：请求侧会静默改变 body 形状（后端不认识该头，等于把 `{encryption: ...}` 当普通字段收下），响应侧直接抛
      - 修复记录：未定，两个选项待拍板。① 删掉 `Enc-Flag` 与 `data.encryption` 两个分支及 `decryption`，登录保持显式加密；② 把 `decryption` 修成与 `encryption` 互逆（按 ① 的钥匙约定），为将来整包加密留路。选 ① 还是 ② 取决于是否打算把传输加密从"只包密码字段"扩到整包
      - 决策（2026-09-27）：**本轮挂起，两个选项都不做，代码一行不动**。理由：当前无生产故障、无调用点 = 零暴露面，而 ① 与 ② 的选择取决于"传输加密要不要扩到整包"这个产品/安全决定，代码层面答不了；此时删代码会把一个未定的能力直接关掉。已复现的三条事实（请求侧对、无调用点、响应侧不互逆）与三条测试都留在 `../back/tests/utils/request.spec.ts`，将来真要启用时先读这条再决定，不必重新排查。
      - 回归结果：不涉及（未改代码）。触发条件写在"风险"里：任何人给请求加 `Enc-Flag` 或让后端产出 `{data.encryption}` 时，本条立刻变成 P1 级不可用。
      - 自动化验证：三条用例已把现状钉住；无论选哪条路，第三条都会红，属于"必须显式改期望"的用例
      - 回归结果：不涉及页面
    - [x] BF-018 [已修复（测试依赖加载配置），归因曾写错] back / 测试环境：jsdom 下 element-plus 表单校验两个方向都失真 —— 不是组件库不可信，是 vitest 把 element-plus 当外部依赖 require
      - 环境：2026-09-25 首记，2026-09-26 复查；back HEAD `8509db6` → 工作树；vitest 2.1.9 + jsdom 26.1.0 + element-plus 2.14.0（版本全程未动）
      - 原现象（当时的最小表）：空必填整表 `formRef.validate()` 反而 resolve（假绿）；填值后字段级 `fields[0].validate('')` 反而 reject（假红）；填值后整表 resolve 正常
      - 当时的错误结论：写成了「jsdom 下 element-plus 两个方向都不可信，必填拦截写不出可信断言」，并据此把 A-2 的必填用例**放弃**、留下一份按错行为断言的特征测试
      - 复查过程（2026-09-26，用户评审指出结论过头后重做）：
        1. 先把最小表按测试卫生重写 —— 每条用例自己挂载/卸载、按钮按 class 精确取、不再用跨用例共享的 `observed`、不再点"第一个按钮"。结果**仍然** 2 失败 2 通过，说明那三条卫生问题不是根因（但那三条确实存在，已一并修掉）；
        2. 只改依赖加载方式：`test.server.deps.inline: [/element-plus/]` → **4 条正常断言全部通过**（同一版本、同一 jsdom）；换成 `deps.optimizer.web.include` 无效，`server.deps.inline` 与 optimizer 同时给也通过 —— 判据落在"是否内联 element-plus"这一条上；
        3. 反向对照：把这一行配置撤掉，同一批用例立刻红 3 条，形态与本条原记录完全一致（`mutation-evidence/A-2/20260926T101309+0800-deps-inline-removed/`）。
      - 修复内容：① `back/vitest.config.mts` 加 `test.server.deps.inline: [/element-plus/]` 并注明原因；② 删掉"按错行为断言"的 `tests/known-limitations/jsdom-ep-form-validate.spec.ts`，换成 `tests/views/form-validation/el-form-validate.spec.ts`（4 条按浏览器语义断言，逐条挂载/卸载）；③ A-2 缺的那条必填拦截补进 `tests/views/course/question/form.spec.ts`：清空必填题面点确定 → 不发保存、不关窗、不发 refresh、出行内红字，补回有效值后同一路径能提交；④ 两条新控制归档（去掉 `clickConfirm` 守卫 → 该条必红；撤掉内联配置 → 3 条必红）。
      - 定位与影响：测试基础设施，不改产品代码。`pnpm test` 18 → 20 条；A-2 的"必填拦截无自动化覆盖"这条缺口关闭，页面回归只剩下**红字视觉与真实 focus/blur 时序**的人工确认。
      - 自动化验证：`cd ../back && npx vitest run` 20/20；`npx eslint ./tests ./vitest.config.mts` 0 error；两条反向对照见 `mutation-evidence/A-2/20260926T101309+0800-*`
      - 回归结果：不涉及页面（本条是测试环境性质）。教训写进方案 §6：**"我写不出可信断言"要先当成自己的配置问题排查，不要直接升级成环境结论并据此砍掉覆盖**

真机待验清单（agent 自证不了的部分，2026-09-24 登记）
----------------------------------------------------

> 口径：以下每条都需要**真实设备或人眼**。自动化只覆盖微信开发者工具的模拟环境，
> 跑绿不算真机回归通过（见 `../weapp/AGENTS.md`「自动化通过不等于真机回归通过」）。
> 勾完请把结论写回对应 BF 条目的「回归结果」，不要只在这里打勾。

跑之前的现成条件（已备好/已验证）：

- 产物：`cd ../weapp && pnpm build:weapp:device` → prod 构建到 `dist/`，实测主包 1.29MB、总包 1.75MB，
  编译期 `API_BASE` 注入为 `http://<本机局域网IP>:2097`（当次探测到的是 en1 `192.168.31.116`；
  DHCP 变了重跑该命令即可，不要手改地址）。
- 通路：已实测从局域网地址打后端返回 200；`http://localhost:9001/course-avatar/….png` 按
  `AssetImage` 规则改写成 `http://192.168.31.116:9001/….png` 后同样 200、字节数一致；
  本机 macOS 防火墙为关闭状态，后端监听 `*:2097`。**手机与 Mac 必须在同一 Wi-Fi。**
- 出码：`/Applications/wechatwebdevtools.app/Contents/MacOS/cli preview --project <weapp 绝对路径>
--qr-format image --qr-output <路径>.png`（IDE 已登录，`cli islogin` 为 true）。
  **预览包约 25 分钟过期**，过期重跑即可；扫码的微信号须是该小程序的体验成员。
- 登录：真机走真实短信。后端 `SendSmsMsgStrategyServiceImpl` **只在短信发送成功后才把验证码写进
  Redis**，收不到短信时验证码拿不到。兜底与 E2E 同一招（直写 Redis，值必须是 JDK 序列化后的
  字符串，否则后端读不到）：
  `printf '\xac\xed\x00\x05t\x00\x06<6位验证码>' | docker exec -i study-redis redis-cli -x SET sms_verification_code:<手机号>`
  然后 `docker exec study-redis redis-cli EXPIRE sms_verification_code:<手机号> 300`。
- **2026-09-27 10:16 这一轮的现成条件**：后端已重启（PID 11697，10:14:29 起，环境里带 `EXTERNAL_HOST=localhost`，
  `/v3/api-docs` 155 条路径与昨天一致；`study-common-core/security` 两个 jar 是 09-26 12:15、
  `target/classes/application-dev.yml` 与 src 逐字节一致（DeepSeek 生效），**都比进程旧** ⇒ 跑的是含 BF-023/024 修复的字节码）。
  dev watcher 已用不带变量的 `pnpm dev:weapp` 恢复；只读自检 `--only=17` 11 条绿（11.8s）。
  本机地址仍是 en1 `192.168.31.116`，`http://192.168.31.116:2097/v3/api-docs` 可达，`study-minio` 映射 `0.0.0.0:9001->9000` 且 health 200。
  **当前可扫的码是 `weapp/.e2e-shots/preview-qr6-A死图档.png`（10:16 出，约 10:41 过期）**：
  它是 `WEAPP_ASSET_BASE=http://192.168.31.116:59999` 的 RV-8 **档 A** 产物 —— 图片源站指向死端口、接口仍在 2097，
  所以手机上所有后端图必然失败（登录、答题、报告都正常），用来验图标兜底与"只给一次重试"，**全程不碰共享容器**。
  正常态那张（`preview-qr5.png`，09-26 22:36）按 25 分钟口径早已过期；要正常态请另出一张。
> **2026-09-28 起，真机这一轮的操作步骤与勾选位集中在 [真机回归清单.md](真机回归清单.md)**：起包/登录（含 Redis 预置验证码的确切写法）/「先确认登的是哪个账号」/七张检查卡（RV-11 BF-030 真机复跑、RV-12 BF-022 当天三块与掌握卡排版、RV-13 BF-029 文案、RV-14 BF-026 闸门与空池表现、RV-2 视频那一格、DEV-1 BF-016 的浏览器离线复测、RV-7 机型）以及跑完后必须做的三件事。下面的 RV 条目继续作为**结论台账**（谁在什么版本上得到什么结果），步骤不再往这里堆。
> 另注意：本机局域网 IP 已漂移 —— 09-26/27 各条记的是 en1 `192.168.31.116`，**2026-09-28 14:51 实测为 `192.168.31.235`**；旧预览码全部过期，重新 `pnpm build:weapp:device` 出码。

- [x] **RV-1 BF-009 真机是否复现（优先级最高，它决定责任层）** —— **2026-09-26 真机已验：不复现**
  - 前置：已登录；从「我的 → 学习报告」点一条带 action 的建议进知识点页（或直接课程详情点进知识点页），
    确认页面栈里该页是被 `navigateTo` 压进来的。
  - 操作：1. 在该知识点页点左上角返回；2. 再点任一会跳转的入口（建议条目/去练习）；3. 观察换页与提示。
  - 判据：**页面已经换了、却弹「跳转失败，请重试」**＝真机复现 ⇒ BF-009 不再能算「IDE/自动化工具链问题」，
    按 weapp 前端缺陷修（`run()` 的栈指纹守卫已挡一半，仍要修根因）。
    换页与提示都正常＝真机不复现 ⇒ 记为「仅开发者工具自动化环境下出现」，BF-009 的 P 级可下调，
    但**不得**据此关闭。
  - 备注：2026-09-24 已用零注入对照排除「我们自己的观测注入是充分条件」（干净会话挂满注入也不复现），
    必要条件是**会话状态**；本条要补的是真机侧那一半。
  - **真机结果（2026-09-26，用户执行）**：知识点页进出与返回都正常，**没有出现「跳转失败，请重试」**，BF-009 真机不复现。
    本轮还额外覆盖了两个入口（见 BF-009 的新证据行）：学习报告点「待提升知识点」、知识图谱点「立即学习」——
    这两处的 toast **没有栈指纹守卫**，真机也未误弹，说明风险是潜在而非必现。
    ⇒ 按本条判据走第二支：记为「仅开发者工具自动化环境下出现」，BF-009 的 P 级可下调，但**不关闭**；
    那两处缺守卫的入口另记在 BF-009 修复记录里，要不要补齐属未拍板的前端改动。
- [ ] **RV-2 真机 http 图片/视频能否显示（`AssetImage` 的 downloadFile 分支只在真机生效）** —— 2026-09-27 **图片与头像这半通过**，只剩「知识点视频」那一格未单独确认
  - **2026-09-27 结果**：在含图标兜底与文案改动的构建上，用户回报「正常了」——首页运营位、课程/内容封面、
    头像重传后显示都正常。前一天那次"满屏兜底"经查是**手机还挂着旧开发版**（换预览码要杀掉并移除小程序才换包），
    不是产品问题；手机浏览器能直接打开同一张图，也排除了网络路径。
    仍未确认的两点：① 知识点页的**视频**那一格；② 之前那张"文字被裁"的截图到底是哪个账号的头像 ——
    模拟器里测试号 `avatar` 为空（走灰人形），而真机日志里出现过两个学员号，**手机很可能登的不是测试号**（待确认，见 RV-5）。
  - 操作：分别在「开调试」与「不开调试」两种状态下看首页运营封面、课程头像、带图题目、知识点视频。
  - 判据：图裂/一直占位/视频黑屏即回归失败。
  - **本轮更正两处写法**：① 原先要求"分别在开调试与不开调试两种状态下看"在当前 dev 构建下做不到 ——
    `API_BASE` 是 `http://192.168.31.116:2097`，不在合法域名里，**不开调试连登录请求都过不去**，
    所以那一档只能退化成"看页面会不会白屏/死循环弹 toast"。两种状态对比的原始动机是给 https 正式域名准备的。
    ② 原清单里的「带图题目」**当前不成立**：题干与选项都是纯 `<Text>`（`ExerciseQuestion/index.tsx:58`、`:69`），
    全仓无 `RichText`/图片渲染通道，Milvus 275 道题里题干含 `<img>` 或 `http` 的为 0 条 ——
    要测这一格得先做"题目图片渲染"这个功能，不是回归项。
  - **真机结果（2026-09-26）**：首页运营封面、课程/内容封面等**均正常**（说明 `resolveAssetUrl` 的
    localhost→局域网 IP 改写与 `downloadFile` 兜底在真机成立）。**唯一异常是「我的」页头像：显示为空白**。
    先更正我上一版清单里的说法：头像**是有**占位兜底的（`my/index.tsx:178-185` 的 `avatar ? AssetImage : 灰底人形`，
    样式在 `index.scss:28-35`），所以"纯空白"意味着 **`avatar` 字段有值但图没加载出来**，不是缺兜底分支。
    - **直接原因是环境侧（本会话造成的）**：`application-dev.yml:65` 是 `external-host: ${EXTERNAL_HOST:36.99.116.26}`，
      默认值是别人旧网络的局域网 IP；本机现在只有 `127.0.0.1` / `192.168.31.116`，`36.99.116.26:9001` 实测不通。
      本会话 17:20 重启 dev 后端时照抄了旧进程命令、**漏了 `EXTERNAL_HOST=localhost`**（这条坑 `小程序联调差距分析.md`
      D1 验证段早写过），于是 `MinioService.getExternalFileUrl()`（`MinioService.java:431-434`）把头像拼成
      `http://36.99.116.26:9001/student-avatar/xxx` 存进库；`AssetImage` 只重写 `localhost`，死 IP 原样透传 → 必然加载失败。
      18:17 已带 `EXTERNAL_HOST=localhost` 重启（`api-smoke.sh` 16/16、类不匹配零新增），**待重传头像复测**。
      已按死 IP 存进去的历史行不会自愈，要么重传、要么改数据（改共享库数据未做）。
    - **顺带暴露一个真实产品缺口**（另立 BF-027）：图片加载失败时组件只渲染空 `src`，**既无占位也无提示**，
      于是"上传其实成功了"被用户读成"设置无效" —— 这次就是如此。
- [x] **RV-3 原生弹窗的视觉与取消行为（自动化里被拦截，从不真弹）** —— 2026-09-26 真机通过
  - 清单：「确定交卷吗」「本组还有未答题」「建议先学习知识点」「退出登录」四类 modal。
  - 判据：标题/正文/按钮文案完整不截断，取消键确实留在原页不产生提交；文案超长的情况（80 字正文）
    在小屏机型上不溢出。
  - **真机结果（2026-09-26）**：四类 modal 正常。BF-023 挂在 RV-3 的那半（退出登录的提示与收场）一并验过，无异常。
    未覆盖的是超长文案在小屏机型上的表现（本轮只有一台机器），RV-7 一并补。
- [x] **RV-4 BF-010 真机手指连点（修复后验守卫）**（模拟环境已实测：修复前连点三次推进三题，修复后同一走位只推进一题）—— **2026-09-26 真机通过，BF-010 据此关闭**
  - 操作：模块练习即时反馈下，答完一题用拇指快速连点底部「继续」2-3 次；再按正常节奏一题一题答完整组，看报告。
  - 判据：① 快速连点只推进**一**题、报告「已答 / 未答」两项与作答数一致（没被静默跳题）；② 正常答题节奏下**每次点击都有反应**——若出现"点一下没动、要点第二下"，说明 350ms 窗口在真机上偏长，把实测手感记回来再调，不要就地放宽断言；③ 若真机仍连跳多题，**只记差异、不定因**（触摸事件合并、渲染时序、`setData` 延迟都有可能）。
  - **真机结果（2026-09-26）**：①②③ 都按期望走 —— 连点不跳题、正常节奏每次都有反应（**没有**出现"要点第二下"，
    所以 350ms 取值不需要调）。⇒ BF-010 的"不关闭"三条理由里 ① 已消、② 前一轮已消，只剩 ③
    「非模块的即时反馈链路没有新增场景」—— 那是覆盖缺口而不是未验缺陷（同一入口、同一纯函数，且真机上该窗口未表现出问题），
    本条按**回归通过关闭**；③ 记在 weapp 侧缺口账上（`weapp/doc/test-cases.md` §4），不再当本条的挂账理由。
- [x] **RV-5 BF-011 双端顶替的真实收场** —— **2026-09-27 真机通过**：顶替全程静默、题面保留、组末直接出报告
  - **通过的那次怎么做到的**：先把两侧对齐成**同一个学员**（我这轮以设备侧账号起流，后端把这条流记成学员 33，
    与手机 14:27/14:41 留下的流同一学员；此前两次白跑就是因为我用的是测试号=学员 37）。
    手机进模块练习答 1 题后保持前台亮屏不碰 → Mac 侧 19:28:50 前后起一条真后端流（约 25s、答 5 题、收卷）
    → 手机侧被顶替。用户回报：**静默 + 出报告**。
  - 顺带说明为什么这次没踩 BF-030：`session_replaced` 的 `endReason` 是 `'normal'`，
    所以 `isStreamEndedAtLastQuestion` 成立、按钮直接写「查看报告」；**BF-030 只在 `endReason==='network'`
    （真断网/到寿）那条路上成立**，触发范围比登记时更窄。
  - 操作：手机上进入模块练习并答若干题，**不退出**；另用开发者工具或第二台设备以同账号再进一次模块练习
    （旧连接被顶替）；回到手机继续答完当前组并点「继续」。
  - 判据：手机永远停在「正在加载下一组题目」且没有任何交卷出口＝复现（本次练习产不出报告，
    优先级应从 P2 抬到 P1）；有出口或正常收卷＝把差异写回 BF-011。
  - **2026-09-26 首测不算数，原因要说清**：手机上看到的不是静默，而是 toast
    「网络中断，已加载题目可继续作答或提前交卷」，并且能继续作答。这条 toast 出自
    `exercise/index.tsx:154-161` 的 **SSE `onError` 分支**；而真正的顶替（`session_replaced`）按
    2026-08-28 的设计是**静默、不弹任何提示**（`小程序联调差距分析.md` D1③/D21 后续优化段：
    旧连接的全局 toast 会弹在当前前台页上造成误解，才从 `end` 拆出独立事件名）。
    最可能的过程是：用户切去操作 Mac 时手机进了后台 → 练习页 `useDidHide` 主动 `task.abort()`
    （`services/learn.ts:744`）→ 流以错误收场，于是**顶替还没发生，连接已经自己断了**。
  - **重测步骤（关键是让手机那条连接活着）**：把手机设成**不自动锁屏**，进模块练习答 1 题后
    **让手机保持前台亮屏放在一边不要碰**，再去 Mac 的开发者工具用同一账号进一次模块练习（顶掉手机那条流），
    然后回手机答完当前组点「继续」。期望：**全程不弹任何提示**、能收卷出本次报告；
    若弹「网络中断…」→ 说明顶替在真机上走的是 onError 而不是 `session_replaced`（那是另一条差异，要记进 BF-011）；
    若死等且无交卷入口 → 原现象复现，按 P1 抬。
  - **2026-09-27 第二次仍未触达，原因已查明**：Mac 侧 13:46:2x 起流（场景 10，35 条断言、24.9s），
    但用户在这之前**静置了一会儿**，手机那条流已经被"空闲被客户端请求超时切掉"这条路径踢死了 ——
    弹的还是「网络中断…」，而且用户当场反馈该 toast 一闪而过读不完（时长已改 3s，本体登记为 BF-028）。
    ⇒ 这条不怪手机也不怪顶替：**只要静置超过一分钟，就先撞上 BF-028**，顶替根本没机会发生。
    **第三次重测的改法**：进练习答 1 题后**立刻**叫我起流（不要等、不要静置），把"空闲窗口"从流程里去掉；
    或者先把 BF-028 的 `timeout` 改掉再测 —— 否则这条在真机上永远验不了。
  - **2026-09-27 找到前两次没触达的真正原因：两边不是同一个账号**。用户手机登的是**另一个号**（设备侧账号，
    号码按规矩不写进仓库），而我起流用的是测试号 `13800001111` —— 后端顶替的键是**学员 id**
    （`ModuleQuestionServiceImpl.java:85` 的 `emitterMap.get(studentId)`，与章节无关），
    所以**我的流永远顶不到手机那条**。这一条是我的方法错误，不是环境抖动：
    登记 RV-5 时我就该先确认两边账号一致，而不是先怀疑手机静置/切后台。
    顺带解释了两件旧事：① 模拟器里测试号 `avatar` 为空（走灰人形）、而手机上有头像 —— 本来就是两个账号；
    ② 今天后端日志里同时出现两个学员号在开模块流。
  - **能测通的两条路（待用户选）**：
    A. **手机改登测试号**：我把验证码直写 Redis（`bugfix` 环境段那条 `printf … | docker exec -i study-redis …` 的口子，
       不用真短信），手机用测试号登录后两边同账号。附带好处：之后手机上传的头像我在模拟器里也能查到，
       BF-027 的"成功路径"就能两侧对齐。代价：手机上看到的是测试号的数据（掌握度/错题本与用户号不同）。
    B. **我这边改用设备侧账号起流**：`STUDENT_MOBILE=<设备侧号>` 走一次真实登录 —— 但这会**覆盖该号在 Redis 里的会话**，
       等于把用户手机上那次登录踢下线，且练习数据会写进用户自己的账号。**不选这个就不做**。
    我倾向 **A**：不碰用户真实账号的会话和数据。
  - **2026-09-27 用户选了 B（用设备侧账号测）**，先更正我上一行写错的一件事：B **不会把手机踢下线** ——
    `TokenService.createToken` 只按 claims（token_type + mobile）签名、没有 `iat`/随机量，同一手机号重登必然拿到
    **同一个 token 字符串**，Redis 那个 key 只是续期。B 真正的代价是：练习数据会写进该账号，且我这边的模拟器会话会切过去。
  - **换号时踩到一个 harness 陷阱（值得单独修）**：`ensureLoggedIn` 只判"会话有没有效"，**不判"是谁"**
    （`login.mjs:247-252`，探测 200 就直接复用）。所以带着测试号的旧会话把 `STUDENT_MOBILE` 换成设备侧号，
    会**静默沿用测试号**，顶替照旧顶错人 —— 这和我前两次 RV-5 白跑是同一类错误（没验证身份就下结论）。
    本轮的绕法：先跑 guest 场景（01 会走 App 自己的「设置 → 退出登录」）再登录。
    **该修的地方**：`ensureLoggedIn` 复用会话前核一次身份（比对 `/student/current_info` 的学员标识与 `config.mobile`
    对应的学员），不匹配就当未登录重登 —— 属 harness 改动，未拍板前不动。
  - **不受影响、仍然算数的结论**：RV-2（图片与头像在设备侧账号上显示正常）、RV-6（不重复提交）、RV-9、RV-10
    都是账号无关的页面行为；BF-028 的真机验收也是在同一台设备上做的，换号不影响"到寿被切"这个现象的复现与修复。
- [x] **RV-6 切后台 / 弱网中途断流** —— 2026-09-27 两半都过（切后台：有出口；飞行模式：「已答」数与实际一致、不重复提交）。
  同一次走位顺带抓到 **BF-030**（断流后组末点「继续」掉回第 1 题而不是进报告），本条按"页面有出口、不重复提交"判通过，
  落点不一致的问题挂在 BF-030 上。
  - 操作：模块练习答到组中途 ①切后台 30s 再回来 ②开飞行模式 10s 再关。
  - 判据：页面必须有可用出口（继续作答或提前交卷），不留下"转圈且无提交入口"的死等；
    网络恢复后不重复提交同一题。
  - **2026-09-26 结果**：切后台回来后页面**有出口** —— toast「网络中断，已加载题目可继续作答或提前交卷」+ 可以继续作答，
    没有"转圈无提交入口"的死等 ⇒ 切后台这一半符合期望（顺带说明该 toast 在真机上确实会弹给用户，
    它同时也是 BF-011 里"顶替 vs 断流分不开"的成因，见上面 RV-5 的重测步骤）。
    **2026-09-27 飞行模式那半补测完成**：报告里「已答」数与实际作答数一致 ⇒ 恢复后没有重复提交，
    页面也有出口 ⇒ **RV-6 整条通过**。但同一次走位抓到一条新的：**断流后在组末点「继续」不但不进报告，
    还掉回第 1 题**（保存是成功的，报告要再点页脚一次），已登记 BF-030。
- [ ] **RV-7 机型与基础库差异** —— 2026-09-26 未测（用户当前只有一台设备/未安排）
  - 操作：iOS 与 Android 各一台（含一台小屏）；如可切换基础库版本，换一次版本重跑 RV-1。
  - 判据：记录 tabbar/状态栏遮挡、safe-area、字体渲染导致的按钮点不到；RV-1 若随基础库版本变化，
    就是 BF-009 定责的关键新线索。
- [x] **RV-8 BF-027 图片加载失败的兜底与一次重试（真机专属分支）** —— 2026-09-27 **档 A 真机通过**
  （死图源站预览码，图标/无文字/不被切/一次重试/用尽压暗全部符合期望）；只剩"恢复后点一次能拉出图"属档 B
  - **首测结论**：头像格里出现了兜底、不再是空白 ⇒ `downloadFile` 失败 → `failed` → 可点兜底这条链在真机成立；
    但整句文案在圆形格子里被圆角裁掉两端（详见 BF-027 的"真机首测"与"样式定稿"两行）⇒ 兜底定成**纯图标、不放字**。
  - 复看判据（新码）：失败时格子里是一个「取不到的图」小图标（框 + 日 + 山 + 斜杠），**没有任何文字**；
    圆里不被切、方形封面也一样；点一下图标会重拉一次，再失败就整块压暗并停住（不再自动重刷）。
  - 为什么必须真机：`downloadFile` 那条路径由 `isRealDevice`（`AssetImage/index.tsx:31`）把关，
    开发者工具里**整段代码不走**。样式那一半已经能在模拟器里看（见 BF-027 的探针行），真机只剩这条链路。
  - **档 A（不用动基础设施，先跑这个）**：我另出一张 `WEAPP_ASSET_BASE=http://192.168.31.116:59999` 的预览码
    —— 图片源站被指到死端口、接口仍在 2097，手机上所有后端图必然失败。你要看的：图标出现、点一次变暗、不再自己反复重拉。
  - **档 B（要验"恢复后点一次能拉出来"才需要）**：你停在首页或内容列表，我把 `study-minio` 停约 40 秒再启，
    你在兜底上点一次。这一档会短暂影响本机 dev 栈的图片读取（接口不受影响），所以要你单独点头。
  - 反向判据（就是缺陷）：仍然空白／一直转占位、图标被裁切、或一进页面就自己反复重拉打后端。
  - **2026-09-27 档 A 真机通过**（用户按清单回报）：死图源站的预览码（`qr10-A死图档.png`，12:35 出）上，
    首页运营位/「我的」头像圆/内容列表圆封面都渲染成**图标、无文字、不被圆角切**，点一次重拉、
    再失败整块压暗且没有自动反复重刷。⇒ 真机上 `isRealDevice` 那条 `downloadFile` 失败路径
    （非 200 / 抛错 → `failed` → 图标兜底 → 一次重试）**已在设备上成立**，BF-027 的页面那一半不再是空白。
    仍未覆盖的只剩"重试用尽后源站恢复、点一次能拉出图"（要档 B 停/起 MinIO 才造得出这个时序）。
  - **首测那张截图是哪一种失败还没对上**（历史死 IP 的旧行 / 重传后仍失败 / 点重试前的中间态，三种含义完全不同：
    第二种意味着 `localhost` 改写那条路真机没通，属新缺陷），要用户确认后才能定 RV-2 那一格。
- [x] **RV-9 BF-024 状态码提示改口在真机上的可见证据** —— 2026-09-27 真机通过（用户回报正常：整轮没再出现「网络异常（数字）」，未登录入口的提示也对）
  - 背景：非 2xx 原先一律叫「网络异常（状态码）」，现在 4xx 用后端写的中文话术（超 40 字退化成「请求失败（4xx）」）、
    5xx 用「服务暂时不可用（5xx）」；真后端路径下 5xx 与 4xx 都没法从 UI 里主动造，
    所以真机这一格要的是**正常走一轮不再冒出「网络异常（…）」**，而不是再造一个 4xx。
  - 操作：① 退出登录后（或全新安装后未登录）在首页/「我的」点需要登录的入口（收藏、错题本、学习报告）；
    ② 正常答完一组模块练习、看报告、回详情，全程留意 toast。
  - 判据：①弹「该功能需要登录后使用」并被引导到登录页（401 分支本轮一字未改，这条是"没被改坏"）；
    ②整轮**不应出现任何「网络异常（数字）」字样**；真撞出 4xx 就应看到后端那句中文（或「请求失败（4xx）」）。
    真看到「网络异常（…」＝回归，把页面与操作记回来。
  - 备注：4xx/401 两条分支在模拟环境已由 mock 探针验过 15 条
    （`--only=17 --probe=probes/bf023-bf024-page-endgame.mjs`），真机这格补的是"自然路径下没有误导文案"。
    已知残留：上传头像走的是 `Taro.uploadFile`（不经 `request()`），响应体不是 JSON 时仍会叫「网络异常（状态码）」
    （`services/user.ts:326`）—— 这一处本轮没动，别把它当成 RV-9 失败。
- [x] **RV-10 BF-009 本轮新加的两处导航守卫不挡正常路径** —— 2026-09-27 真机通过（两处各点两次都能正常换页，没误弹也没吞点击）
  - 背景：RV-1 测时「知识图谱 → 立即学习」和「报告页 → 待提升知识点」还是裸 `fail: () => toast`，
    真机没误弹只说明风险是潜在的；本轮两处接上了 `navigationLock` + `stackSnapshot`，要补的是**另一半**：守卫别把正常跳转挡坏。
  - 操作：① 知识图谱页点任一课程的「立即学习」，进知识点页后返回，**再点一次同一入口**；
    ② 学习报告页点「待提升知识点」条目（该卡本轮 AI 可用时才存在，没有就跳过并说明）。
  - 判据：两次都能正常换页、页面内容对得上；不弹「跳转失败，请重试」，也不出现"点了没反应"
    （守卫若在导航完成后不释放锁，第二次点同一入口就会被吞 —— 这是本条要抓的失败形态）。
  - 附加观察：若**返回上一层之后**才补弹一次「跳转失败，请重试」，那是迟到回调到达时栈指纹又回到了 `before`，
    属守卫没覆盖的新形态，要单独记进 BF-009（不是"误触"，别顺手归到 RV-1 的"不复现"里）。

我自己还没验完、但**不需要设备**的一条（别记在人工清单里丢）：

- [x] 用 `E2E_OBSERVE` 把 BF-009 的必要条件在「会话状态」与「注入的导航包装」之间彻底分开。
      **2026-09-27 跑完，结论：导航包装被排除为必要条件。** 开关本身早就在（`env.mjs` 读 `E2E_OBSERVE`
      子集、缺省全开、名字写错在进小程序前就抛；`installObservation(scope)` 按项装、`uninstall()` 整套撤；
      「关掉 `nav` 时 `wx.navigateTo` 保持原函数身份」由 `../weapp/tests/scripts/e2e/observe.test.ts` 钉住），
      所以这条不需要改代码，只欠两次全量 —— 已做，明细见上面 BF-009「定责实验 ②」。
      仍挂在 BF-009 名下的是"注入会不会加重它"（频次差异样本不够）与工具链/基础库/Taro 桥三层的进一步分离，
      那两层在本仓库之外，不再单列待办。
