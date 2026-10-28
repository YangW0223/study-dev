import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8903';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-question-drawer-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8903,strictPort:true,open:false}});
const result={steps:[],requests:[],errors:[],writes:[],mockSubmissions:[]};
const pending=[];const rules=[];
const check=(v,m)=>{if(!v)throw new Error(m);};
const pages=[['/course/question','/question/page','questionId'],['/course/content','/content/page','contentId'],['/course/video','/video/page','videoId'],['/system/msg/info','/sys_msg/page','msgId']];
const question=id=>({questionId:id,courseCode:'math',questionClassify:'module',questionDifficulty:'1',questionType:'1',questionContent:id==='fixture-2'?'<p>当前题目B</p>':'<p>原始题目A<img src="'+origin+'/old.png"></p>',questionOptions:[{label:'A',value:'<p>2</p>'},{label:'B',value:'<p>3</p>'}],questionAnswer:'A',questionAnalysis:'<p>原解析</p>',knowledgePointIds:[id==='fixture-2'?'point-2':'point-1'],source:'合成验证来源',chapterName:'第一章',nodeName:'第一节',specialtyName:'',realYear:'',simulationDifficulty:''});
const wait=async(fn,msg)=>{for(let i=0;i<100;i++){if(await fn())return;await new Promise(r=>setTimeout(r,50));}throw new Error(msg);};
let browser,page,permissions=true;
try{
 await server.listen();browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 await context.addCookies([{name:'study-back:token',value:'fixture-only',url:origin}]);
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();if(url.pathname==='/old.png')return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6pP8AAAAASUVORK5CYII=','base64')});if(!url.pathname.startsWith('/api/'))return route.continue();
  const path=url.pathname.slice(4);result.requests.push({path,method:req.method(),params:Object.fromEntries(url.searchParams)});const rule=rules.find(r=>path.startsWith(r.path));if(rule?.mode==='hold'){pending.push({route,path});return;}if(rule?.mode==='error'||rule?.mode==='forbidden'){return route.fulfill({status:rule.mode==='forbidden'?403:500,contentType:'application/json',body:JSON.stringify({code:1,msg:'受控读取失败'})});}if(path==='/question'&&req.method()==='PUT'){result.mockSubmissions.push(req.postDataJSON());pending.push({route,path});return;}if(path.startsWith('/sys_file/batch_name/')&&req.method()==='DELETE'){pending.push({route,path});return;}if(req.method()!=='GET'){result.writes.push({path,method:req.method()});return route.abort();}
  let data=[];
  if(path==='/sys_user/current_info')data={userId:'fixture',name:'批量选择验证',username:'fixture',permissions:permissions?['question_edit','question_del','question_add','question_import','content_add','content_del','video_del','video_upload','sys_msg_del']:[],roleIds:[],avatarUrl:''};
  else if(path==='/sys_menu/user_tree')data=pages.map(([path],i)=>({path,name:'fixture.'+i,meta:{title:['题目管理','内容管理','视频管理','消息内容'][i],isKeepAlive:false}}));
  else if(path==='/course/navs')data=[{courseCode:'math',courseName:'数学'}];
  else if(path.startsWith('/sys_dict_item/label/'))data={question_classify:[{label:'模块',value:'module'}],question_type:[{label:'单选',value:'1'}],question_difficulty:[{label:'L1',value:'1'}]}[path.split('/').at(-1)]||[];
  else if(/^\/question\/fixture-[12]$/.test(path))data=question(path.split('/').at(-1));
  else if(path.startsWith('/knowledge/tree/'))data=[{id:'point-1',nodeName:'测试知识点',knowledgeType:'knowledge_point',knowledgeTypeDesc:'知识点'}];
  else if(path.startsWith('/knowledge/select/'))data=[{knowledgePointId:path.endsWith('point-2')?'point-2':'point-1',knowledgePointName:path.endsWith('point-2')?'知识点B':'知识点A'}];
  else if(path.endsWith('/page')){
   const entry=pages.find(x=>x[1]===path);data={list:entry?[1,2,3].map(i=>({[entry[2]]:'fixture-'+i,questionContent:'题目摘要'+i,source:'来源'+i,videoName:'视频'+i,title:'内容'+i,msgTitle:'消息'+i,contentType:'article',publishStatus:'not_publish',publishStatusDesc:'未发布'})):[],total:entry?3:0};
  }else if(path.endsWith('count'))data=0;
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});
 });
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
 await page.goto(origin+'/course/question',{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.question-table .el-table__row').first().waitFor();await page.waitForLoadState('networkidle');

 await page.locator('.question-table .el-table__row').first().getByRole('button',{name:/更\s*新/}).click();
 const drawer=page.locator('.question-form-drawer:visible');await drawer.waitFor();
 await page.evaluate(()=>{let c=document.querySelector('.question-form-drawer').__vueParentComponent;while(c&&!c.exposed?.openDialog)c=c.parent;if(!c)throw new Error('题目实例不可用');window.questionForm=c;});
 const open=id=>page.evaluate(id=>window.questionForm.exposed.openDialog(id),id);
 const close=async()=>{await drawer.locator('.dialog-footer button').first().click();await drawer.waitFor({state:'hidden'});await page.mouse.move(300,700);};
 const confirm=()=>drawer.locator('.dialog-footer button').last();
 const content=()=>page.evaluate(()=>window.questionForm.setupState.form.questionContent);
 const points=()=>page.evaluate(()=>window.questionForm.setupState.knowledgePoints.map(x=>x.knowledgePointId));
 const ready=async(text)=>{await wait(async()=>await content()===text&&!await confirm().isDisabled(),'题目未就绪 '+text);};
 const resolve=async(entry,data,status=200)=>entry.route.fulfill({status,contentType:'application/json',body:JSON.stringify(status===200?{code:0,data}:{code:1,msg:'受控读取失败'})});

 const initial=question('fixture-1').questionContent;await ready(initial);
 const editor=drawer.locator('.editor-content').first();await editor.waitFor();
 const clearAndType=async()=>{await editor.focus();await editor.press('Meta+A');await editor.press('Backspace');await editor.pressSequentially('新的合成题干');await wait(async()=>(await content()).includes('新的合成题干')&&!(await content()).includes('old.png'),'输入未清除旧图');};
 const saves=()=>result.requests.filter(x=>x.path==='/question'&&x.method==='PUT').length;
 const deletes=()=>result.requests.filter(x=>x.path.startsWith('/sys_file/batch_name/')&&x.method==='DELETE').length;
 const take=path=>pending.splice(pending.findIndex(x=>x.path===path),1)[0];
 const deletePending=()=>pending.find(x=>x.path.startsWith('/sys_file/batch_name/'));
 // Save failure must leave existing server files alone and preserve input.
 await clearAndType();await confirm().click();await wait(()=>saves()===1,'未提交');
 check(deletes()===0,'保存完成前删了原图');
 const readonly=await drawer.locator('.editor-content').evaluateAll(nodes=>nodes.every(el=>el.getAttribute('contenteditable')==='false'));
 check(readonly,'保存期间富文本仍可编辑');check(await drawer.locator('.option-status').evaluateAll(nodes=>nodes.every(el=>el.disabled)),'答案仍可修改');
 check(await drawer.locator('.add-option-btn').isDisabled(),'仍可添加选项');
 check(await drawer.getByPlaceholder('请输入来源或引用文件').isDisabled(),'基础字段未锁定');
 await resolve(take('/question'),null,500);await wait(async()=>!await confirm().isDisabled(),'失败未恢复');
 check(deletes()===0&&(await content()).includes('新的合成题干'),'保存失败删图或丢失输入');
 result.steps.push({name:'保存等待不删原图，所有字段只读；失败保留输入与原图'});
 // Retry succeeds first; only then may cleanup start.
 await confirm().click();await wait(()=>saves()===2,'重试未提交');check(deletes()===0,'重试成功前删图');
 await resolve(take('/question'),true);await wait(()=>!!deletePending(),'保存成功后未清理旧图');
 check(deletes()===1&&result.mockSubmissions.length===2,'清理或提交次数不正确');
 await resolve(take(deletePending().path),true);await drawer.waitFor({state:'hidden'});
 result.steps.push({name:'保存成功后才清理，失败重试不重复写入'});
 // A successful record must not be represented as failed when file cleanup fails.
 await open('fixture-1');await ready(initial);await clearAndType();await confirm().click();await wait(()=>saves()===3,'第二次保存未开始');
 await resolve(take('/question'),true);await wait(()=>!!deletePending(),'第二次清理未开始');
 await resolve(take(deletePending().path),null,500);await drawer.waitFor({state:'hidden'});
 await page.getByText('题目已保存，旧图片清理未完成',{exact:true}).waitFor();check(saves()===3,'清理失败触发重新保存');
 result.steps.push({name:'清理失败仍完成保存，说明清理未完成，不重复提交'});
 // Native keyboard answer controls remain usable after unlocking.
 await page.waitForTimeout(3400);await open('fixture-1');await ready(initial);
 for(const width of [1440,360]){await page.setViewportSize({width,height:700});await page.waitForTimeout(350);const badge=drawer.locator('.option-status').nth(1);await badge.scrollIntoViewIfNeeded();const b=await badge.boundingBox();check(b&&b.x>=0&&b.x+b.width<=width+1,'答案操作超出视口');check(await badge.getAttribute('aria-pressed')==='false','答案切换状态不正确');await drawer.screenshot({path:join(dir,'answers-'+width+'.png')});result.steps.push({name:'答案按钮布局和状态',width,bounds:b});}await page.setViewportSize({width:1440,height:900});
 const answerB=drawer.getByRole('button',{name:'将选项 B 设为正确答案',exact:true});await answerB.focus();await answerB.press('Enter');
 check(await page.evaluate(()=>window.questionForm.setupState.form.questionAnswer)==='B','Enter无法设置答案');
 await drawer.getByRole('button',{name:'取消选项 B 的正确答案',exact:true}).press('Space');check(await page.evaluate(()=>window.questionForm.setupState.form.questionAnswer)==='','Space无法取消答案');
 result.steps.push({name:'原生 Enter和空格设置或取消答案，状态一致'});
 // Session closure before async validation resolves cannot initiate writes.
 const before=saves();await page.evaluate(()=>{window.originalValidate=window.questionForm.setupState.formRef.validate;window.questionForm.setupState.formRef.validate=()=>new Promise(ok=>window.finishValidation=ok);void window.questionForm.setupState.clickConfirm();});
 await page.evaluate(()=>{window.questionForm.setupState.visible=false;window.finishValidation(true);});await page.waitForTimeout(200);
 check(saves()===before,'关闭后校验完成仍开始保存');await page.evaluate(()=>window.questionForm.setupState.formRef.validate=window.originalValidate);
 result.steps.push({name:'关闭会话后迟到校验不再发起写入'});
 // Already sent writes can finish, but do not start cleanup or notify after leaving.
 await open('fixture-1');await ready(initial);await clearAndType();await confirm().click();await wait(()=>saves()===before+1,'迟到保存未开始');
 await page.evaluate(()=>window.questionForm.setupState.visible=false);const deletedBefore=deletes();await resolve(take('/question'),true);await page.waitForTimeout(250);
 check(deletes()===deletedBefore&&await page.locator('.el-message').count()===0,'关闭后新发清理或弹迟到成功');
 result.steps.push({name:'已发保存关闭后完成，不追加清理或迟到提示'});
 check(!result.errors.length&&!result.writes.length,'有未拦截写入或页面错误');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
