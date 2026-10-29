# BACK 视频上传角标顺序（2026-10-29，UI86／BF-149）

独立8911实际视频页面，所有API拦截，0真实上传／写入。

- [before.json](before.json)：原普通首次进入一次读取通过，旧0覆盖新3、旧5覆盖新0两项复现。[unit-before.log](unit-before.log)：新store回归3失败／实例隔离通过。
- [after.json](after.json)：3项通过，原首次读取保持，两种乱序只显示最新计数，检查真实浮层DOM数字及无数字状态。
- [check.log](check.log)：Node24全量52文件／343条通过；4条新增回归覆盖乱序两种方向、最新失败保留及后续恢复、多个Pinia实例互不干扰。

仅在video-upload store增加实例内请求版本，不改变接口、状态口径、上传方式或60秒轮询策略。没有更改study／weapp，无新增D/E缺口。

真实账号并发网络体验待回归，未提交／部署。
