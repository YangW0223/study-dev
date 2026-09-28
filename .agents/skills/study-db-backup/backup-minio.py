#!/usr/bin/env python3
"""备份 study 后端 MinIO 文件（图片/视频等）到 sql-backup/<时间戳>/minio/
用法: bash py.sh backup-minio.py [输出目录]
  不带参数时自动新建 sql-backup/<时间戳>/minio/；一般由 backup-all.sh 统一调用并传入目录
说明: 只备份后端的 8 个业务桶；Milvus 复用同一 MinIO 实例，其内部桶不在备份范围
"""
import os
import sys
from datetime import datetime

from minio import Minio

SKILL_DIR = os.path.dirname(os.path.abspath(__file__))
BACKUP_ROOT = os.path.normpath(os.path.join(SKILL_DIR, "..", "..", "..", "sql-backup"))

# 与 study-biz/src/main/resources/application-dev.yml 的 minio.bucket-names 保持一致，新增桶要同步这里
BUCKETS = [
    "math-video",
    "sys-user-avatar",
    "question-content",
    "question-options",
    "question-analysis",
    "course-avatar",
    "content-cover",
    "student-avatar",
]

client = Minio("localhost:9001", access_key="minio", secret_key="R7czTnCHYmpoe36x", secure=False)

ts = datetime.now().strftime("%Y%m%d-%H%M%S")
out_dir = os.path.join(sys.argv[1], "minio") if len(sys.argv) > 1 else os.path.join(BACKUP_ROOT, ts, "minio")

total_files = 0
total_bytes = 0
for bucket in BUCKETS:
    if not client.bucket_exists(bucket):
        print(f"SKIP: 桶 {bucket} 不存在")
        continue
    count = 0
    size = 0
    for obj in client.list_objects(bucket, recursive=True):
        dest = os.path.join(out_dir, bucket, obj.object_name)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        client.fget_object(bucket, obj.object_name, dest)
        count += 1
        size += obj.size or 0
    print(f"OK: {bucket} -> {count} 个文件, {size / 1024 / 1024:.1f} MB")
    total_files += count
    total_bytes += size

if total_files == 0:
    print("ERROR: 没有备份到任何文件", file=sys.stderr)
    sys.exit(1)

print(f"OK: {out_dir} (共 {total_files} 个文件, {total_bytes / 1024 / 1024:.1f} MB)")
