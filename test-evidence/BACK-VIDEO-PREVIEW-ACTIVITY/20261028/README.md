# back 视频预览非活动页资源保护（2026-10-28）

UI 第 67 项、BF-131。before.json 复现缓存页离开销毁播放器后，props.url 更新的 watch 又重建隐藏 video。before-instance-fixture-failed.json 保留首次读取已失活模板 ref 的夹具错误，最终使用离页前实例引用复现。

after.json 四项通过：离页后 URL 更新不重建、隐藏重试不重建、返回本地 HLS 可播放且初始暂停／离页停止、已排队的 URL 更新不在离页后重建。使用本地合成 HLS，无生产视频或外部地址请求。

check.log：37 文件／260 条通过，新增 2 条嵌套 KeepAlive 组件回归；首版单测错误地对子组件使用仅限挂载根的 setProps，修正为真实缓存父页更新后通过。页面资源检查复用 usePageActivity，原播放器插件／HLS规则保持。真实生产媒体与 Safari 原生 HLS 待验。
