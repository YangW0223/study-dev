# UI98 页签操作键盘与焦点

2026-10-29；Node24、Chrome、独立8911／8912不可变构建快照；API全拦截，0真实业务写入，未提交／部署。

- before.json：Shift+F10／菜单键均打不开页签操作菜单，2项失败。
- 当前：普通页签和收纳项支持Shift+F10／菜单键，聚焦首项；方向键循环、Home／End跳首尾，Esc关闭并回到入口，Tab收起并继续原浏览器导航。鼠标打开不夺焦点，无新增描边。
- 收纳项先关闭底层列表，再于visible-change后交接焦点；操作菜单定位在更多入口，Esc返回更多按钮。新鼠标操作使旧交接意图失效；不改关闭目标／收藏规则。
- after.json 2项、extra.json 4项、mouse.json 3项通过；构建production-open.json 2项、production.json 4项、production-mouse.json 3项通过，0页面异常；新增5条组件测试。check55文件／352条与构建通过。
- after-focus-first.json：定位后visibility未更新就聚焦失败，改等nextTick后且核对打开序号；extra-first／diagnostic：收纳列表焦点释放冲突，改显式交接；production-first：关闭动画未结束就判断行可见，改等待隐藏后4项通过。鼠标一次定位等待失败保留mouse-first，稳定源码后3项通过，原因未独立定位。

手工：Tab聚焦页签后Shift+F10（或菜单键）应打开并聚焦刷新；方向键／Home／End切换，Esc返回页签。菜单内Tab退出，不困住焦点。更多列表内聚焦一个页签后同样打开，底层列表收起，Esc返回更多入口。鼠标右键／定位／关闭目标保持。Mac可按键盘设置使用Fn+Shift+F10；实际键位及触屏仍待用户回归。
