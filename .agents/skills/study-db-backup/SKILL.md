---
name: study-db-backup
description: 备份 study 后端的数据库（MySQL study_system + Milvus 题库）到 study-dev/sql-backup/，并说明恢复/导入方法
whenToUse: 当用户要求备份 study 后端数据库、导出数据库快照、或询问数据库如何恢复/导入时
---

# study 数据库备份与恢复

study 后端的数据分三部分，**备份缺一不可**：

| 数据 | 存储 | 备份方式 |
| --- | --- | --- |
| 业务数据（用户、做题记录、菜单等 30 张表） | MySQL 容器 `study-mysql`，库 `study_system` | `${KIMI_SKILL_DIR}/backup-mysql.sh` |
| 题目数据 | Milvus（`localhost:19530`，库 `question`，集合 `question_info`），**不在 MySQL** | `${KIMI_SKILL_DIR}/export-milvus.py` |
| 文件本体（图片/视频等，MySQL 里只存了 URL） | MinIO 容器 `study-minio`，7 个业务桶 | `${KIMI_SKILL_DIR}/backup-minio.py`（经 `py.sh` 执行） |

> MinIO 备份只含后端业务桶（math-video、sys-user-avatar、question-content、question-options、question-analysis、course-avatar、content-cover）；Milvus 复用同一 MinIO 实例，其内部桶不备份（题目数据已由 Milvus 导出覆盖）。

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

# 3. MinIO 文件（必做，MySQL 备份只含文件 URL，不含文件本体）
bash ${KIMI_SKILL_DIR}/py.sh backup-minio.py
```

执行后确认各部分产物都生成且大小非 0（MySQL dump、Milvus 导出文件、minio/ 目录），并向用户报告文件路径和大小。若 Milvus 或容器未运行，如实报告失败原因，不要跳过不提示。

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

# 3. MinIO 文件：逐桶 mirror 回 MinIO，脚本会先列出备份内容并要求输入 y 确认
bash ${KIMI_SKILL_DIR}/py.sh restore-minio.py                       # 最新备份
bash ${KIMI_SKILL_DIR}/py.sh restore-minio.py sql-backup/<时间戳>/minio  # 指定备份
```

**给他人使用时特别注意**：MySQL 里存的文件 URL 是上传时按导出方的 `EXTERNAL_HOST` 拼好的完整地址（如 `http://192.168.x.x:9001/...`）。接收方恢复后需把自己后端的 `EXTERNAL_HOST` 配成自己的地址，并把库里的旧 host 批量替换掉（涉及 `content_info.cover_image`、`course_info.cover_image`/`home_banner_image`、`video_info.video_url`、`sys_user_info.avatar_url` 等字段），否则文件明明已恢复、前端却按旧 host 访问不到。

注意：集合已有数据且不加 `--replace` 时 import-milvus.py 会拒绝执行，避免产生重复题目。

pymilvus 环境：所有 python 脚本统一走 `${KIMI_SKILL_DIR}/py.sh` 入口，它会自动检测并创建 `${KIMI_SKILL_DIR}/.venv`（含 pymilvus），无需手工准备；`.venv/` 已加入 `.gitignore`，不要提交。

`../study/sql/` 下还有原维护者留下的三份初始备份（full/schema/data），全新搭建环境时导那份，见 `../study/docs/环境搭建.md` 第三节。

日常新增题目的正式途径是管理后台「题目导入」（Excel → Milvus），不是本备份流程，详见 `../study/docs/环境搭建.md` 的「导入题目（Excel → Milvus）」。

## 环境事实（本地开发环境）

- MySQL：容器 `study-mysql`，root 密码 `R7czTnCHYmpoe36x`，本机端口 3307 → 容器 3306
- MinIO：容器 `study-minio`，S3 API 本机 9001 → 容器 9000，Web 控制台本机 9002；账号 minio / `R7czTnCHYmpoe36x`；备份/恢复脚本用 python minio SDK 连 `localhost:9001`，依赖由 `py.sh` 的 `.venv` 统一管理
- Milvus：单机版 v2.5.7，本机端口 19530；中间件整体由 `../study/docker-compose.yml` 管理（`docker compose up -d` 启动）
