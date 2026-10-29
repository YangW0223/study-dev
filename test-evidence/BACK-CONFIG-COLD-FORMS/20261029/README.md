# BACK 配置模块冷加载（2026-10-29，UI94／BF-157）

- [before.json](before.json)：配置导航／配置项／配置字典新增3项冷模块引用失败。[nested-before.json](nested-before.json)：首次选择字典工作区open、首次新增字典项openDialog未就绪两项。
- [after.json](after.json)与[nested-after.json](nested-after.json)：相同5项通过，0异常。
- [production.json](production.json)：实际不可变dist.zip快照5项通过，明确验证当前configDictId=A的字典项读取；首次新增全部只打开／取消，所有请求为GET。
- [check.log](check.log)：Node24全量54文件／347条通过；[build.log](build.log)：构建通过。
- [serve-production.py](serve-production.py)顺序解压后以内存不可变资源服务，[artifact-snapshot.json](artifact-snapshot.json)记录实际产物散列，避免运行期间读共享ZIP。

原上下文、查询、分页、保存和权限保持，无后端／接口／D/E变化。普通字典页已有的独立布局专项改动未由本项改写。独立8911与临时8912、API全部拦截，0真实业务写入；真实冷网待用户回归，未提交／部署。
