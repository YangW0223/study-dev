# UI103 面包屑原生链接行为

2026-10-29；Node24、Mac Chrome、独立8911／8912不可变dist.zip，API全拦截，0真实业务写入，未提交／部署。

- before.json：Command+点击首页面包屑，原页面直接被导航走，1项失败。原@click.prevent无条件拦截浏览器链接行为。
- 修复：使用Vue Router的RouterLink替代手写a和点击方法；链接地址与redirect保持，普通点击／Enter继续前端路由跳转，修饰点击和中键保留浏览器行为。外观／可见布局保持，不新增描边。
- 新增6条组件集成测试：Meta／Ctrl／Shift／Alt／中键不拦默认行为或跳原页，普通点击正常；check56文件／362条与构建通过。
- after.json1项、extra.json3项及production.json3项通过；真实Command／中键均新开页且原页保持，普通点击／Enter保留同一document标记，无硬刷新，0页面异常／0真实业务写入。

手工：内容管理等页Command+点面包屑首页，Mac应新开浏览器标签，原页保持；Windows／Linux按系统用Ctrl。中键同样新开。普通点击或Tab聚焦后Enter仍在当前页切换，链接地址正确。经典／横向布局原本不展示面包屑，保持。实际浏览器设置和用户视觉待回归。
