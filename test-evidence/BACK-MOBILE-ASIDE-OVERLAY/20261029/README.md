# 窄屏侧栏遮罩生命周期（UI114／BF-177）

2026-10-29，Node24、Chrome开发8911／不可变构建8912，内容管理受控夹具、全部业务API拦截，0真实业务写入。

- unit-before.log：4项有效失败，快速重开遮罩被旧任务移除、body其他类及弹窗锁被覆盖、卸载不清遮罩、1000px误用移动模式。
- before.json：原版3项有效失败，对应快速重开、body类覆盖、1000px边界；0页面异常。after.json修复后相同3项通过。
- extra.json：打开时锁滚动，切布局卸载后自己的遮罩／锁清除，其他body类保留，1项通过。
- production.json／production-extra.json：不可变构建对应3＋1项全部通过，快照散列见artifact-snapshot.json。
- back/src/layout/component/aside.vue：计算属性仅返回样式，遮罩副作用由post watch处理；每实例持有遮罩／300ms移除任务，重开取消并复原动画，卸载清理。使用自己专属body类，不再覆盖整个class或借用Element Plus弹窗锁。
- back/src/theme/app.scss为body.layout-aside-mobile-lock提供overflow:hidden。关闭后随原300ms退场完成移除自己的锁；其他模块类／弹窗锁保留。
- 窄屏统一为body.clientWidth<1000，与layout/index.vue一致；1000及以上采用桌面折叠。未改变菜单、权限或业务请求。
- 新增tests/layout/mobile-aside-overlay.spec.ts四项，另同跑悬停5项共9项通过；check.log完整65文件／411条通过，build.log构建通过。无夹具修正冒充产品修复。

手工待验：约390px连续开关菜单，再点击遮罩应关闭；开菜单后切布局／放宽窗口不残留遮罩或滚动锁；1000px检查桌面折叠。body类保留和精确计时由自动化覆盖，不要求人为写类或按300ms计时。本轮未提交、推送或部署，真实账号与触屏仍待用户回归。
