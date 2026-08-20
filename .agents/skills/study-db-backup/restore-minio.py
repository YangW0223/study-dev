#!/usr/bin/env python3
"""从 sql-backup/ 的备份恢复 study 后端 MinIO 文件
用法:
  bash py.sh restore-minio.py                       # 恢复 sql-backup/ 里最新的 minio 备份
  bash py.sh restore-minio.py <备份目录/minio>       # 恢复指定备份目录
说明: 逐桶上传回 MinIO，同名文件会被覆盖，执行前需确认。
"""
import os
import sys

from minio import Minio

SKILL_DIR = os.path.dirname(os.path.abspath(__file__))
BACKUP_ROOT = os.path.normpath(os.path.join(SKILL_DIR, "..", "..", "..", "sql-backup"))

if len(sys.argv) > 1:
    src_dir = sys.argv[1]
else:
    # 递归找最新的 minio 备份目录（按修改时间取最新）
    candidates = []
    for root, dirs, _files in os.walk(BACKUP_ROOT):
        if os.path.basename(root) == "minio":
            candidates.append(root)
            dirs[:] = []
    if not candidates:
        print(f"ERROR: {BACKUP_ROOT} 下没有 minio 备份目录", file=sys.stderr)
        sys.exit(1)
    src_dir = max(candidates, key=os.path.getmtime)

if not os.path.isdir(src_dir):
    print(f"ERROR: 目录不存在: {src_dir}", file=sys.stderr)
    sys.exit(1)

buckets = sorted(d for d in os.listdir(src_dir) if os.path.isdir(os.path.join(src_dir, d)))
if not buckets:
    print(f"ERROR: {src_dir} 下没有桶目录", file=sys.stderr)
    sys.exit(1)

print("即将用以下备份恢复 MinIO（同名文件会被覆盖）:")
print(f"  {src_dir}")
for b in buckets:
    print(f"  桶: {b}")
if input("确认恢复？[y/N] ").strip().lower() != "y":
    print("已取消")
    sys.exit(1)

client = Minio("localhost:9001", access_key="minio", secret_key="R7czTnCHYmpoe36x", secure=False)

total_files = 0
total_bytes = 0
for bucket in buckets:
    if not client.bucket_exists(bucket):
        client.make_bucket(bucket)
        print(f"OK: 已创建桶 {bucket}")
    count = 0
    size = 0
    for root, _dirs, files in os.walk(os.path.join(src_dir, bucket)):
        for name in files:
            path = os.path.join(root, name)
            object_name = os.path.relpath(path, os.path.join(src_dir, bucket)).replace(os.sep, "/")
            client.fput_object(bucket, object_name, path)
            count += 1
            size += os.path.getsize(path)
    print(f"OK: {bucket} <- {count} 个文件, {size / 1024 / 1024:.1f} MB")
    total_files += count
    total_bytes += size

print(f"OK: 已从 {src_dir} 恢复（共 {total_files} 个文件, {total_bytes / 1024 / 1024:.1f} MB）")
