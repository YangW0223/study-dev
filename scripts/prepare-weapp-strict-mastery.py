#!/usr/bin/env python3
"""Add one owned dev fixture; never rewrite an existing learner's history.

Reads STUDENT_MOBILE from the environment. --apply requires a complete backup.
Only a dedicated knowledge point and one green result are created. No questions,
existing results, account settings, or knowledge levels are modified.
"""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess

OWNER = 'e2e_strict_mastery_v1'
SECTIONS = {'math': 32, 'en': 2011}


def query(sql):
    result = subprocess.run(
        ['docker', 'exec', '-i', 'study-mysql', 'sh', '-c',
         'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --default-character-set=utf8mb4 -uroot -N -B study_system'],
        input=sql, text=True, capture_output=True, check=False,
    )
    if result.returncode:
        # This script's SQL never includes secrets in normal output.
        raise RuntimeError(result.stderr.strip())
    return [line.split('\t') for line in result.stdout.splitlines() if line]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--course', choices=sorted(SECTIONS), default='math')
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--backup-dir', type=Path)
    args = parser.parse_args()
    COURSE = args.course
    SECTION = SECTIONS[COURSE]
    owner = OWNER if COURSE == 'math' else f'{OWNER}_{COURSE}'
    mobile = os.environ.get('STUDENT_MOBILE', '')
    if not re.fullmatch(r'\d{11}', mobile):
        raise RuntimeError('STUDENT_MOBILE must be the configured E2E account')
    students = query(f"SELECT student_id FROM student_info WHERE mobile='{mobile}';")
    if len(students) != 1:
        raise RuntimeError('E2E account must match exactly one student')
    student_id = int(students[0][0])
    section = query(f"SELECT parent_id FROM knowledge_info WHERE knowledge_id={SECTION} AND course_code='{COURSE}' AND knowledge_type='node';")
    if len(section) != 1:
        raise RuntimeError(f'Expected dev {COURSE} first section {SECTION}; inspect the fixture before applying')
    existing = query(f"SELECT knowledge_id FROM knowledge_info WHERE knowledge_point_code='{owner}' AND course_code='{COURSE}' AND create_by='{owner}';")
    if len(existing) > 1:
        raise RuntimeError('Fixture ownership is ambiguous')
    if not existing:
        if not args.apply:
            print(json.dumps({'state': 'missing', 'studentId': student_id, 'courseCode': COURSE,
                              'sectionId': SECTION, 'owner': owner, 'writes': 'one point + one result'}, ensure_ascii=False))
            return
        backup = args.backup_dir
        if not backup or not backup.is_dir():
            raise RuntimeError('--apply requires --backup-dir containing the complete pre-change backup')
        mysql = list(backup.glob('study_system.full.*.sql.gz'))
        milvus = list(backup.glob('question_info.*.jsonl.gz'))
        files = list((backup / 'minio').rglob('*'))
        if not mysql or not milvus or not all(p.stat().st_size for p in mysql + milvus) or not any(p.is_file() for p in files):
            raise RuntimeError('MySQL, Milvus and MinIO backup artifacts must all exist')
        # Serial invocation only. A transaction keeps the new point/result/closure together.
        rows = query(f"""
START TRANSACTION;
INSERT INTO knowledge_info(parent_id,knowledge_name,knowledge_type,knowledge_point_code,knowledge_sort,explanation,course_code,create_by,update_by)
SELECT {SECTION},'E2E 掌握度夹具（初步达标）','knowledge_point','{owner}',COALESCE(MAX(knowledge_sort),0)+1,
       '独立 E2E 展示夹具：只有一个合成绿色批次，无可练题目；不代表真实学习记录。','{COURSE}','{owner}','{owner}'
FROM knowledge_info WHERE parent_id={SECTION};
SET @strict_point=LAST_INSERT_ID();
INSERT INTO knowledge_node(ancestor,descendant,descendant_knowledge_type)
SELECT ancestor,@strict_point,'knowledge_point' FROM knowledge_node WHERE descendant={SECTION};
INSERT INTO knowledge_node(ancestor,descendant,descendant_knowledge_type) VALUES(@strict_point,@strict_point,'knowledge_point');
INSERT INTO do_question_result_info(student_id,question_classify,knowledge_point_color,do_question_count,out_time_question_count,do_question_total_use_time,compute_flag,course_code,create_by,update_by)
VALUES({student_id},'knowledge_point','green',0,0,'00:00:00','no','{COURSE}','{owner}','{owner}');
SET @strict_result=LAST_INSERT_ID();
INSERT INTO do_question_result_knowledge_point(do_question_result_id,knowledge_point_id) VALUES(@strict_result,@strict_point);
SELECT @strict_point,@strict_result;
COMMIT;
""")
        point_id, result_id = map(int, rows[-1])
        # Only knowledge caches for the affected course; keep tokens and unrelated courses.
        subprocess.run(['docker', 'exec', 'study-redis', 'redis-cli', 'DEL',
                        f'knowledge:graph:{COURSE}', f'knowledge:all_tree:{COURSE}',
                        f'knowledge:al_tree_no_knowledge:{COURSE}'], check=True, capture_output=True)
        print(json.dumps({'state': 'created', 'studentId': student_id, 'courseCode': COURSE,
                          'sectionId': SECTION, 'pointId': point_id, 'resultId': result_id,
                          'owner': owner, 'backupDir': str(backup.resolve())}, ensure_ascii=False))
    else:
        point_id = int(existing[0][0])
        rows = query(f"""SELECT r.do_question_result_id,r.knowledge_point_color,r.create_by
FROM do_question_result_info r JOIN do_question_result_knowledge_point p USING(do_question_result_id)
WHERE r.student_id={student_id} AND r.course_code='{COURSE}' AND p.knowledge_point_id={point_id};""")
        if len(rows) != 1 or rows[0][1:] != ['green', owner]:
            raise RuntimeError('Owned point no longer has exactly one green fixture result; refusing to delete or rewrite history')
        print(json.dumps({'state': 'ready', 'studentId': student_id, 'courseCode': COURSE,
                          'sectionId': SECTION, 'pointId': point_id, 'resultId': int(rows[0][0]), 'owner': owner}, ensure_ascii=False))


if __name__ == '__main__':
    main()
