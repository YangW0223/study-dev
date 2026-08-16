---
name: study-db-backup
description: 备份 study 后端的数据库（MySQL study_system + Milvus 题库）到 study-dev/sql-backup/，并说明恢复/导入方法
whenToUse: 当用户要求备份 study 后端数据库、导出数据库快照、或询问数据库如何恢复/导入时
---

# study 数据库备份与恢复

study 后端的数据分两部分，**备份缺一不可**：

| 数据 | 存储 | 备份方式 |
| --- | --- | --- |
| 业务数据（用户、做题记录、菜单等 30 张表） | MySQL 容器 `study-mysql`，库 `study_system` | `${KIMI_SKILL_DIR}/backup-mysql.sh` |
| 题目数据 | Milvus（`localhost:19530`，库 `question`，集合 `question_info`），**不在 MySQL** | `${KIMI_SKILL_DIR}/export-milvus.py` |

备份产物统一输出到 `study-dev/sql-backup/`（当前项目下），文件名带时间戳，可多次执行互不覆盖。

## 执行备份

```bash
# 1. MySQL（必做）
bash ${KIMI_SKILL_DIR}/backup-mysql.sh

# 2. Milvus 题库（必做，MySQL 备份不含题目）
#    需要装有 pymilvus 的 python 环境；本机可用 /tmp/xlsxenv/bin/python（若存在）
python3 ${KIMI_SKILL_DIR}/export-milvus.py
```

执行后确认两个文件都生成且大小非 0，并向用户报告文件路径和大小。若 Milvus 或容器未运行，如实报告失败原因，不要跳过不提示。

## 恢复 / 导入方法

### MySQL

```bash
# full 备份含 CREATE DATABASE，空库直接导（注意 docker exec 用 -i 不要加 -t）
zcat sql-backup/study_system.full.<时间戳>.sql.gz | docker exec -i study-mysql mysql -uroot -pR7czTnCHYmpoe36x
```

`../study/sql/` 下还有原维护者留下的三份初始备份（full/schema/data），全新搭建环境时导那份，见 `../study/docs/环境搭建.md` 第三节。

### Milvus 题库

前提：`question` 库和 `question_info` 集合已建好并 load（初始化步骤见 `../study/docs/环境搭建.md` 的「初始化 Milvus 题库」）。恢复即把 jsonl 逐行插回：

```python
import gzip, json
from pymilvus import MilvusClient

client = MilvusClient(uri="http://localhost:19530", db_name="question")
with gzip.open("sql-backup/question_info.<时间戳>.jsonl.gz", "rt", encoding="utf-8") as f:
    batch = [json.loads(line) for line in f]
for i in range(0, len(batch), 1000):
    client.insert("question_info", batch[i:i + 1000])
client.flush("question_info")
```

注意：恢复前若集合里已有数据，需先按主键删除或重建集合，否则会产生重复题目。

日常新增题目的正式途径是管理后台「题目导入」（Excel → Milvus），不是本备份流程，详见 `../study/docs/环境搭建.md` 的「导入题目（Excel → Milvus）」。

## 环境事实（本地开发环境）

- MySQL：容器 `study-mysql`，root 密码 `R7czTnCHYmpoe36x`，本机端口 3307 → 容器 3306
- Milvus：单机版 v2.5.7，本机端口 19530；中间件整体由 `../study/docker-compose.yml` 管理（`docker compose up -d` 启动）
