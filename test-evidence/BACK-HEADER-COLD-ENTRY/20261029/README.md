# UI96 顶部入口首次加载

2026-10-29；back 未提交改动；Node 24、Chrome、独立8911开发页／8912不可变dist.zip快照，API全拦截。无真实业务写入。

- 原版 before.json：搜索、个人中心、布局配置3项失败；前两项引用未就绪，设置首次打开意图丢失。模块延迟5秒。
- 修复：Search、PersonalDrawer同步随顶栏加载；Settings仍异步，App先设置themeConfig.isDrawer保存打开意图，保持原主题恢复生命周期。
- after.json 3项、theme-regression.json 3项、production.json 3项通过，0页面异常；自定义标题／主题色／深色／经典布局保留。check54文件／347条通过，构建通过。
- production-fixture-first.json保留初轮脚本失败：搜索候选展开时第一下Esc只收起候选，搜索层未关闭，遮挡后续设置入口。脚本明确两次Esc并等待搜索层隐藏后3项通过，未改搜索关闭规则。before-fixture-first／before-keyboard-first为早期定位脚本问题，最终基线以before.json为准。
- artifact-snapshot.json记录构建快照散列；serve-production.py启动时读取不可变资源，用户8888／2097未改。

手工：刷新后首次菜单搜索应可打开并搜索中文；关闭后首次个人中心应可打开和读取；刷新后首次布局配置应可打开，关闭重开正常。已有主题与布局偏好应保持。可禁用缓存限速后复核，完成后恢复。只查看／取消，无需保存账号或修改布局。真实账号／冷网待用户验收。
