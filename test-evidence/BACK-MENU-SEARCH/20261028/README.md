# BACK 菜单搜索（2026-10-28，UI78／BF-140）

实际Vue页面在8911运行，API全部拦截，0真实业务写入。没有更改后端菜单或权限。

- [before.json](before.json)：中文标题搜不到、重开仍用旧候选均复现；360px原输入框布局通过，不按臆测改布局。[unit-before.log](unit-before.log)新增2条实际组件回归在旧版均失败。
- [after.json](after.json)：5项通过，中文标题、最新候选、空格／大小写与键盘选择、删除及隐藏候选排除、360px布局。[脚本](after.mjs)。
- [check.log](check.log)：Node24全量44文件／292条通过；2条新增回归覆盖标题／路径／名称／空白、重开新增／删除／隐藏／空候选。

修复位于back/src/layout/nav-bars/breadcrumb/search.vue；只改本地候选刷新与过滤，原外链／redirect／路径跳转保持。真实账号菜单更新及其他浏览器待回归，未获用户验收，未提交本批修改。
