# BACK 上传角标轮询生命周期（2026-10-29，UI87／BF-150）

- [unit-before.log](unit-before.log)：真实VideoUploadFloat普通挂载一次通过，同步KeepAlive父组件同时触发mounted／activated时重复两次，缓存用例失败。
- 修复将已有timer判断放到初读前；[check.log](check.log)Node24全量53文件／345条通过，2条组件回归覆盖首次、60秒周期、卸载停止、缓存离页停止和返回恢复。
- [before.json](before.json)和[after.json](after.json)：实际动态路由首次／返回两项本来都为一次，修复后保持；不将正常路由误记为故障复现。临时route使用真实视频页面，仅内存注册，不改服务端菜单或默认缓存策略。

独立8911、所有API拦截，0真实业务写入／页面异常。没有改变60秒间隔、任务操作后的计数刷新、接口或上传流程。真实账号缓存配置待用户回归，未提交／部署。
