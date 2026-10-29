# 面包屑按真实菜单层级显示（UI116／BF-179）

2026-10-29；Node24、Chrome8911／不可变构建8912，实际菜单路由／组件，业务API全拦截，0真实业务写入。

- before.json三项有效失败：父URL /training、子 /course/content 时漏课程管理；父 /course 时当前内容管理出现两次；参数详情也漏父级。0页面异常。
- unit-before-corrected.log四项有效失败，另含无匹配时错误猜父级；首轮unit-before.log缺两个祖先测试路由，产生RouterLink告警，补齐测试路由后相同4项仍失败。
- src/router/menu-parent.ts增加findMenuTrail，findMenuRoot复用同一树查找；不改原节点、隐藏信息或实际路径。src/layout/nav-bars/breadcrumb/breadcrumb.vue按真实祖先＋当前页生成显示，当前页只一次，参数按现有模式匹配；未知页不猜前缀，首页／404保持单项。
- 当前页元信息使用副本，展示计算不再写菜单／路由meta；链接仍用RouterLink及原redirect/path，按路径提供稳定key。第115项窄屏按钮及宽度监听保留。back/AGENTS.md补充共用层级约定。
- 新增tests/layout/breadcrumb-trail.spec.ts四项。与原链接6项、开关3项、父级6项共19项定向通过；check.log完整67文件／418条通过，build.log构建通过。after.json与production.json相同3项全部通过，URL保留、隐藏详情不进入可见菜单。

手工待验：检查首页及现有层级菜单，面包屑父级符合真实菜单树、当前页仅一次；现有参数详情显示正确祖先，URL参数保持；父级普通／修饰点击沿原规则。无需创建新正式菜单／权限来模拟不同前缀，此边界已受控覆盖。没有真实参数入口则该分支记待验。本轮未提交、推送或部署，实际账号仍待用户验收。
