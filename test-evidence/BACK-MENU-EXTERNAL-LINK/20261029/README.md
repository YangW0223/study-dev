# UI104 三类菜单外链与键盘

2026-10-29；Node24、Chrome、独立8911／8912不可变dist.zip，业务API全拦截，0真实业务写入，未提交／部署。

- before.json：纵向外链无href、菜单项Enter不打开，2项失败。
- 当前：vertical／horizontal／sub-item共用合法href与打开逻辑；普通打开保留原提示页并开一次窗口，修饰点击保留原生默认且不切当前页。菜单项自身Enter／空格用共用捕获处理触发一次点击，长按不重复；子链接不二次激活，普通内部项／iframe不额外开外链。
- after.json2项、extra.json3组及production.json3组通过；三组均含菜单项Enter、聚焦链接Enter、普通标签点击、修饰事件默认行为、原提示页和内部菜单空格跳转，0页面异常。新增11条行为测试，check57文件／373条及构建通过。
- 早期只接click后纵向／递归键盘仍失败，保留after-click-first／extra-click-first，后补共用键盘激活。check-fixture-first为使用当前Vitest不支持的matcher，改成次数＋参数断言后通过。extra-animation-first为返回后菜单收起动画尚未结束，明确等待后复核。
- 外部.invalid目标首轮原生新页得到Chrome DNS错误，保留extra-external-fixture-first；最终通过后注册的观察监听在应用处理之后记录defaultPrevented，再阻止真实外部导航，以证明应用保留默认行为且不误跳原页。未把该事件验证写成外部网站实际可达；正常开窗由window.open替身核对一次，真实目标及浏览器弹窗设置待用户回归。

手工：使用现有纵向／横向／多级外链菜单，聚焦菜单项按Enter／空格或聚焦链接按Enter，应打开一次并保留现有提示页；普通点击同样一次。Command／Ctrl点击文字链接应沿浏览器行为打开，原页保持；内部菜单键盘跳转不弹外链。若当前账号无外链，保留待实际菜单验收，不新增正式配置。分栏模式最左侧一级栏使用独立组件，不属于本项三个组件。
