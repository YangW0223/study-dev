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
const question=id=>({questionId:id,courseCode:'math',questionClassify:'module',questionDifficulty:'1',questionType:'1',questionContent:id==='fixture-2'?'<p>当前题目B</p>':'<p>原始题目A</p>',questionOptions:[{label:'A',value:'<p>2</p>'},{label:'B',value:'<p>3</p>'}],questionAnswer:'A',questionAnalysis:'<p>原解析</p>',knowledgePointIds:[id==='fixture-2'?'point-2':'point-1'],source:'合成验证来源',chapterName:'第一章',nodeName:'第一节',specialtyName:'',realYear:'',simulationDifficulty:''});
const wait=async(fn,msg)=>{for(let i=0;i<100;i++){if(await fn())return;await new Promise(r=>setTimeout(r,50));}throw new Error(msg);};
let browser,page,permissions=true;
try{
 await server.listen();browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 await context.addCookies([{name:'study-back:token',value:'fixture-only',url:origin}]);
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();if(!url.pathname.startsWith('/api/'))return route.continue();
  const path=url.pathname.slice(4);result.requests.push({path,method:req.method(),params:Object.fromEntries(url.searchParams)});const rule=rules.find(r=>path.startsWith(r.path));if(rule?.mode==='hold'){pending.push({route,path});return;}if(rule?.mode==='error'||rule?.mode==='forbidden'){return route.fulfill({status:rule.mode==='forbidden'?403:500,contentType:'application/json',body:JSON.stringify({code:1,msg:'受控读取失败'})});}if(path==='/question'&&req.method()==='PUT'){result.mockSubmissions.push(req.postDataJSON());pending.push(route);return;}if(req.method()!=='GET'){result.writes.push({path,method:req.method()});return route.abort();}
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
 await ready('<p>原始题目A</p>');await close();
 // Waiting reads cannot be submitted, including direct function entry.
 rules.push({path:'/question/fixture-1',mode:'hold'});await open('fixture-1');await wait(()=>pending.length===1,'未挂起详情');
 check(await confirm().isDisabled(),'详情等待时仍能确认');await drawer.getByText('正在加载表单…',{exact:true}).waitFor();
 await page.evaluate(()=>window.questionForm.setupState.clickConfirm());check(result.mockSubmissions.length===0,'未就绪已保存');
 rules.length=0;await resolve(pending.shift(),question('fixture-1'));await ready('<p>原始题目A</p>');
 result.steps.push({name:'详情等待提示、确认及函数入口保护'});await close();
 // Failure exposes its reason and reloads the same record.
 rules.push({path:'/question/fixture-1',mode:'error'});await open('fixture-1');
 await drawer.locator('.form-load-state__message').getByText('受控读取失败',{exact:true}).waitFor();check(await confirm().isDisabled(),'详情失败仍能保存');
 await drawer.screenshot({path:join(dir,'detail-error.png')});rules.length=0;await drawer.locator('.form-load-state button').click();await ready('<p>原始题目A</p>');
 result.steps.push({name:'详情失败显示原因并重试本题'});await close();
 rules.push({path:'/question/fixture-1',mode:'forbidden'});await open('fixture-1');await drawer.getByText('暂无访问权限，请联系管理员确认',{exact:true}).waitFor();
 check(await confirm().isDisabled(),'403仍能保存');rules.length=0;await drawer.locator('.form-load-state button').click();await ready('<p>原始题目A</p>');
 result.steps.push({name:'真实HTTP403反馈与重试'});await close();
 // The public open API can be called again before the first read returns.
 rules.push({path:'/question/fixture-1',mode:'hold'});await open('fixture-1');await wait(()=>pending.length===1,'未挂起旧题目');
 await open('fixture-2');await ready('<p>当前题目B</p>');rules.length=0;await resolve(pending.shift(),question('fixture-1'));await page.waitForTimeout(150);
 check(await content()==='<p>当前题目B</p>'&&JSON.stringify(await points())==='["point-2"]','旧详情覆盖新题目');
 result.steps.push({name:'旧题目详情迟到不覆盖当前题目及知识点'});await close();
 rules.push({path:'/knowledge/select/math/point-1',mode:'error'});await open('fixture-1');await drawer.getByText('受控读取失败',{exact:true}).waitFor();
 check(await confirm().isDisabled(),'关联知识点失败仍能保存');rules.length=0;await drawer.locator('.form-load-state button').click();await ready('<p>原始题目A</p>');
 check(JSON.stringify(await points())==='["point-1"]','重试丢失原关联');result.steps.push({name:'知识点依赖失败不就绪且重试恢复'});await close();
 rules.push({path:'/knowledge/select/math/point-1',mode:'hold'});await open('fixture-1');await wait(()=>pending.length===1,'未挂起旧知识点');
 await open('fixture-2');await ready('<p>当前题目B</p>');rules.length=0;await resolve(pending.shift(),[{knowledgePointId:'point-1',knowledgePointName:'迟到知识点A'}]);await page.waitForTimeout(150);
 check(await content()==='<p>当前题目B</p>'&&JSON.stringify(await points())==='["point-2"]','旧知识点污染当前编辑');result.steps.push({name:'旧知识点响应不覆盖新题目'});await close();
 rules.push({path:'/question/fixture-1',mode:'hold'});await open('fixture-1');await wait(()=>pending.length===1,'未挂起转新增详情');await open(undefined);
 rules.length=0;await resolve(pending.shift(),question('fixture-1'));await page.waitForTimeout(150);
 check(await content()===''&&await page.evaluate(()=>window.questionForm.setupState.form.questionId)===''&&JSON.stringify(await points())==='[]','转新增残留旧题数据');
 check(!await confirm().isDisabled(),'新增未就绪');await close();result.steps.push({name:'编辑转新增无旧主键、题面或知识点'});
 rules.push({path:'/question/fixture-1',mode:'hold'});await open('fixture-1');await wait(()=>pending.length===1,'未挂起关闭详情');await close();rules.length=0;
 await resolve(pending.shift(),null,500);await open('fixture-2');await ready('<p>当前题目B</p>');check(await drawer.locator('.form-load-state').count()===0,'旧失败污染重开');result.steps.push({name:'关闭后的旧失败不污染重开'});
 check(!result.errors.length&&!result.writes.length&&!result.mockSubmissions.length,'存在页面错误或业务写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
