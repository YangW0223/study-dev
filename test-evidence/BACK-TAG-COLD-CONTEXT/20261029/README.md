# UI97 页签右键菜单冷加载

2026-10-29，Node24、Chrome、独立8911开发页／8912不可变dist.zip快照，API全拦截；无真实业务写入，未提交／部署。

- before.json：延迟context-menu.vue模块5秒，首次右键内容管理页签无响应，1项失败，无页面异常。
- 修复：tags-view.vue将轻量Contextmenu同步随页签栏加载；入口出现后引用已建立。现有菜单外观、箭头／定位、收藏语义及操作规则保持。
- after.json冷模块1项、extra.json开发相邻3项、production.json构建3项通过；检查Esc／外部点击关闭、正常定位及箭头、500px收纳页签右键／关闭目标、当前页面不跳走。check54文件／347条和构建通过，0异常／0真实写入。
- extra-fixture-first.json的800px页签未溢出；extra-target-fixture／production-target-fixture误认内容管理必定收纳，实际收纳的是参数／消息。最终脚本按真实收纳项data-tag-id核对目标，未因此修改应用收纳逻辑。
- artifact-snapshot.json记录构建快照。用户8888／2097未动；真实账号／冷网待用户验收。

手工：刷新后第一次右键当前页签应出现菜单；Esc／点击页面可收起。打开足够多页面让“更多页签”出现，打开收纳列表，右键其中一项，应显示菜单且不越过窗口；点关闭，只移除对应页签。可禁用缓存／限速复核首次操作，完成后恢复，无需保存业务数据。

UI98追加鼠标回归曾与格式化同时运行，一次定位等待失败，原因未独立定位；后在源码稳定时用UI98/mouse.json复核3项通过。失败保留extra-ui98-overlap.json，extra.json同步最新3项鼠标通过结果（由UI98/mouse-final.json复核）；不把这次夹具时序不确定归为新应用缺陷。
