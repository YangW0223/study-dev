# 同名字典并发读取合并（UI112／BF-175）

2026-10-29，Node24，开发8911与独立不可变构建8912，全部业务请求拦截，0真实写入。

- 内容管理列表和静态表单同时挂载，原版对content_type各发一次GET。`baseline-corrected.json`：并发数量2的有效失败，双方选项显示的正向对照通过；原构建散列保存在baseline-artifact-snapshot.json。
- `before.json`的数量复现有效，第二项因Element Plus选择器使用placeholder未命中而失败，属于脚本问题；更正为实际select控件后，旧构建正向对照通过。
- 单测首轮失败重试替身只提供一次Promise，额外调用得到undefined，保留unit-before.log；更正为所有原始并发调用均获得同一Promise后，unit-before-corrected.log有效基线3失败／1通过。
- src/hooks/dict.ts按Pinia字典store隔离在途Map，同名字典共享读取，不同字典仍并行；成功沿用原字段映射及缓存，失败释放在途记录供下一次调用重试。未新增接口、缓存存储或改变默认页面缓存范围。
- tests/hooks/dict-read.spec.ts新增4项，覆盖并发双方、字段与缓存、失败再调用、不同类型、有效空数组、不同Pinia实例隔离。最终check-final.log：63文件／401条通过，build.log构建通过。
- after.json及production.json各2项通过：每页同名字典GET为1，列表／新增表单均获得完整选项，打开表单不重新读取；0页面异常／真实业务写入。
- 手工：刷新内容管理，网络筛选sys_dict_item/label/content_type应仅一次；列表筛选与新增表单类型选项都完整。无需保存、清空站点数据或重复已验收业务写入。

本轮未提交、推送或部署；实际账号与网络待用户回归。源码与证据不能代替用户验收。
