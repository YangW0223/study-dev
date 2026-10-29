# BACK 题库／内容／视频首次表单（2026-10-29，UI95／BF-158）

- [before.json](before.json)：延迟外层form／upload模块5秒，3个首次新增均不打开并有openDialog引用未就绪。
- [after.json](after.json)：相同条件3项通过，0异常。
- [production-final.json](production-final.json)：不可变dist.zip3项通过，首次打开前未请求vue-mathjax编辑器或视频预览播放器，打开／Esc关闭原表单；请求均为GET，未保存或上传。
- [check.log](check.log)：Node24全量54文件／347条通过；[build.log](build.log)：构建通过。[artifact-snapshot.json](artifact-snapshot.json)记录产物散列。

初次生产脚本假设题库标题带通用list-page-header class，实际为question-page-header内h1；[production-heading-first.json](production-heading-first.json)捕获DOM证明页面、数据和权限均已正常，未发生预想的页面空白。最终[production-final.mjs](production-final.mjs)按真实可访问标题名称等待就绪，3项通过。旧production／production-first失败保留，不把定位错误当产品故障或改动应用布局。

只改3个外层表单导入，内部公式编辑器／播放器仍异步；字段、会话、保存和上传契约不变。开发8911和临时8912、API全拦截，0真实业务写入。真实冷网待用户回归，未提交／部署。
