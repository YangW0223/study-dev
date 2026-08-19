#!/usr/bin/env python3
"""导出 Milvus 题库（question.question_info）为 jsonl.gz，供备份/迁移用。

题目数据只存在 Milvus，不在 MySQL 备份里，备份数据库时必须单独导出本集合。

用法: python3 export-milvus.py [输出路径]
默认输出: study-dev/sql-backup/<时间戳>/question_info.<时间戳>.jsonl.gz
依赖: pymilvus（pip install pymilvus，需与 Milvus 2.5.x 对齐）
恢复: 读取 jsonl 逐行 client.insert("question_info", row) 即可（库和集合需已建好，见 SKILL.md）。
"""
import gzip
import json
import sys
from datetime import datetime
from pathlib import Path

from pymilvus import MilvusClient

BACKUP_DIR = Path(__file__).resolve().parents[3] / "sql-backup"
COLLECTION = "question_info"
BATCH = 1000


def main() -> None:
    ts = f"{datetime.now():%Y%m%d-%H%M%S}"
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else (
        BACKUP_DIR / ts / f"{COLLECTION}.{ts}.jsonl.gz"
    )
    out.parent.mkdir(parents=True, exist_ok=True)

    client = MilvusClient(uri="http://localhost:19530", db_name="question")
    offset, total = 0, 0
    with gzip.open(out, "wt", encoding="utf-8") as f:
        while True:
            rows = client.query(
                collection_name=COLLECTION,
                filter='question_id != ""',
                output_fields=["*"],
                limit=BATCH,
                offset=offset,
            )
            if not rows:
                break
            for row in rows:
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
            total += len(rows)
            offset += BATCH
            if len(rows) < BATCH:
                break
    print(f"OK: {out} ({total} rows)")


if __name__ == "__main__":
    main()
