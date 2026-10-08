import json, os, urllib.request, urllib.error, subprocess, random
env = dict(os.environ)
mobile = subprocess.run(["bash","-lc","set -a;. /Users/yang/Desktop/Projects/emab/weapp/.env.e2e.local >/dev/null 2>&1;printf %s \"$STUDENT_MOBILE\""],capture_output=True,text=True).stdout.strip()
code = "%06d" % random.randrange(1000000)
DK = "/Applications/Docker.app/Contents/Resources/bin/docker"
subprocess.run(f'printf \'\\xac\\xed\\x00\\x05t\\x00\\x06{code}\' | {DK} exec -i study-redis redis-cli -x SET "sms_verification_code:{mobile}"', shell=True, capture_output=True)
subprocess.run([DK,"exec","-i","study-redis","redis-cli","EXPIRE",f"sms_verification_code:{mobile}","300"],capture_output=True)
def call(method, path, token=None, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    hdr = {"Accept":"application/json"}
    if data: hdr["Content-Type"]="application/json"
    if token: hdr["Authorization"]="Bearer "+token
    req = urllib.request.Request("http://localhost:2097"+path, data=data, headers=hdr, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r: b,s = r.read(), r.status
    except urllib.error.HTTPError as e: b,s = e.read(), e.code
    try: d=json.loads(b.decode("utf-8","replace")); return s, d.get("code"), str(d.get("msg"))[:36]
    except Exception: return s, None, "<non-json %d bytes>"%len(b)
s,c,m = call("POST","/student/mobile_login",payload={"mobile":mobile,"smsVerificationCode":code,"rememberMe":False})
tok = None
try:
    with urllib.request.urlopen(urllib.request.Request("http://localhost:2097/student/mobile_login",data=json.dumps({"mobile":mobile,"smsVerificationCode":"%06d"%(random.randrange(1000000)),"rememberMe":False}).encode(),headers={"Content-Type":"application/json"},method="POST"),timeout=15) as r: pass
except Exception: pass
# relogin deterministically to capture token
import urllib.error
def login():
    d=json.dumps({"mobile":mobile,"smsVerificationCode":code,"rememberMe":False}).encode()
    req=urllib.request.Request("http://localhost:2097/student/mobile_login",data=d,headers={"Content-Type":"application/json"},method="POST")
    with urllib.request.urlopen(req,timeout=15) as r: return json.loads(r.read())["data"]
try:
    tok = login()
except urllib.error.HTTPError as e:
    print("relogin http", e.code)
print("login http=%s code=%s msg=%s"%(s,c,m))
print("管理端个人设置实际发送的形状（无 userId）:", call("PUT","/sys_user/pwd",tok,{"password":"probe-only","newPasswordOne":"a","newPasswordTwo":"a"}))
print("带 userId 但 id 不存在:", call("PUT","/sys_user/pwd",tok,{"userId":999999999,"password":"probe-only"}))
