#!/usr/bin/env python3
"""BF-026 运行时核对：五个 C 端取题入口实际下发的题，是否都属已发布。

用法：STUDENT_MOBILE=… python3 bf026-runtime-check.py
在旧代码（重启前）与新代码（重启后）各跑一次，比对「其中未发布」一栏。
池内总题数/池内已发布两列用来证明这条核对不是空转：候选里确实有未发布题被挡掉了。
"""
import json
import os
import random
import subprocess
import urllib.parse
import urllib.request

BASE = "http://localhost:2097"
MILVUS = "http://localhost:19530/v2/vectordb/entities/query"
MOBILE = os.environ["STUDENT_MOBILE"]
REDIS = os.environ.get("REDIS_CONTAINER", "study-redis")
GATE = 'publish_status == "publish"'


def http(url, body=None, headers=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(url, data=data)
    req.add_header("Content-Type", "application/json")
    for key, value in (headers or {}).items():
        req.add_header(key, value)
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read())


def milvus_count(filt):
    out = http(MILVUS, {"dbName": "question", "collectionName": "question_info",
                        "filter": filt, "outputFields": ["count(*)"], "limit": 1})
    rows = out.get("data") or []
    return int(rows[0]["count(*)"]) if rows else 0


def milvus_statuses(ids):
    if not ids:
        return {}
    filt = "question_id in [" + ",".join(f'"{i}"' for i in ids) + "]"
    out = http(MILVUS, {"dbName": "question", "collectionName": "question_info",
                        "filter": filt, "outputFields": ["question_id", "publish_status"],
                        "limit": 200})
    return {row["question_id"]: row.get("publish_status") for row in out.get("data") or []}


def qid(item):
    return str(item.get("questionId") or item.get("question_id") or "")


def seed_sms():
    code = f"{random.randint(0, 999999):06d}"
    key = f"sms_verification_code:{MOBILE}"
    # 后端用 JDK 序列化存 String，redis-cli -x 收原始字节；与 scripts/api-smoke.sh 同一套做法
    payload = b"\xac\xed\x00\x05\x74\x00\x06" + code.encode()
    subprocess.run(["docker", "exec", "-i", REDIS, "redis-cli", "-x", "SET", key],
                   input=payload, check=True, capture_output=True)
    subprocess.run(["docker", "exec", REDIS, "redis-cli", "EXPIRE", key, "300"], capture_output=True)
    return code


def sse_first_group(url, token):
    """读模块取题流的首个 one_group 事件（SSE，普通 JSON 取不到）。"""
    req = urllib.request.Request(url, headers={"Authorization": token,
                                               "Accept": "text/event-stream"})
    event, data_lines = None, []
    with urllib.request.urlopen(req, timeout=60) as resp:
        for line in resp:
            text = line.decode("utf-8", "replace").rstrip("\n")
            if text.startswith("event:"):
                event = text.split(":", 1)[1].strip()
            elif text.startswith("data:"):
                data_lines.append(text.split(":", 1)[1].strip())
            elif text == "":
                if event == "one_group" and data_lines:
                    payload = json.loads("".join(data_lines))
                    items = payload.get("data") if isinstance(payload, dict) else payload
                    return items or [], ""
                if event:
                    return [], f"流以 {event} 收场，没推过 one_group"
                event, data_lines = None, []
    return [], "没读到 one_group"


token = http(f"{BASE}/student/mobile_login", {
    "mobile": MOBILE, "smsVerificationCode": seed_sms(), "rememberMe": True}).get("data")
assert isinstance(token, str) and len(token) > 20, "登录没拿到 token"
auth = {"Authorization": token}

names = http(f"{BASE}/specialty_question/names?courseCode=math", headers=auth).get("data") or []
years = http(f"{BASE}/real_question/years?courseCode=math", headers=auth).get("data") or []


def first_simulation_difficulty():
    out = http(MILVUS, {"dbName": "question", "collectionName": "question_info",
                        "filter": 'question_classify == "simulation"',
                        "outputFields": ["simulation_difficulty"], "limit": 1})
    rows = out.get("data") or []
    return rows[0].get("simulation_difficulty") if rows else None


SIM = first_simulation_difficulty()
TARGETS = [
    ("knowledge_point", "/knowledge_point_question/53", "knowledge_point_ids == [53]"),
    ("specialty",
     f"/specialty_question/{urllib.parse.quote(str(names[0]))}?courseCode=math" if names else None,
     f'question_classify == "special" and specialty_name == "{names[0]}"' if names else None),
    ("real",
     f"/real_question/{years[0]}?courseCode=math" if years else None,
     f'question_classify == "real" and real_year == "{years[0]}"' if years else None),
    ("simulation",
     f"/simulation_question/{SIM}" if SIM else None,
     f'question_classify == "simulation" and simulation_difficulty == "{SIM}"' if SIM else None),
]

print(f"{'入口':<18}{'下发':>6}{'未发布':>8}{'池内总数':>10}{'池内已发布':>10}  备注")
rows_out = []
for label, path, pool in TARGETS:
    if not path:
        rows_out.append((label, 0, 0, -1, -1, "没有可用的入参（names/years/难度取不到）"))
        continue
    if not pool:
        pool = None
    try:
        body = http(f"{BASE}{path}", headers=auth)
        items = body.get("data") or []
        ids = [qid(x) for x in items if qid(x)]
        note = "" if ids else f"没拿到题（code={body.get('code')} msg={body.get('msg')}）"
    except Exception as error:  # noqa: BLE001
        ids, note = [], f"请求失败：{error}"
    statuses = milvus_statuses(ids)
    unpublished = sum(1 for i in ids if statuses.get(i) != "publish")
    total = milvus_count(pool) if pool else -1
    pub = milvus_count(f"({pool}) and {GATE}") if pool else -1
    rows_out.append((label, len(ids), unpublished, total, pub, note))

ids = []
items, err = sse_first_group(f"{BASE}/module_question/1/study_grass", token)
if items:
    ids = [qid(x) for x in items if qid(x)]
statuses = milvus_statuses(ids)
unpublished = sum(1 for i in ids if statuses.get(i) != "publish")
mod_total = milvus_count('question_classify == "module"')
mod_pub = milvus_count(f'(question_classify == "module") and {GATE}')
rows_out.append(("module", len(ids), unpublished, mod_total, mod_pub, err))

for label, served, unpub, total, pub, note in rows_out:
    print(f"{label:<18}{served:>6}{unpub:>8}{total:>10}{pub:>10}  {note}")

served_unpublished = sum(r[2] for r in rows_out)
print(f"\n判定：五个入口合计下发 {sum(r[1] for r in rows_out)} 题，"
      f"其中未发布 {served_unpublished} 题 ⇒ "
      + ("闸门生效（未发布题为 0）" if served_unpublished == 0 else "闸门没生效，仍在下发未发布题"))
