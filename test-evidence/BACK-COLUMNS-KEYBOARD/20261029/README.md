# UI105 分栏一级菜单标题与键盘

2026-10-29；Node24、Chrome，独立8911／8912不可变构建快照，业务API全拦截，0真实业务写入，未提交／部署。

- 有效before.json在上一项UI104不可变构建中复现2项：标题使用opaque路由名，内部入口没有键盘按钮；baseline-artifact-snapshot.json记录旧构建散列。原先按routes根数组找索引误把嵌套路线索引当可见项，保留before／after-selector-first；最终按真实title双版本定位核对。
- 当前：内部项使用原生button，外链使用原生a，Tab可达，Enter／空格走浏览器标准，不重复绑定；方向键／Home／End只移焦点。完整title／aria-label优先meta.title，视觉仍纵排4字／横排3字，路由name不改。原指示条、点击路由和悬停预载保持，无额外描边。
- 分栏外链复用UI104共用逻辑，普通打开保留提示页和一次开窗，修饰事件不切当前页。真实外部网站可达性仍待用户验证，自动化只观察应用事件后阻止真实外部导航。
- 新增4条组件集成测试；check58文件／377条、构建通过。after.json2项、extra.json4项及production-basic.json2项／production.json4项通过；Tab／方向、原生Space／Enter不硬刷新、外链、横排深色尺寸全部覆盖，0页面异常，截图目视检查。
- extra-geometry-first误将外层70px含边框宽度与69px内容行严格相等；实际按钮与原行同宽69、高50，按行几何核对通过，没有为脚本改应用宽度。

手工：分栏布局最左一级菜单可Tab进入，方向键／Home／End移焦点但不跳页；按钮Enter／空格切页，外链Enter一次打开并保留原提示页，Command／Ctrl沿原生行为。标题应为菜单中文名称，短标题截断时悬停显示完整标题。分别检查纵排／横排与深色，不加描边；客户Logo不变。实际设备与外部目标待验收。
