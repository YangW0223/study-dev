import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8903';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-question-drawer-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8903,strictPort:true,open:false}});
const result={steps:[],requests:[],errors:[],writes:[],mockSubmissions:[]};
const pending=[];
const check=(v,m)=>{if(!v)throw new Error(m);};
const pages=[['/course/question','/question/page','questionId'],['/course/content','/content/page','contentId'],['/course/video','/video/page','videoId'],['/system/msg/info','/sys_msg/page','msgId']];
let browser,page,permissions=true;
try{
 await server.listen();browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 await context.addCookies([{name:'study-back:token',value:'fixture-only',url:origin}]);
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();if(!url.pathname.startsWith('/api/'))return route.continue();
  const path=url.pathname.slice(4);if(path==='/question'&&req.method()==='PUT'){result.mockSubmissions.push(req.postDataJSON());pending.push(route);return;}if(req.method()!=='GET'){result.writes.push({path,method:req.method()});return route.abort();}
  let data=[];
  if(path==='/sys_user/current_info')data={userId:'fixture',name:'批量选择验证',username:'fixture',permissions:permissions?['question_edit','question_del','question_add','question_import','content_add','content_del','video_del','video_upload','sys_msg_del']:[],roleIds:[],avatarUrl:''};
  else if(path==='/sys_menu/user_tree')data=pages.map(([path],i)=>({path,name:'fixture.'+i,meta:{title:['题目管理','内容管理','视频管理','消息内容'][i],isKeepAlive:false}}));
  else if(path==='/course/navs')data=[{courseCode:'math',courseName:'数学'}];
  else if(path.startsWith('/sys_dict_item/label/'))data={question_classify:[{label:'模块',value:'module'}],question_type:[{label:'单选',value:'1'}],question_difficulty:[{label:'L1',value:'1'}]}[path.split('/').at(-1)]||[];
  else if(path==='/question/fixture-1')data={questionId:'fixture-1',courseCode:'math',questionClassify:'module',questionDifficulty:'1',questionType:'1',questionContent:'<p>原始题干：计算 1 + 1</p>',questionOptions:[{label:'A',value:'<p>2</p>'},{label:'B',value:'<p>3</p>'}],questionAnswer:'A',questionAnalysis:'<p>原解析</p>',knowledgePointIds:['point-1'],source:'合成验证来源',chapterName:'第一章',nodeName:'第一节',specialtyName:'',realYear:'',simulationDifficulty:''};
  else if(path.startsWith('/knowledge/tree/'))data=[{id:'point-1',nodeName:'测试知识点',knowledgeType:'knowledge_point',knowledgeTypeDesc:'知识点'}];
  else if(path.startsWith('/knowledge/select/'))data=[{knowledgePointId:'point-1',knowledgePointName:'测试知识点'}];
  else if(path.endsWith('/page')){
   const entry=pages.find(x=>x[1]===path);data={list:entry?[1,2,3].map(i=>({[entry[2]]:'fixture-'+i,questionContent:'题目摘要'+i,source:'来源'+i,videoName:'视频'+i,title:'内容'+i,msgTitle:'消息'+i,contentType:'article',publishStatus:'not_publish',publishStatusDesc:'未发布'})):[],total:entry?3:0};result.requests.push({path,params:Object.fromEntries(url.searchParams)});
  }else if(path.endsWith('count'))data=0;
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});
 });
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
 await page.goto(origin+'/course/question',{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.question-table .el-table__row').first().waitFor();await page.waitForLoadState('networkidle');
 await page.locator('.question-table .el-table__row').first().getByRole('button',{name:/更\s*新/}).click();
 const dialog=page.locator('.question-form-drawer:visible');await dialog.waitFor();await dialog.locator('[contenteditable="true"]').first().waitFor();await page.waitForLoadState('networkidle');
 const sections=await dialog.locator('.question-form-section h2').allTextContents();
 check(JSON.stringify(sections)===JSON.stringify(['基础信息','题干','选项与答案','解析','知识点与适用范围']),'分区顺序不正确');
 check(await dialog.locator('[contenteditable="true"]').count()===4,'真实富文本编辑器未正常加载');
 for(const [width,height]of [[1440,900],[1280,600],[700,600],[360,600]]){
  await page.setViewportSize({width,height});await page.waitForFunction(({width,height})=>{const el=document.querySelector('.question-form-drawer');if(!el)return false;const r=el.getBoundingClientRect();return Math.abs(r.width-Math.min(1120,width-16))<1&&Math.abs(r.height-height)<1&&Math.abs(r.right-width)<1&&Math.abs(r.x-(width-Math.min(1120,width-16)))<1;},{width,height});
  for(const position of ['top','bottom']){
   await dialog.locator('.el-drawer__body').evaluate((el,position)=>{el.scrollTop=position==='top'?0:el.scrollHeight;},position);
   const layout=await dialog.evaluate(el=>{const r=el.getBoundingClientRect(),f=el.querySelector('.el-drawer__footer').getBoundingClientRect(),body=el.querySelector('.el-drawer__body');return {x:r.x,right:r.right,y:r.y,bottom:r.bottom,footerY:f.y,footerBottom:f.bottom,scrollHeight:body.scrollHeight,bodyHeight:body.clientHeight,columns:getComputedStyle(el.querySelector('.question-basic-fields')).gridTemplateColumns.split(' ').length};});
   check(layout.x>=15&&layout.right<=width+1&&layout.y>=0&&layout.bottom<=height+1&&layout.footerY>=layout.y&&layout.footerBottom<=height,'抽屉或底部按钮不可达 '+JSON.stringify({width,height,position,layout}));
   check(Math.abs((layout.right-layout.x)-Math.min(1120,width-16))<2,'抽屉宽度不符合方案');
   check(layout.columns===(width<768?1:2),'基础字段列数不正确');
   result.steps.push({name:'分区与正文滚动后的固定操作',width,height,position,layout});
  }
  await dialog.screenshot({path:join(dir,'editor-'+width+'.png')});
  if(width===360){
   await dialog.locator('.question-form-section[aria-label="选项与答案"] h2').scrollIntoViewIfNeeded();
   const optionLayout=await dialog.locator('.option-row').first().evaluate(el=>{const row=el.getBoundingClientRect(),editor=el.querySelector('.option-editor-wrap').getBoundingClientRect();return {rowWidth:row.width,editorWidth:editor.width};});
   check(Math.abs(optionLayout.rowWidth-optionLayout.editorWidth)<1,'手机选项编辑器未独占整行');
   await dialog.screenshot({path:join(dir,'options-mobile.png')});
  }
 }
 await page.setViewportSize({width:1440,height:900});
 const editor=dialog.locator('[contenteditable="true"]').first();
 await editor.click();await dialog.locator('.formula-btn').first().click();
 const formula=page.locator('.vue-mathjax-beautiful-overlay.show').last();await formula.waitFor();
 await formula.locator('.latex-input').fill('x^2+1');
 await formula.getByRole('button',{name:'插入公式',exact:true}).click();await formula.waitFor({state:'hidden'});
 await editor.locator('[data-latex]').first().waitFor();
 result.steps.push({name:'真实公式弹层可输入、插入并返回题目抽屉'});
 await dialog.locator('.dialog-footer button').first().click();await dialog.waitFor({state:'hidden'});
 await page.locator('.question-table .el-table__row').first().getByRole('button',{name:/更\s*新/}).click();await dialog.waitFor();await editor.waitFor();await page.waitForLoadState('networkidle');
 const knowledgeField=dialog.locator('.el-form-item').filter({has:page.locator('label').getByText('知识点',{exact:true})});
 await knowledgeField.locator('.el-select').click();
 const knowledgeDialog=page.getByRole('dialog',{name:'选择知识点',exact:true});await knowledgeDialog.waitFor();
 await knowledgeDialog.getByPlaceholder('请输入知识名称').fill('测试');
 await knowledgeDialog.getByText('测试知识点',{exact:true}).waitFor();
 await knowledgeDialog.getByRole('button',{name:/取\s*消/}).click();await knowledgeDialog.waitFor({state:'hidden'});
 check(await dialog.isVisible(),'知识点选择返回后题目抽屉丢失');
 result.steps.push({name:'抽屉内知识点弹层可输入筛选并取消返回'});
 await editor.fill('');
 await dialog.locator('.el-drawer__footer').getByRole('button',{name:/确\s*认/}).click();await page.waitForTimeout(300);
 check(!result.mockSubmissions.length&&await dialog.locator('.el-form-item__error').getByText('题目内容不能为空',{exact:true}).count()>0,'必填校验不正确');
 result.steps.push({name:'必填校验不提交且定位错误'});
 await editor.fill('更新后的合成题干');
 await page.evaluate(()=>{const buttons=document.querySelectorAll('.question-form-drawer .dialog-footer button');buttons[1].click();buttons[1].click();});
 for(let i=0;i<50&&!pending.length;i++)await page.waitForTimeout(50);
 check(result.mockSubmissions.length===1&&pending.length===1,'连续点击重复提交');
 check(await dialog.locator('.dialog-footer button').last().isDisabled()&&await dialog.locator('.dialog-footer button').first().isDisabled(),'提交中操作未锁定');
 await page.keyboard.press('Escape');await page.mouse.click(5,5);check(await dialog.isVisible(),'提交中仍可由 Esc 或遮罩关闭');
 await pending.shift().fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:1,msg:'受控保存失败'})});await page.waitForTimeout(250);
 check(await dialog.isVisible()&&(await editor.innerText()).includes('更新后的合成题干'),'失败丢失输入或关闭抽屉');
 result.steps.push({name:'保存防重复及模拟失败保留输入'});
 await dialog.locator('.dialog-footer button').last().click();for(let i=0;i<50&&!pending.length;i++)await page.waitForTimeout(50);
 check(result.mockSubmissions.length===2,'失败后无法重试');
 check(result.mockSubmissions.every(x=>x.questionContent.includes('更新后的合成题干')&&x.questionAnswer==='A'&&x.knowledgePointIds[0]==='point-1'),'保存参数丢失');
 await pending.shift().fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,data:true})});await dialog.waitFor({state:'hidden'});
 result.steps.push({name:'模拟重试成功且字段保持'});
 check(!result.errors.length&&!result.writes.length,'存在页面错误或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
