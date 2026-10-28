# BACK 锁屏立即显示（2026-10-28，UI79／BF-141）

用户反馈点击锁屏后空白约3秒。旧版App立即隐藏业务页，但锁屏异步模块加载后仍需等待第一个1秒tick；倒计时到1隐藏业务页时，也多等一个tick显示遮罩。

修复：App同步引入锁屏；组件同步监听与App相同的显隐条件，手动点击及倒计时到达立即显示，进入锁屏停止倒计时。图片未加载时也显示底色、时间、账号及入口。密码／鉴权、MBA背景与Enter／Esc规则保持。

- [before.mjs](before.mjs)与[before.json](before.json)：首次模块额外延迟1200ms，206个绘制帧业务页与锁屏同时不可见，最后空白采样约3415ms。复现的是受控慢加载条件，不声称用户设备时长相同。
- [after.mjs](after.mjs)与[after.json](after.json)：4项通过，冷模块在页面就绪前加载、慢壁纸不阻塞时钟和Enter／Esc、倒计时阈值无空帧、已有倒计时时手动锁屏立即显示。点击后首个绘制帧约3～14ms已显示遮罩，不能将此当作所有设备的性能保证。
- [regression-mba-lock-screen.json](regression-mba-lock-screen.json)：原10项回归通过，含取消旧校验、失败重试、成功恢复筛选与四档布局。
- [production.mjs](production.mjs)与[production.json](production.json)：将实际dist.zip临时只读提供于8912，2项通过，首次／再次锁屏首个绘制帧可见，Enter／Esc及模拟正确校验后筛选保留。全部API拦截，外部请求阻断；非GET请求拒绝，密码校验也为本地夹具，没有操作真实账号。临时8912服务验证后关闭，用户8888／2097服务未改。
- [check.log](check.log)：Node24，44文件／295条通过，新增3条分别验证首次渲染、倒计时到1、已有倒计时转手动；原测试辅助函数强制显示已移除，防止掩盖首次空白。[build.log](build.log)：构建通过。
- [慢壁纸时钟截图](wallpaper-pending-clock.png)已目视检查，时钟与入口清晰；[加载完成截图](wallpaper-loaded-clock.png)、[手动锁屏截图](manual-first-frame.png)保留。

夹具修正记录：[unit-before.log](unit-before.log)为旧版回归失败；首次修复后[check-first.log](check-first.log)中脱离DOM的jsdom样式缓存导致倒计时可见性断言仍失败，实际state和DOM已正确，最终将组件挂到document.body后通过。[after-fixture-first.json](after-fixture-first.json)中将CSS子请求误要求计数等于1、将PNG的JS导入也延迟，均为资源匹配夹具问题，已修正后取得最终4项通过。不通过放宽产品行为断言处理失败。

0真实业务写入、密码校验或修改。仍待用户在当前开发页面刷新后复核首次点击、重复锁屏与实际网络体验；本项尚未提交，未修改服务端或部署。
