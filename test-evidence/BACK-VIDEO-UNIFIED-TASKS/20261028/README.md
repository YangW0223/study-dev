# 视频统一持久任务（2026-10-28，UI82／BF-144／D56／E22）

用户明确允许修改后端后，整文件与分片都保存到video_upload_task_info；前端撤回UI81的临时本次历史，统一读取服务器任务，整页刷新后保留。无DDL、无旧记录回填，既有非空minio_upload_id列用空字符串表示single。single不创建分片行，不显示分片暂停；重新选择同一文件时从头上传，multipart继续支持断点恢复。

## 代码验证

- [backend-targeted.log](backend-targeted.log)：初次17条定向通过；新增10条VideoUploadTaskPersistenceTest覆盖single初始化／字段／无分片行、恢复会话、处理状态、失败、归属／指纹、取消、模式映射及multipart保持。
- [backend-tests.log](backend-tests.log)：最终全量402条通过，包含以MinIO受检异常模拟真实缺对象的修复回归。
- [back-check.log](back-check.log)：46文件／312条通过。原临时历史相关测试已被统一服务器记录、模式操作、进度与立即刷新场景替代，不以总条数增减代替验证质量。
- [openapi-fields.json](openapi-fields.json)：分页VideoUploadTaskVo新增uploadMode；恢复VideoUploadRestoreVo新增minFileUploadUrl。接口路径／鉴权不变。
- weapp按工作区规则直连新后端执行[gen:api](weapp-gen-api.log)，更新api-docs快照与生成类型；[lint](weapp-lint.log)、[typecheck](weapp-typecheck.log)、[75文件／1043条测试](weapp-test.log)通过。小程序只播放成品，不消费管理端上传任务，业务页面及播放接口未改。

## 真实HTTP／存储验证

[http-live.py](http-live.py)与[http-live.json](http-live.json)：6项通过，真实dev2097、MySQL、MinIO、ffprobe／ffmpeg、HLS播放清单和分片读取，无mock上传接口。

1. single初始化即出现uploading记录，完成后completed／1/1，视频ID和HLS／TS均可读；single暂停拒绝。
2. single取消持久化，另一临时身份不能取消或分页读取本身份记录。
3. 上传对象不存在时complete失败，任务为failed且可继续查询。
4. single恢复返回整文件URL、同一任务ID，从头上传后完成，错误指纹拒绝。
5. 至少32MB合成原片验证multipart暂停／恢复／PUT／分片上报／完成，原行为保持。
6. 后端重启后已完成／取消记录仍可查，最终无进行中计数，single没有分片行。

首次真实缺对象检查暴露旧代码只捕获RuntimeException、漏掉MinIO受检异常，状态仍uploading；[http-first-attempt.json](http-first-attempt.json)保留。已修复异常和失败清理边界，使用同一条任务重试后failed正确，不用新任务覆盖原失败；最初两项成功记录在重启后仍保留。

## 真实浏览器验证

[browser-live.mjs](browser-live.mjs)实际视频管理页面点击新增，使用合成AVC/AAC原片，上传相关API直连真实后端、PUT直连MinIO；只将登录资料／菜单等UI启动数据隔离为夹具。使用[临时身份生成源码](StudyVideoFixtureAuth.java)建立两个独立、短TTL的合成缓存身份，没有创建或修改真实账号／角色，不将此当作真实登录／角色授权回归。令牌／签名密钥／序列化身份及预签名URL只在仓库外临时文件中，没有归档。

- [首次浏览器结果](browser-live.json)的上传、整页刷新、手机检查通过；筛选断言在旧行尚未替换时立即计数而失败。
- [只读复核脚本](browser-filter-readonly.mjs)等待服务器筛选结果，不再上传；[结果](browser-filter-readonly.json)确认服务端返回1条且重置恢复6条。
- [最终合并结果](browser-final.json)保留来源：4项通过、无页面异常；真实浏览器共2次写接口调用（init／complete）、1次MinIO PUT。通用旧browserSuite控制台把写入数固定打印0，**真实计数以最终JSON的actualBusinessWrites／realUploadCount为准**，本轮不能称“0真实写入”。
- [桌面完成](unified-completed-desktop.png)、[整页刷新后](unified-after-reload.png)、[筛选重置](unified-filter-reset-desktop.png)、[手机深色](unified-mobile-dark.png)已目视检查。

## 环境与边界

本次真实验证新增6条专用任务、4个未发布测试视频，使用唯一名称与独立合成身份，保留追溯；没有删除用户记录、修改表结构或补造旧历史。临时缓存身份有TTL并在验证结束清理，未覆盖用户会话。既有小文件因历史未落库不自动补录；新上传才按新规则保存。

后端按仓库外dev.env固定TOKEN_SECRET启动，没有生成／修改密钥；发现重启前进程与文件密钥不一致，旧JWT验签失败，实际用户需要重新登录一次。随后再次重启，新测试会话仍有效。密钥及旧令牌没有写入证据。前端学习笔记及产品规则、D56／E22同步，用户实际账号的最后验收仍待执行；本批尚未提交或部署。
