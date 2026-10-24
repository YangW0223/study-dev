"""本机错题闭环对照；仅操作独立生成的合成账号，不发送短信，不导出凭据。"""
import gzip,json,os,secrets,subprocess,sys,urllib.request,urllib.error
from pathlib import Path
STATE=Path('/tmp/bf057-flow-private.json')
OUT=Path(__file__).resolve().parent
BASE='http://localhost:2097'

def mysql(sql):
 return subprocess.check_output(['docker','exec','-i','study-mysql','sh','-c','MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot -N -B study_system'],input=sql.encode()).decode().strip()
def call(path,body=None,method=None,allow_failure=False):
 headers={'Content-Type':'application/json','X-Emba-Client-Contract':'weapp-v1'}
 if state.get('token'): headers['Authorization']='Bearer '+state['token']
 request=urllib.request.Request(BASE+path,data=json.dumps(body).encode() if body is not None else None,headers=headers,method=method or ('POST' if body is not None else 'GET'))
 try:
  with urllib.request.urlopen(request,timeout=15) as response: result=json.load(response)
 except urllib.error.HTTPError as e: result=json.load(e)
 if not allow_failure: assert result.get('code')==0,(path,result.get('code'),result.get('msg'))
 return result

def login():
 code=str(secrets.randbelow(1000000)).zfill(6)
 key='sms_verification_code:'+state['mobile']
 payload=bytes.fromhex('aced0005740006')+code.encode()
 subprocess.run(['docker','exec','-i','study-redis','redis-cli','-x','SET',key],input=payload,check=True,stdout=subprocess.DEVNULL)
 subprocess.run(['docker','exec','study-redis','redis-cli','EXPIRE',key,'300'],check=True,stdout=subprocess.DEVNULL)
 state['token']=call('/student/mobile_login',{'mobile':state['mobile'],'smsVerificationCode':code,'rememberMe':False})['data']
 state['studentId']=call('/student/current_info')['data']['studentId']
 STATE.write_text(json.dumps(state));STATE.chmod(0o600)
def mode(on):call('/student/error_remove_mode',{'errorAutoRemove':on},method='PUT')
def book():return call('/student/error_book?courseCode=math')['data']
def ids():return [str(q['doQuestionId']) for q in book()['questions']]
def wrong():
 q=state['question']; opts=q['question_options']
 if isinstance(opts,str):opts=json.loads(opts)
 return call('/do_question',{'questionId':q['question_id'],'questionClassify':'knowledge_point','questionType':q['question_type'],'questionDifficulty':q['question_difficulty'],'questionContent':q['question_content'],'questionOptions':opts,'questionAnswer':q['question_answer'],'questionAnalysis':q.get('question_analysis'),'doQuestionResult':'error','doQuestionAnswer':next(o['label'] for o in opts if o['label']!=q['question_answer']),'doQuestionOutTimeFlag':'no','doQuestionUseTime':'00:00:03','courseCode':'math','knowledgePointIds':list(map(str,q.get('knowledge_point_ids') or []))})['data']
def correction(record,key):return {'doQuestionId':str(record),'requestId':key,'correctionResult':'success','correctionAnswer':state['question']['question_answer'],'correctionOutTimeFlag':'no','correctionUseTime':'00:00:02'}
def check(name,condition):
 assert condition,name
 evidence.append({'check':name,'passed':True})

evidence=[]
action=sys.argv[1]
if action=='before':
 if STATE.exists():
  state=json.loads(STATE.read_text());assert state['owner']=='BF-057' and not state.get('originalRecord'),'禁止覆盖已完成夹具'
 else:
  mobile='1990000'+str(secrets.randbelow(10000)).zfill(4)
  assert mysql("SELECT COUNT(*) FROM student_info WHERE mobile='"+mobile+"'")=='0'
  state={'mobile':mobile,'owner':'BF-057'}
 with gzip.open(OUT.parents[2]/'sql-backup/20261024-213436/question_info.20261024-213436.jsonl.gz','rt') as f:
  state['question']=next(q for q in map(json.loads,f) if q.get('course_code')=='math' and q.get('publish_status')=='publish' and q.get('question_type')=='1' and q.get('question_classify')=='knowledge_point')
 login();mode(True);record=wrong()
 call('/do_question_correction',correction(record,'bf057-before'))
 check('原版开启自动移除后题目隐藏',str(record) not in ids())
 mode(False)
 check('原版关闭开关后同一条错题重新出现（缺陷复现）',str(record) in ids())
 mode(True);state['originalRecord']=str(record)
 STATE.write_text(json.dumps(state));STATE.chmod(0o600)
 (OUT/'before.json').write_text(json.dumps({'studentId':state['studentId'],'questionId':state['question']['question_id'],'recordId':str(record),'checks':evidence},ensure_ascii=False,indent=2)+'\n')
else:
 state=json.loads(STATE.read_text());assert state['owner']=='BF-057'
 if action=='after':
  login();mode(True)
  check('迁移保留已移出的历史题',state['originalRecord'] not in ids())
  first=wrong();before_count=book()['totalErrorCount'];req=correction(first,'bf057-after-'+secrets.token_hex(6))
  call('/do_question_correction',req);mode(False);login()
  check('关闭开关并重新登录后已移出题不恢复',str(first) not in ids())
  check('移出后当前错题数量减少',book()['totalErrorCount']==before_count-1)
  new=wrong();off_req=correction(new,'bf057-off-'+secrets.token_hex(6));call('/do_question_correction',off_req)
  check('关闭开关时订正成功仍保留并标记',any(str(q['doQuestionId'])==str(new) and q['corrected'] for q in book()['questions']))
  mode(True);call('/do_question_correction',off_req)
  check('开启开关和重试原请求不会追溯删除已保留题',str(new) in ids())
  call('/do_question_correction',correction(new,'bf057-new-'+secrets.token_hex(6)))
  check('开启后的新订正会真正移出',str(new) not in ids())
  newest=wrong();call('/do_question_correction',req);call('/do_question_correction',correction(first,'bf057-late-'+secrets.token_hex(6)))
  check('再次做错重新入本且旧订正不会误删',str(newest) in ids())
  check('原始答题历史仍保留',int(mysql('SELECT COUNT(*) FROM do_question_info WHERE student_id='+str(state['studentId'])))==4)
  state['e2eRecord']=str(newest);STATE.write_text(json.dumps(state));STATE.chmod(0o600)
  (OUT/'after.json').write_text(json.dumps({'studentId':state['studentId'],'questionId':state['question']['question_id'],'checks':evidence},ensure_ascii=False,indent=2)+'\n')
 elif action=='seed':
  login();mode(True);state['e2eRecord']=str(wrong());STATE.write_text(json.dumps(state));STATE.chmod(0o600)
 else: raise ValueError('unknown action')
print(action+': '+str(len(evidence))+' checks passed; credentials retained only in private /tmp state')
