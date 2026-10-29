# BACK 新增章准备意图（2026-10-29，UI88／BF-151）

独立8911实际知识管理页面，所有API拦截，0真实业务写入。

- [before.json](before.json)：真实课程菜单连续新增，第二次先返回、填写章名称、第一次后返回，草稿被清空。[before-fixture-first.json](before-fixture-first.json)误选radio不能fill，仅为夹具失败，不作为产品基线。
- [after.json](after.json)：相同次序草稿保留。[extra.json](extra.json)：切课再回、切页再回、切图谱再回3项通过，不迟到打开旧表单。
- [unit-before.log](unit-before.log)：2条实际父组件回归旧版均失败；首次替身表格缺少close方法产生过夹具异常，已补齐接口后再执行本有效基线。
- [check.log](check.log)：Node24全量54文件／347条通过。

在父级知识页面将新增章准备绑定意图序号，后续编辑／导航使旧意图失效；子目录既有读取保护不变。没有改API、权限、保存字段或默认缓存范围；没有声称撤回已发送读取。

真实慢网络体验待用户回归，未提交／部署。
