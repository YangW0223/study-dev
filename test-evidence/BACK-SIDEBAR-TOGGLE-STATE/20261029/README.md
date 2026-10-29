# 侧栏开关实际展开状态（UI115／BF-178）

2026-10-29；Node24、Chrome8911／不可变构建8912，内容管理受控夹具，全API拦截，0真实业务写入。

- 窄屏isCollapse=true表示弹出菜单打开，桌面则表示收起。原按钮统一按桌面含义显示，导致窄屏名称／title／图标／aria-expanded与实际状态相反。
- before.json：窄屏初始状态及跨断点两项有效失败。unit-before-corrected.log：2失败／1通过，桌面折叠正向对照通过。
- 首轮unit-before.log按组件名替身未命中真实SVG组件，桌面图标断言失败属于夹具；改按模块路径替身后，桌面原版通过，只将正确基线的两项算产品问题。
- back/src/layout/nav-bars/breadcrumb/breadcrumb.vue依据body.clientWidth<1000与isCollapse计算实际展开状态，名称／title与图标描述下一步操作，aria-expanded描述当前状态。窗口变化同步宽度，卸载移除监听。
- 原点击／本地偏好保存沿用，仍为原生button，不额外绑定Enter／空格，不改菜单和权限。
- 新增tests/layout/sidebar-toggle.spec.ts三项；check.log完整66文件／414条通过，build.log构建通过。after.json及production.json各2项通过，覆盖390px的键盘打开／遮罩关闭、桌面开关及390／1000断点，无页面异常／真实业务写入。

手工待验：窄屏关闭时按钮提示展开侧栏，打开后提示收起侧栏且图标对应收起；Enter／空格只操作一次，点击遮罩关闭后恢复提示。放宽至1000px及以上，沿桌面正常折叠语义。无需保存数据或重验已通过的其他页面。本轮未提交、推送或部署，实际账号与触屏仍待用户回归。
