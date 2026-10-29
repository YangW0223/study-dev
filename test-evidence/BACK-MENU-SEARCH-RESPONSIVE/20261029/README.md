# UI99 菜单搜索响应式与再次取消

2026-10-29；Node24、Chrome、独立8911／8912不可变dist.zip快照；API全拦截，无真实业务写入，未提交／部署。

- before.json：390px首次搜索输入不可见；diagnostic日志测得输入、autocomplete和绝对定位footer均0宽。旧手机80%规则基于无宽度footer计算，是实际根因。
- 修复：输入移到普通Dialog正文，统一最大560px、两侧16px边距，上部布局；移除旧80%覆盖；候选列表限制视口高度，长名称省略且保留完整title。局部popper样式兼容Teleport，不影响其他输入或列表。
- 回归中进一步复现：选中路由可正常关闭，但再次打开后连按Esc仍不关闭（escape-diagnostic与matrix-escape-before）。搜索层补冒泡Esc关闭，保留第一下Esc收候选、第二下关搜索的顺序；新增1条取消事件测试。
- after.json 1项、matrix.json 6项、production.json 6项通过；覆盖360／390手机、1440桌面、640x320横屏、深色、长标题、按路径选择跳转、重开清空及Esc关闭。check55文件／353条与构建通过，0异常／0真实业务写入，截图已目视检查。
- matrix-first误量整层遮罩而非内层Dialog并发现真实Teleport样式未生效，分别修脚本和样式；matrix-close-first等保留真实重开Esc失败。selection-diagnostic证实选中跳转后state=false且遮罩display:none，不误记为选择不关闭。

手工：窄窗口打开顶部菜单搜索，应完整显示输入；输入中文／路由路径，候选可读、长名称省略、列表不出屏；选择后跳转并关闭。重新打开关键词为空；候选显示时Esc先收候选，再按Esc关闭。桌面、深色及横屏同样可操作，不需保存业务数据；真实设备键盘与视觉仍待用户验收。
