#!/usr/bin/env bash
# 一键备份：新建 sql-backup/<时间戳>/ 目录，把 MySQL 和 Milvus 两份备份放进去。
# 用法: bash backup-all.sh
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_ROOT="$(cd "$DIR/../../.." && pwd)/sql-backup"
TS="$(date +%Y%m%d-%H%M%S)"
OUT_DIR="$BACKUP_ROOT/$TS"
mkdir -p "$OUT_DIR"

echo "备份目录: $OUT_DIR"

# 1. MySQL（必做）
bash "$DIR/backup-mysql.sh" "$OUT_DIR"

# 2. Milvus 题库（必做，MySQL 备份不含题目）
bash "$DIR/py.sh" export-milvus.py "$OUT_DIR/question_info.$TS.jsonl.gz"

echo "OK: 本次备份完成 -> $OUT_DIR"
