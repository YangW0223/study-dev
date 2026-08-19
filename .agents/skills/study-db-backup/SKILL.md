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

备份产物统一输出到 `study-dev/sql-backup/<时间戳>/`（当前项目下），**每次备份新建一个以执行时间命名的目录**，MySQL dump 和 Milvus 导出两个文件放在同一目录里，可多次执行互不覆盖。

## 执行备份

一条命令完成两部分备份（推荐）：

```bash
bash ${KIMI_SKILL_DIR}/backup-all.sh
```

也可以分开执行（各自仍会新建自己的时间戳目录）：

```bash
# 1. MySQL（必做）
bash ${KIMI_SKILL_DIR}/backup-mysql.sh

# 2. Milvus 题库（必做，MySQL 备份不含题目）
bash ${KIMI_SKILL_DIR}/py.sh export-milvus.py
```

执行后确认两个文件都生成且大小非 0，并向用户报告文件路径和大小。若 Milvus 或容器未运行，如实报告失败原因，不要跳过不提示。

## 恢复 / 导入

恢复脚本与备份脚本一一对应，**不指定文件时默认递归找 sql-backup/ 里修改时间最新的备份**（兼容时间戳子目录和旧的平铺文件）：

```bash
# 1. MySQL：恢复会覆盖现有数据，脚本会先列出备份文件并要求输入 y 确认
bash ${KIMI_SKILL_DIR}/restore-mysql.sh                  # 最新备份
bash ${KIMI_SKILL_DIR}/restore-mysql.sh sql-backup/<时间戳>/study_system.full.*.sql.gz  # 指定备份

# 2. Milvus 题库
#    前提：question 库和 question_info 集合已建好并 load。
#    全新 Milvus 环境先执行 bash ${KIMI_SKILL_DIR}/py.sh init-milvus.py
#    （表结构/索引与后端 QuestionServiceImpl.createTable() 一致，已存在则跳过不丢数据）
bash ${KIMI_SKILL_DIR}/py.sh import-milvus.py                 # 最新备份
bash ${KIMI_SKILL_DIR}/py.sh import-milvus.py <备份.jsonl.gz>  # 指定备份
bash ${KIMI_SKILL_DIR}/py.sh import-milvus.py --replace ...   # 集合已有数据时先清空再恢复
```

注意：集合已有数据且不加 `--replace` 时 import-milvus.py 会拒绝执行，避免产生重复题目。

pymilvus 环境：所有 python 脚本统一走 `${KIMI_SKILL_DIR}/py.sh` 入口，它会自动检测并创建 `${KIMI_SKILL_DIR}/.venv`（含 pymilvus），无需手工准备；`.venv/` 已加入 `.gitignore`，不要提交。

`../study/sql/` 下还有原维护者留下的三份初始备份（full/schema/data），全新搭建环境时导那份，见 `../study/docs/环境搭建.md` 第三节。

日常新增题目的正式途径是管理后台「题目导入」（Excel → Milvus），不是本备份流程，详见 `../study/docs/环境搭建.md` 的「导入题目（Excel → Milvus）」。

## 环境事实（本地开发环境）

- MySQL：容器 `study-mysql`，root 密码 `R7czTnCHYmpoe36x`，本机端口 3307 → 容器 3306
- Milvus：单机版 v2.5.7，本机端口 19530；中间件整体由 `../study/docker-compose.yml` 管理（`docker compose up -d` 启动）
