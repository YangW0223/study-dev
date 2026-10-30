# BF-057 历史尝试与回滚记录

**当前状态：本功能已全部回滚、暂缓修复。历史通过记录不代表当前 bug 已修复。**

问题原因、复现步骤、期望规则及后续建议见 [错题本自动移出问题与修改建议](../../../../docs/联调与缺口/错题本自动移出问题与修改建议.md)，问题池 BF-057、联调 D53/E20 均保持未完成。

## 目前生效的状态

- study/weapp 本次代码修改通过定向 Git 恢复，新增文件已移除；保留当前 HEAD 的其他功能。
- 已移除新增成员表、重试字段及索引，恢复原有 41 张表。只删除本任务合成学员 45、4 条答题、4 条知识点关联、5 条订正及其 Redis 缓存；其他用户逐表计数不变，未整库恢复或回拨自增序列。
- 后端已 clean install 并恢复旧实现，OpenAPI 不含新增 requestId；weapp 已直连重新生成 API，内容与回滚 Git 基线一致，开发产物不再包含撤回的订正逻辑。
- 回滚后后端 392 项、前端 75 文件/1043 项、lint、typecheck 通过；公开查询和鉴权只读检查通过。按用户要求未再执行 E2E，页面待用户验证。

## 文件分类

- `before.json`：原始问题真实 HTTP 复现。
- `after.json`、`migration.json`、无 rollback 前缀的检查日志：已撤回版本的历史验证结果。
- `rollback.sql` / `rollback.json` / `rollback-smoke.json`：本次精确回滚动作与核对结果。SQL 仅限已核实的专用测试数据，不要在其他环境直接执行。
- `rollback-*.log`：恢复旧代码后的构建、测试与 API 生成记录。
- `withdrawn-implementation/`：study/weapp 源文件快照、tracked patch 和基线 HEAD/文件散列；供后续参考，不属于当前部署。
- `e2e/` / `e2e-preflight.log`：历史尝试只到查询校准失败，未执行业务场景，不构成页面通过证据。
- `flow.py`：历史复现脚本；其私有临时夹具已删除，测试账号也已清理，不能拿它作当前修复验收。

## 备份

- 迁移前完整备份：`study-dev/sql-backup/20261024-213436/`。
- 回滚前完整备份：`study-dev/sql-backup/20261024-221406/`。

两份均覆盖 MySQL、Milvus（330 题）和 MinIO（184 文件，约 77.9 MB）。本次回滚没有改 Milvus 或 MinIO。恢复方法见工作区 study-db-backup 技能；恢复 MySQL 会覆盖当时之后的数据，本次没有执行整库恢复。

日志只定点脱敏测试手机号、JWT 与随机 security password，保留真实断言和结果。
