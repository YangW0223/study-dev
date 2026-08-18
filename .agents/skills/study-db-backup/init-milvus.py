#!/usr/bin/env python3
"""初始化 Milvus 题库：创建 question 库、question_info 集合（含表结构和索引）并 load。

表结构/索引与后端 QuestionServiceImpl.createTable() 完全一致（改后端表结构时要同步本脚本）。
用于全新 Milvus 环境，或集合被删后重建。已存在时脚本会跳过（不会 drop 重建丢数据）。

用法: python3 init-milvus.py
依赖: pymilvus
"""
import sys

from pymilvus import DataType, MilvusClient

DB = "question"
COLLECTION = "question_info"


def main() -> None:
    root = MilvusClient(uri="http://localhost:19530")

    if DB not in root.list_databases():
        root.create_database(DB)
        print(f"created database: {DB}")

    client = MilvusClient(uri="http://localhost:19530", db_name=DB)
    if client.has_collection(COLLECTION):
        client.load_collection(COLLECTION)
        print(f"collection {COLLECTION} 已存在，跳过创建，仅确保 load")
        return

    schema = client.create_schema()
    varchar = [
        # (字段名, max_length, nullable, default, 说明)
        ("source", 500, True, None, "来源或引用文件"),
        ("course_code", 50, False, None, "课程编码（math cn en logic）"),
        ("question_classify", 50, False, None, "题目分类"),
        ("question_type", 5, False, None, "题目类型"),
        ("question_difficulty", 5, False, None, "题目难度"),
        ("question_content", 5000, False, None, "题目内容"),
        ("question_options", 5000, False, None, "题目选项"),
        ("question_answer", 255, False, None, "题目答案"),
        ("question_analysis", 5000, True, None, "题目解析"),
        ("simulation_difficulty", 50, True, None, "模拟难度"),
        ("real_year", 50, True, None, "真题年份"),
        ("specialty_name", 50, True, None, "专项名称"),
        ("chapter_name", 500, True, None, "所属章"),
        ("node_name", 255, True, None, "所属节"),
        ("publish_status", 50, False, "not_publish", "发布状态"),
        ("create_time", 19, True, None, "创建时间"),
        ("update_time", 19, True, None, "更新时间"),
    ]
    schema.add_field(field_name="question_id", datatype=DataType.VARCHAR,
                     max_length=255, is_primary=True, description="题目id")
    for name, max_len, nullable, default, desc in varchar:
        kwargs = dict(field_name=name, datatype=DataType.VARCHAR,
                      max_length=max_len, nullable=nullable, description=desc)
        if default is not None:
            kwargs["default_value"] = default
        schema.add_field(**kwargs)
    schema.add_field(field_name="knowledge_point_ids", datatype=DataType.ARRAY,
                     element_type=DataType.INT64, max_capacity=4096,
                     nullable=True, description="知识点id列表")
    schema.add_field(field_name="question_vector", datatype=DataType.FLOAT_VECTOR,
                     dim=1024, description="题目向量")

    index_params = client.prepare_index_params()
    for field in ["question_id", "course_code", "question_classify",
                  "simulation_difficulty", "real_year", "specialty_name",
                  "chapter_name", "node_name"]:
        index_params.add_index(field_name=field, index_type="TRIE",
                               index_name=f"idx_{field}")
    index_params.add_index(field_name="question_vector", index_type="IVF_FLAT",
                           metric_type="IP", params={"nlist": 20000})

    client.create_collection(collection_name=COLLECTION, schema=schema,
                             index_params=index_params, consistency_level="Strong")
    client.load_collection(COLLECTION)
    print(f"OK: {DB}.{COLLECTION} 已创建（含索引）并 load")


if __name__ == "__main__":
    sys.exit(main())
