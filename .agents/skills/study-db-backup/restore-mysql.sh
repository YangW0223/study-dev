#!/usr/bin/env bash
# 从 sql-backup/ 的备份恢复 study 后端 MySQL 数据库 study_system
# 用法:
#   bash restore-mysql.sh                  # 恢复 sql-backup/ 里最新的 full 备份
#   bash restore-mysql.sh <备份文件.sql.gz> # 恢复指定备份
# 备份含 CREATE DATABASE/USE，会覆盖同名表数据，执行前需确认。
set -euo pipefail

CONTAINER=study-mysql
PASSWORD='R7czTnCHYmpoe36x'
BACKUP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)/sql-backup"

if [ $# -gt 0 ]; then
  FILE="$1"
else
  # 递归找最新备份（兼容时间戳子目录和旧的平铺文件），按修改时间取最新
  FILE="$(find "$BACKUP_DIR" -name 'study_system.full.*.sql.gz' -type f -print0 2>/dev/null | xargs -0 ls -t 2>/dev/null | head -1 || true)"
  [ -n "$FILE" ] || { echo "ERROR: $BACKUP_DIR 下没有 study_system.full.*.sql.gz 备份文件" >&2; exit 1; }
fi
[ -f "$FILE" ] || { echo "ERROR: 文件不存在: $FILE" >&2; exit 1; }

if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo "ERROR: 容器 $CONTAINER 未运行，请先 cd ../study && docker compose up -d" >&2
  exit 1
fi

echo "即将用以下备份覆盖恢复 MySQL 库 study_system:"
echo "  $FILE ($(du -h "$FILE" | cut -f1))"
read -r -p "确认恢复？现有数据将被覆盖 [y/N] " ans
[ "$ans" = "y" ] || [ "$ans" = "Y" ] || { echo "已取消"; exit 1; }

# docker exec 用 -i 不要加 -t；用 gzip -dc 而不是 zcat（macOS 的 zcat 只认 .Z）
gzip -dc "$FILE" | docker exec -i "$CONTAINER" mysql -uroot -p"$PASSWORD"

echo "OK: 已从 $FILE 恢复"
