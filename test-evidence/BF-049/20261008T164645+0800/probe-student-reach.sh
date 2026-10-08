#!/bin/bash
# 学员 token 能否打到管理端裸路由。只打印状态码/字节数/业务码，不打印手机号、token、响应正文。
set -u
BASE=http://localhost:2097
set -a; . /Users/yang/Desktop/Projects/emab/weapp/.env.e2e.local >/dev/null 2>&1; set +a
[ -z "${STUDENT_MOBILE:-}" ] && { echo "FAIL: STUDENT_MOBILE 未设置"; exit 1; }

CODE=$(python3 -c "import random;print('%06d'%random.randrange(1000000))")
printf '\xac\xed\x00\x05t\x00\x06%s' "$CODE" | docker exec -i study-redis redis-cli -x SET "sms_verification_code:$STUDENT_MOBILE" >/dev/null 2>&1
docker exec -i study-redis redis-cli EXPIRE "sms_verification_code:$STUDENT_MOBILE" 300 >/dev/null 2>&1

export SMS_CODE="$CODE" BASE
python3 <<'PY'
import json, os, urllib.request, urllib.error

base = os.environ["BASE"]
mobile = os.environ["STUDENT_MOBILE"]
code = os.environ["SMS_CODE"]

def call(method, path, token=None, payload=None):
    data = None
    hdr = {"Accept": "application/json"}
    if payload is not None:
        data = json.dumps(payload).encode()
        hdr["Content-Type"] = "application/json"
    if token:
        hdr["Authorization"] = "Bearer " + token
    req = urllib.request.Request(base + path, data=data, headers=hdr, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            body, status = r.read(), r.status
    except urllib.error.HTTPError as e:
        body, status = e.read(), e.code
    except Exception as e:
        return None, 0, "<%s>" % type(e).__name__, 0
    txt = body.decode("utf-8", "replace")
    biz, msg = None, ""
    try:
        d = json.loads(txt)
        biz, msg = d.get("code"), str(d.get("msg"))[:24]
    except Exception:
        msg = "<non-json>"
    return biz, status, msg, len(body), txt

biz, status, msg, n, txt = call("POST", "/student/mobile_login",
                                payload={"mobile": mobile, "smsVerificationCode": code, "rememberMe": False})
token = None
try:
    d = json.loads(txt)
    token = d.get("data") if isinstance(d.get("data"), str) else None
except Exception:
    pass
print("登录 http=%s code=%s msg=%s token_len=%s" % (status, biz, msg, len(token or "")))
if not token:
    raise SystemExit(1)

CASES = [
    ("GET", "/sys_user/current_info"),
    ("GET", "/sys_role/select"),
    ("GET", "/sys_menu/user_tree"),
    ("GET", "/sys_dict_item/page"),
    ("GET", "/sys_config_dict/select"),
    ("GET", "/sys_file/url?bucketName=question&filename=a.png"),
    ("GET", "/sys_file/download/1"),
    ("GET", "/sys_file/download_temp/question.xlsx"),
    ("PUT", "/sys_user/pwd"),
]
print("--- 学员 token 打管理端裸路由 ---")
for m, p in CASES:
    biz, status, msg, n, txt = call(m, p, token, payload=({"userId": 999999999, "password": "unused-probe"} if p == "/sys_user/pwd" else None))
    print("%-6s %-46s http=%s code=%s bytes=%s msg=%s" % (m, p[:46], status, biz, n, msg))
print("--- 负对照：不带 token ---")
for m, p in CASES[:3]:
    biz, status, msg, n, txt = call(m, p)
    print("%-6s %-46s http=%s code=%s msg=%s" % (m, p[:46], status, biz, msg))
PY
rm -f /tmp/p.out /tmp/login.out
