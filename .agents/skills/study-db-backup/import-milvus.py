#!/usr/bin/env python3
"""把 export-milvus.py 导出的 jsonl.gz 题库备份恢复到 Milvus（question.question_info）。

前提: question 库和 question_info 集合已建好并 load
（初始化步骤见 ../docs/环境与发布/环境搭建.md 的「初始化 Milvus 题库」）。

用法:
  python3 import-milvus.py                 # 恢复 sql-backup/ 里最新的备份
  python3 import-milvus.py <备份.jsonl.gz>  # 恢复指定备份
  python3 import-milvus.py --replace ...   # 集合已有数据时先清空再恢复（避免重复题目）

集合已有数据且未加 --replace 时会拒绝执行（直接 insert 会产生重复题目）。
依赖: pymilvus（pip install pymilvus，需与 Milvus 2.5.x 对齐）
"""
import gzip
import json
import sys
from pathlib import Path

from pymilvus import MilvusClient

BACKUP_DIR = Path(__file__).resolve().parents[3] / "sql-backup"
COLLECTION = "question_info"
BATCH = 1000


def main() -> None:
    args = [a for a in sys.argv[1:] if a != "--replace"]
    replace = len(args) != len(sys.argv) - 1

    if args:
        backup = Path(args[0])
    else:
        # 递归找最新备份（兼容时间戳子目录和旧的平铺文件），按修改时间取最新
        candidates = sorted(
            BACKUP_DIR.rglob(f"{COLLECTION}.*.jsonl.gz"),
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )
        if not candidates:
            sys.exit(f"ERROR: {BACKUP_DIR} 下没有 {COLLECTION}.*.jsonl.gz 备份文件")
        backup = candidates[0]
    if not backup.is_file():
        sys.exit(f"ERROR: 文件不存在: {backup}")

    client = MilvusClient(uri="http://localhost:19530", db_name="question")
    client.load_collection(COLLECTION)

    existing = client.query(
        collection_name=COLLECTION, filter='question_id != ""',
        output_fields=["count(*)"],
    )[0]["count(*)"]
    if existing:
        if not replace:
            sys.exit(
                f"ERROR: 集合已有 {existing} 条数据，直接恢复会产生重复题目。\n"
                "确认要清空后重建请加 --replace；或先手动按主键删除/重建集合。"
            )
        print(f"集合已有 {existing} 条数据，--replace 生效，先清空...")
        client.delete(collection_name=COLLECTION, filter='question_id != ""')

    total = 0
    with gzip.open(backup, "rt", encoding="utf-8") as f:
        batch = []
        for line in f:
            batch.append(json.loads(line))
            if len(batch) >= BATCH:
                client.insert(COLLECTION, batch)
                total += len(batch)
                batch = []
        if batch:
            client.insert(COLLECTION, batch)
            total += len(batch)
    client.flush(COLLECTION)
    print(f"OK: 已从 {backup} 恢复 {total} 条题目")


if __name__ == "__main__":
    main()
