import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8903';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-question-drawer-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8903,strictPort:true,open:false}});
const result={steps:[],requests:[],errors:[],writes:[],mockSubmissions:[]};
const pending=[];const rules=[{path:'/course/navs',mode:'error'},{path:'/specialty_question/names',mode:'error'},{path:'/real_question/years',mode:'error'}];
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
  else if(path==='/specialty_question/names')data=['专项A'];
  else if(path==='/real_question/years')data=['2026'];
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
 await ready('<p>原始题目A</p>');

 const editor=drawer.locator('[contenteditable="true"]').first();await editor.waitFor();await editor.fill('候选项重试保留的题干');await wait(async()=>(await content()).includes('候选项重试保留的题干'),'输入未同步');const editedBaseline=await content();result.editedBaseline=editedBaseline;
 const errors=drawer.locator('.question-candidate-errors');await errors.waitFor();check(await errors.locator('.question-candidate-error').count()===3,'候选项失败未分别呈现');
 for(const width of [700,360]){await page.setViewportSize({width,height:600});await page.waitForTimeout(350);await drawer.locator('.el-drawer__body').evaluate(el=>el.scrollTop=0);const bounds=await errors.locator('.question-candidate-error').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,client:el.clientWidth,scroll:el.scrollWidth};}));check(bounds.every(r=>r.left>=0&&r.right<=width+1&&r.scroll<=r.client+1),'窄屏候选错误越界');await drawer.screenshot({path:join(dir,'candidate-errors-'+width+'.png')});}await page.setViewportSize({width:1440,height:900});
 result.steps.push({name:'700和360px错误原因及重试入口不溢出'});
 const detailReads=()=>result.requests.filter(x=>x.path==='/question/fixture-1').length;
 const beforeDetails=detailReads();await drawer.screenshot({path:join(dir,'candidate-errors.png')});
 rules.splice(rules.findIndex(x=>x.path==='/course/navs'),1);rules.push({path:'/course/navs',mode:'hold'});
 await errors.getByRole('button',{name:'重试课程选项',exact:true}).click();await wait(()=>pending.length===1,'未挂起课程重试');
 await page.evaluate(()=>window.questionForm.setupState.loadCandidate('courses'));check(pending.length===1,'重复课程读取');
 check(await errors.locator('.question-candidate-error').count()===2,'课程读取中污染其他失败');
 rules.splice(rules.findIndex(x=>x.path==='/course/navs'),1);await resolve(pending.shift(),[{courseCode:'math',courseName:'数学'}]);
 await wait(()=>page.evaluate(()=>window.questionForm.setupState.courses.length===1),'课程未恢复');
 check(await content()===editedBaseline&&detailReads()===beforeDetails,'重试重置编辑或重读详情');
 result.steps.push({name:'三类失败分项提示；课程独立重试防重复并保留编辑'});
 rules.splice(rules.findIndex(x=>x.path==='/specialty_question/names'),1);await errors.getByRole('button',{name:'重试专项名称',exact:true}).click();
 await wait(async()=>await errors.locator('.question-candidate-error').count()===1,'专项重试未清理该项');
 rules.splice(rules.findIndex(x=>x.path==='/real_question/years'),1);await errors.getByRole('button',{name:'重试真题年份',exact:true}).click();await errors.waitFor({state:'hidden'});
 check(await content()===editedBaseline&&JSON.stringify(await points())==='["point-1"]','候选重试丢失题干或知识点');result.steps.push({name:'专项和年份单独恢复，不改题干、答案和知识点'});
 // Course candidates and free-text autocomplete remain usable after retries.
 const courseField=drawer.locator('.el-form-item').filter({has:page.locator('label').getByText('课程',{exact:true})});await courseField.locator('.el-select').click();await page.getByRole('option',{name:'数学',exact:true}).last().click();
 const special=drawer.getByPlaceholder('请输入专项名称');await special.fill('专');await page.getByText('专项A',{exact:true}).last().click();
 const year=drawer.getByPlaceholder('请选择真题年份');await year.fill('20');await page.getByText('2026',{exact:true}).last().click();
 check(await page.evaluate(()=>{const f=window.questionForm.setupState.form;return f.courseCode==='math'&&f.specialtyName==='专项A'&&f.realYear==='2026';}),'恢复候选项不可选');result.steps.push({name:'恢复后课程选择和专项、年份自动完成可用'});
 check(!result.errors.length&&!result.writes.length&&!result.mockSubmissions.length,'存在页面错误或业务写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
