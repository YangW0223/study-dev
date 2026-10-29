# BACK 消息只读详情冷加载（2026-10-29，UI93／BF-156）

- [before.json](before.json)：消息内容／模板详情模块延迟5秒，首次点击不打开，各有openDialog引用错误。
- [after.json](after.json)：开发页面同样条件2项通过，0异常。
- [production.json](production.json)：实际dist.zip2项通过，每种详情首次打开、关闭再切换A／B行，快照不串字段，所有API均为GET。
- [check.log](check.log)：Node24全量54文件／347条通过；[build.log](build.log)：构建通过。

两个轻量详情同步随页面加载。原字段可见性、快照、权限和抽屉布局保持，没有打印或保存真实模板密钥；浏览器使用的均为合成夹具数据。

首轮[production-fixture-first.json](production-fixture-first.json)标题等待超时与原临时ZIP服务zlib解压错误同时出现，详见[fixture-notes.txt](fixture-notes.txt)。[serve-production.py](serve-production.py)现于启动时顺序解压为不可变内存资源，所有HTTP响应标注同一快照散列，[artifact-snapshot.json](artifact-snapshot.json)记录来源和SHA256；并发请求不再读取共享ZIP。未据此改应用权限或业务逻辑。

独立8911与临时8912，全部API拦截，0真实业务写入。实际冷网络待用户回归，未提交／部署。
