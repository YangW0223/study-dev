import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8896';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-continuous-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8896,strictPort:true,open:false}});
const result={steps:[],requests:[],errors:[],writes:[]};
const check=(v,m)=>{if(!v)throw new Error(m);};
const pages=[['/course/question','/question/page','questionId'],['/course/content','/content/page','contentId'],['/course/video','/video/page','videoId'],['/system/msg/info','/sys_msg/page','msgId']];
let browser,page,permissions=true;
try{
 await server.listen();browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 await context.addCookies([{name:'study-back:token',value:'fixture-only',url:origin}]);
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();if(!url.pathname.startsWith('/api/'))return route.continue();
  const path=url.pathname.slice(4);if(req.method()!=='GET'){result.writes.push({path,method:req.method()});return route.abort();}
  let data=[];
  if(path==='/sys_user/current_info')data={userId:'fixture',name:'批量选择验证',username:'fixture',permissions:permissions?['question_del','question_add','question_import','content_add','content_del','video_del','video_upload','sys_msg_del']:[],roleIds:[],avatarUrl:''};
  else if(path==='/sys_menu/user_tree')data=pages.map(([path],i)=>({path,name:'fixture.'+i,meta:{title:['题目管理','内容管理','视频管理','消息内容'][i],isKeepAlive:false}}));
  else if(path.endsWith('/page')){
   const entry=pages.find(x=>x[1]===path);data={list:entry?[1,2,3].map(i=>({[entry[2]]:'fixture-'+i,questionContent:'题目摘要'+i,source:'来源'+i,videoName:'视频'+i,title:'内容'+i,msgTitle:'消息'+i,contentType:'article',publishStatus:'not_publish',publishStatusDesc:'未发布'})):[],total:entry?3:0};result.requests.push({path,params:Object.fromEntries(url.searchParams)});
  }else if(path.endsWith('count'))data=0;
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});
 });
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
 for(const [path]of pages){
  await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.el-table__body .el-table__row').first().waitFor();await page.waitForLoadState('networkidle');
  const table=page.locator('.question-table,.list-page-table').first(), toolbar=page.locator('.question-toolbar,.list-toolbar').first(),summary=toolbar.locator('.list-selection');
  const del=toolbar.getByRole('button',{name:/删\s*除/});check(await summary.count()===0&&await del.isDisabled(),'初始选择状态异常');
  await table.locator('.el-table__body .el-checkbox').nth(0).click();await table.locator('.el-table__body .el-checkbox').nth(1).click();
  check((await summary.innerText()).includes('2')&&await del.isEnabled(),'选中计数或删除状态错误');
  check(await summary.getByRole('status').getAttribute('aria-live')==='polite','数量缺少无障碍播报');
  const requests=result.requests.length;await summary.getByRole('button',{name:'清空选择',exact:true}).click();
  check(await summary.count()===0&&await del.isDisabled()&&await table.locator('.el-table__body .el-checkbox.is-checked').count()===0&&result.requests.length===requests,'清空选择应仅清空勾选');
  await table.locator('thead .el-checkbox').click();check((await summary.innerText()).includes('3'),'全选计数错误');
  for(const width of [1440,700,360]){
   await page.setViewportSize({width,height:900});await page.waitForTimeout(200);await toolbar.scrollIntoViewIfNeeded();
   const rects=await toolbar.evaluate(el=>[el,...el.querySelectorAll('.list-selection,button')].filter(x=>x.getBoundingClientRect().width>0).map(x=>{const r=x.getBoundingClientRect();return {x:r.x,right:r.right,y:r.y,bottom:r.bottom};}));
   check(rects.slice(1).every(r=>r.x>=rects[0].x-1&&r.right<=rects[0].right+1),'工具栏内容溢出: '+path+' '+width);
   await toolbar.screenshot({path:join(dir,path.split('/').at(-1)+'-'+width+'.png')});result.steps.push({path,width,selection:3});
  }
  await summary.getByRole('button',{name:'清空选择',exact:true}).click();await page.setViewportSize({width:1440,height:900});
 }
 permissions=false;
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('.list-page-table .el-table__row').first().waitFor();await page.waitForLoadState('networkidle');
 check(await page.locator('.list-toolbar').getByRole('button',{name:/删\s*除/}).count()===0,'无权限仍显示删除');
 await page.locator('.list-page-table .el-table__body .el-checkbox').first().click();
 await page.getByRole('button',{name:'清空选择',exact:true}).click();
 check(await page.locator('.list-selection').count()===0,'无删除权限时无法清空选择');result.steps.push({name:'无删除权限仍可清空选择'});
 check(!result.errors.length&&!result.writes.length,'存在页面错误或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
