#!/usr/bin/env bash
# 备份 study 后端 MySQL 数据库 study_system 到 study-dev/sql-backup/
# 用法: bash backup-mysql.sh
set -euo pipefail

CONTAINER=study-mysql
DB=study_system
PASSWORD='R7czTnCHYmpoe36x'
BACKUP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)/sql-backup"
TS="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/${DB}.full.${TS}.sql.gz"

if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo "ERROR: 容器 $CONTAINER 未运行，请先 cd ../study && docker compose up -d" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

# --databases: 含 CREATE DATABASE/USE，恢复时无需先建库
# mysqldump 的 password 警告走 stderr，不影响备份内容
docker exec "$CONTAINER" mysqldump -uroot -p"$PASSWORD" \
  --databases "$DB" --single-transaction --routines --triggers \
  | gzip > "$OUT"

echo "OK: $OUT ($(du -h "$OUT" | cut -f1))"
