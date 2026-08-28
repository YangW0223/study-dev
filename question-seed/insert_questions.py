#!/usr/bin/env python3
"""把 question-seed 下的题目 JSON 直插 Milvus question.question_info。

背景：后端 Excel 导入（/question/import）的 QuestionMapstruct.toImportEntity 硬编码
course_code=math，无法导入语文/英语题目，故按联调文档 D24 的先例走 Milvus RESTful 直插。
仅依赖标准库。向量生成对齐 QuestionUtil.generatedVector()：[-1,1] 均匀随机 + L2 归一化，1024 维。

用法：python3 insert_questions.py cn_kp.json en_kp.json extra.json
"""

import json
import math
import random
import sys
import urllib.request
import uuid
from datetime import datetime

MILVUS = "http://localhost:19530/v2/vectordb"
DB = "question"
COLLECTION = "question_info"
DIM = 1024

REQUIRED = [
    "course_code", "question_classify", "question_type", "question_difficulty",
    "question_content", "question_options", "question_answer", "question_analysis",
    "knowledge_point_ids", "chapter_name", "node_name", "source",
]
NULLABLE = ["specialty_name", "simulation_difficulty", "real_year"]


def gen_vector() -> list[float]:
    vec = [random.uniform(-1, 1) for _ in range(DIM)]
    norm = math.sqrt(sum(v * v for v in vec))
    return [v / norm for v in vec]


def post(path: str, body: dict) -> dict:
    req = urllib.request.Request(
        f"{MILVUS}{path}",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def build_row(q: dict, now: str) -> dict:
    missing = [k for k in REQUIRED if k not in q]
    if missing:
        raise ValueError(f"缺字段 {missing}: {json.dumps(q, ensure_ascii=False)[:120]}")
    labels = [o["label"] for o in q["question_options"]]
    if q["question_answer"] not in labels:
        raise ValueError(f"答案 {q['question_answer']} 不在选项 {labels} 中: {q['question_content'][:40]}")
    if len(q["knowledge_point_ids"]) != 1:
        raise ValueError(f"knowledge_point_ids 必须为单元素数组（知识点取题按数组等值过滤）: {q['question_content'][:40]}")
    return {
        "question_id": str(uuid.uuid4()),
        "source": q["source"],
        "course_code": q["course_code"],
        "question_classify": q["question_classify"],
        "question_type": q["question_type"],
        "question_difficulty": q["question_difficulty"],
        "question_content": q["question_content"],
        "question_options": json.dumps(q["question_options"], ensure_ascii=False),
        "question_answer": q["question_answer"],
        "question_analysis": q["question_analysis"],
        "simulation_difficulty": q.get("simulation_difficulty"),
        "real_year": q.get("real_year"),
        "specialty_name": q.get("specialty_name"),
        "knowledge_point_ids": q["knowledge_point_ids"],
        "chapter_name": q["chapter_name"],
        "node_name": q["node_name"],
        "publish_status": "publish",
        "question_vector": gen_vector(),
        "create_time": now,
        "update_time": now,
    }


def main() -> None:
    rows = []
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    for path in sys.argv[1:]:
        with open(path, encoding="utf-8") as f:
            for q in json.load(f):
                rows.append(build_row(q, now))
    print(f"共 {len(rows)} 道题待插入")

    resp = post("/entities/insert", {
        "dbName": DB, "collectionName": COLLECTION, "data": rows,
    })
    print("insert 响应:", json.dumps(resp, ensure_ascii=False))
    if resp.get("code") != 0:
        sys.exit(1)

    # 按课程/分类校验落库数量
    for course in ("cn", "en"):
        resp = post("/entities/query", {
            "dbName": DB, "collectionName": COLLECTION,
            "filter": f'course_code == "{course}"',
            "outputFields": ["question_classify"],
            "limit": 1000,
        })
        data = resp.get("data", [])
        dist: dict[str, int] = {}
        for item in data:
            dist[item["question_classify"]] = dist.get(item["question_classify"], 0) + 1
        print(f"course_code={course}: 共 {len(data)} 道, 分类分布 {dist}")


if __name__ == "__main__":
    main()
