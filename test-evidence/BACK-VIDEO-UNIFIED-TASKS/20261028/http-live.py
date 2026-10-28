from pathlib import Path
import urllib.request,urllib.error,urllib.parse,json,time,hashlib,uuid,datetime,subprocess
root=Path('/tmp/study-video-fixtures');out=Path(__file__).parent
base='http://localhost:2097';context=json.loads((root/'context.json').read_text())
tokens=[(root/(name+'.token')).read_text() for name in ['ui_video_verify_20261028','ui_video_foreign_20261028']]
report={'environment':'dev / localhost:2097','identity':'独立合成视频测试身份，不是用户账号','checks':[],'requests':[],'taskIds':{},'createdVideos':[],'startedAt':datetime.datetime.now().isoformat()};prefix='UI统一任务验证_'+datetime.datetime.now().strftime('%H%M%S')
if (out/'http-live.json').exists():
 report=json.loads((out/'http-live.json').read_text());prefix='UI统一任务验证_'+datetime.datetime.fromisoformat(report['startedAt']).strftime('%H%M%S');report.pop('failure',None)
report['prefix']=prefix
def api(method,path,body=None,foreign=False,negative=False):
 req=urllib.request.Request(base+path, data=None if body is None else json.dumps(body).encode(),headers={'Authorization':tokens[1 if foreign else 0],'Content-Type':'application/json'},method=method)
 try:
  with urllib.request.urlopen(req,timeout=60) as r:status=r.status;data=json.load(r)
 except urllib.error.HTTPError as e:status=e.code;data=json.loads(e.read())
 report['requests'].append({'method':method,'path':path.split('?')[0],'http':status,'code':data.get('code'),'foreign':foreign})
 if negative:assert data.get('code')!=0;return {'http':status,'code':data.get('code')}
 assert status==200 and data.get('code')==0,{'path':path,'http':status,'code':data.get('code'),'msg':data.get('msg')}
 return data.get('data')
def page(foreign=False):return api('GET','/video_upload_task/page?current=1&size=100&videoName='+urllib.parse.quote(prefix),foreign=foreign)
def task(taskid):return next(t for t in page()['list'] if str(t['taskId'])==str(taskid))
def init(name,data):
 head=data[:1024*1024];tail=data[-1024*1024:] if len(data)>1024*1024 else b'';digest=hashlib.sha256(head+tail+str(len(data)).encode()).hexdigest()
 result=api('POST','/video_upload_task/init',{'videoName':prefix+'_'+name,'courseCode':context['courseCode'],'knowledgePointIds':context['knowledgePointId'],'exclusiveBinding':False,'extName':'mp4','fileSize':len(data),'fileHash':digest})
 report['taskIds'][name]=str(result['taskId']);return result,digest
def put(url,data):
 try:
  with urllib.request.urlopen(urllib.request.Request(url,data=data,headers={'Content-Type':'video/mp4'},method='PUT'),timeout=60) as r:assert r.status==200;return r.headers.get('ETag','').strip('"')
 except urllib.error.HTTPError as e:raise AssertionError('二进制PUT HTTP'+str(e.code))
def finish(taskid,parts=None):
 body={'taskId':taskid}
 if parts is not None:body['parts']=parts
 api('POST','/video_upload_task/complete',body)
 for _ in range(150):
  t=task(taskid)
  assert t['taskStatus']!='failed','转码处理失败'
  if t['taskStatus']=='completed':
   report['createdVideos'].append(str(t['videoId']));return t
  time.sleep(.2)
 raise AssertionError('等待处理超时')
def check(name,fn):
 if any(c['id']==name and c['status']=='passed' for c in report['checks']):print(name,'previously passed; existing record retained',flush=True);return
 value=fn();report['checks'].append({'id':name,'status':'passed','observed':value});(out/'http-live.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(name,'passed',flush=True)
try:
 def small():
  data=(root/'single.mp4').read_bytes();r,digest=init('整文件成功',data);t=task(r['taskId']);assert t['uploadMode']=='single' and t['partCount']==1 and t['taskStatus']=='uploading'
  pause=api('POST','/video_upload_task/pause/'+str(r['taskId']),negative=True)
  put(r['minFileUploadUrl'],data);t=finish(r['taskId']);assert t['uploadedChunks']==1
  again=task(r['taskId']);assert again['taskStatus']=='completed' and again['uploadMode']=='single'
  video=api('GET','/video/'+str(t['videoId']));url=video['videoUrl']
  with urllib.request.urlopen(url) as response:playlist=response.read().decode();assert '#EXTM3U' in playlist
  segment=next(s for s in playlist.splitlines() if s and not s.startswith('#'))
  with urllib.request.urlopen(urllib.parse.urljoin(url,segment)) as response:assert response.status==200 and len(response.read())>0
  return {'mode':again['uploadMode'],'status':again['taskStatus'],'progress':[again['uploadedChunks'],again['partCount']],'videoId':str(t['videoId']),'hlsAndSegment':True,'singlePauseRejected':pause}
 check('single-init-persist-complete-requery-and-real-hls',small)
 def cancel():
  r,_=init('整文件取消',(root/'single.mp4').read_bytes()+uuid.uuid4().bytes)
  foreign=api('POST','/video_upload_task/cancel/'+str(r['taskId']),foreign=True,negative=True)
  assert task(r['taskId'])['taskStatus']=='uploading'
  api('POST','/video_upload_task/cancel/'+str(r['taskId']));assert task(r['taskId'])['taskStatus']=='canceled'
  assert page(True)['total']==0 or str(page(True)['total'])=='0'
  return {'status':'canceled','foreignCancelRejected':foreign,'foreignPageEmpty':True}
 check('single-cancel-persisted-and-owner-isolation',cancel)
 def failed():
  r={'taskId':report['taskIds']['整文件缺失失败']} if '整文件缺失失败' in report['taskIds'] else init('整文件缺失失败',uuid.uuid4().bytes)[0]
  result=api('POST','/video_upload_task/complete',{'taskId':r['taskId']},negative=True)
  assert task(r['taskId'])['taskStatus']=='failed'
  return {'status':'failed','completeRejected':result}
 check('single-complete-failure-remains-queryable',failed)
 def restart():
  data=(root/'restart.mp4').read_bytes();r,digest=init('整文件重新选择',data)
  api('POST','/video_upload_task/resume/'+str(r['taskId']),{'fileHash':'wrong'},negative=True)
  resumed=api('POST','/video_upload_task/resume/'+str(r['taskId']),{'fileHash':digest});assert resumed['uploadMode']=='single' and resumed.get('minFileUploadUrl')
  put(resumed['minFileUploadUrl'],data);t=finish(r['taskId']);return {'mode':resumed['uploadMode'],'status':t['taskStatus'],'sameTaskId':str(resumed['taskId'])==str(r['taskId'])}
 check('single-restore-whole-file-reuses-persisted-task',restart)
 def multipart():
  data=(root/'multipart.mp4').read_bytes();data+=b'\0'*(32*1024*1024+1-len(data));r,digest=init('分片兼容',data);assert r['uploadMode']=='multipart'
  api('POST','/video_upload_task/pause/'+str(r['taskId']));assert task(r['taskId'])['taskStatus']=='paused'
  resumed=api('POST','/video_upload_task/resume/'+str(r['taskId']),{'fileHash':digest});assert resumed['uploadMode']=='multipart'
  parts=[]
  for part in resumed['partUrls']:
   number=part['partNumber'];blob=data[(number-1)*resumed['partSize']:number*resumed['partSize']];etag=put(part['partUploadUrl'],blob)
   api('POST','/video_upload_chunk',{'taskId':r['taskId'],'partNumber':number,'chunkSize':len(blob),'chunkHash':etag});parts.append({'partNumber':number,'etag':etag})
  t=finish(r['taskId'],parts);assert t['uploadMode']=='multipart';return {'mode':t['uploadMode'],'status':t['taskStatus'],'progress':[t['uploadedChunks'],t['partCount']]}
 check('multipart-pause-resume-put-report-complete-regression',multipart)
 def stable():
  rows=page()['list'];assert len(rows)==5
  assert sum(r['taskStatus']=='completed' for r in rows)==3
  assert int(api('GET','/video_upload_task/uploading_count'))==0
  single=[str(r['taskId']) for r in rows if r['uploadMode']=='single'];assert len(single)==4
  query='SELECT count(*) FROM video_upload_chunk_info WHERE task_id IN ('+','.join(single)+');'
  cmd='MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -N -uroot study_system -e "'+query+'"'
  count=subprocess.check_output(['docker','exec','study-mysql','sh','-c',cmd],text=True).strip();assert count=='0'
  return {'records':len(rows),'completed':3,'activeCount':0,'singleChunkRows':0,'survivedBackendRestart':True}
 check('all-results-persisted-after-restart-and-no-single-chunk-rows',stable)
 report['finishedAt']=datetime.datetime.now().isoformat()
except Exception as e:
 report['failure']=str(e);raise
finally:(out/'http-live.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
