# 客户标识区键盘与响应式状态（UI117／BF-180）

2026-10-29，Node24、Chrome8911／不可变构建8912，业务API全拦截、0真实业务写入。

原版组件2失败／1通过：标识区为可点击div而非原生按钮，跨断点时仅读取非响应式body宽度，菜单标记不变则保留错误标题。横向布局为静态标识的正向对照通过。before.json两项有效失败。

当前Logo的可操作布局使用同一个原生button，Enter／空格由浏览器处理，展开／收起保留焦点；横向布局保持静态div。标识区与面包屑共用hooks/sidebar-state.ts，监听实际body宽度、计算菜单展开含义，卸载释放。完整标题／小图标跨断点同步，客户图片与favicon使用同一SVG，未调整偏好保存规则。

assets-unchanged.json逐字比对logo-mini.svg及index.html与HEAD相同；未更改客户SVG或favicon入口。新增logo-control.spec.ts三项，定向相邻16项通过；check.log完整68文件／421条通过，build.log通过；after.json与production.json各2项通过，含原生键盘、焦点、原图与favicon一致、跨断点，0页面异常／真实写入。AGENTS.md补共用状态约定。

手工待验：桌面Tab到左上品牌区，Enter／空格应各操作一次且焦点保留；折叠后原客户图标与浏览器图标一致。390px打开菜单再放宽窗口，完整标题与小图标按实际布局同步；横向布局不增加无效按钮。无需重验其他已通过页面。本轮未提交、推送或部署，实际账号与触屏待用户回归。
