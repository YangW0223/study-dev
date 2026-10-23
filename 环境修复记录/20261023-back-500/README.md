# 2026-10-23 管理后台批量 500 本地修复记录

本次恢复用户报告的 3 个字典接口和通知未读计数，并处理日志中发现的视频上传任务查询及同类旧缓存。关联：BF-053、BF-054，联调 D50、D51；另登记 BF-055 / D52。

## 原因与处置

- Redis 中 18 条字典、7 条知识图谱/知识树缓存仍引用旧 `com.zongdiao.study.api` 类，当前包名已迁移。备份原始 DUMP、TTL、散列后逐条失效，由接口重新查询 MySQL 重建；保留现有登录会话、验证码与其他 key。再次扫描旧包名残留为 0。
- 本地 MySQL 缺少 `sys_notice_info`、`video_upload_task_info`、`video_upload_chunk_info`、`robot_chat_action`，以及 `video_info.knowledge_point_id`。依据当前 `study/sql/reconciliation/target-schema.json` 定向补齐，库表数 37→41，原 37 张表记录数逐表核验不变。
- 没有执行通用迁移脚本的历史数据回填、权限变更或 3 项学员字段定义修改，也未修改三端源码或接口契约。产品行为规则不变，学习笔记中模块职责/契约无需调整。

## 备份与恢复

使用 [study-db-backup 技能](../../.agents/skills/study-db-backup/SKILL.md) 完成三份备份，目录 `sql-backup/20261023-100551/`：

| 对象 | 大小/数量 |
| --- | --- |
| MySQL `study_system.full.20261023-100551.sql.gz` | 251545 字节，已校验 gzip 可完整解压 |
| Milvus `question_info.20261023-100551.jsonl.gz` | 2932830 字节，330 行，已校验 gzip 可完整解压 |
| MinIO `minio/` | 151 个文件，77447928 字节 |
| 旧派生缓存 `obsolete-cache/` | 25 份 DUMP；manifest 含原 key、TTL、SHA-256 |

完整恢复方法按上述技能执行；恢复 MySQL 会覆盖数据，只在明确需要回退时操作。缓存 DUMP 仅用于取证，不应恢复到当前包名的后端，否则会重新触发反序列化错误。本次没有执行恢复。

## 验证及边界

- [http-smoke.json](http-smoke.json)：73 次有效只读请求全部 HTTP 200 / code=0，覆盖 18 种字典、通知/任务计数和分页、视频/题目分页、课程导航、内容分页、管理列表、5 个课程代码图谱、4 门课程的两种知识树；含重复读缓存及后端 2097 直连。
- [diagnostic-probes.json](diagnostic-probes.json)：保留初轮 73 次诊断原始结果，包含 2 次缺必填参数的预期 400，以及管理员误调用学员 `/course/list` 的真实 500；前两项补全参数后成功，后一项登记 BF-055 / D52，不计入成功矩阵。back 实际使用 `/course/navs`，已验证成功。
- [additive-schema.sql](additive-schema.sql)：本次 5 项新增结构 SQL；仅适用于本次修复前状态，直接重复执行会因对象已存在失败。先核对实际结构再使用，不作为完整升级脚本。
- [repair-result.json](repair-result.json)：变更前后记录数、缓存清单和未执行的结构差异；[log-summary.json](log-summary.json) 为当天错误聚合，不含令牌或原始业务响应。

页面回归、上传/其他写入闭环尚未执行，BF-053/BF-054 保持“待回归”。没有源码变更，未运行 Maven/npm/pnpm 测试或代码检查，无需重启和生成 API。全量迁移及不同登录类型的后端修复仍分别由 D49～D52 跟踪。
