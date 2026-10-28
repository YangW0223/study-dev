import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8903';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-customer-logo-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8903,strictPort:true,open:false}});
const result={steps:[],requests:[],errors:[],writes:[]};
const check=(v,m)=>{if(!v)throw new Error(m);};
const pages=[['/course/question','/question/page','questionId'],['/course/content','/content/page','contentId'],['/course/video','/video/page','videoId'],['/system/msg/info','/sys_msg/page','msgId']];
let browser,page,permissions=true,menusMode='all';
try{
 await server.listen();browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 await context.addCookies([{name:'study-back:token',value:'fixture-only',url:origin}]);
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();if(!url.pathname.startsWith('/api/'))return route.continue();
  const path=url.pathname.slice(4);if(req.method()!=='GET'){result.writes.push({path,method:req.method()});return route.abort();}
  let data=[];
  if(path==='/sys_user/current_info')data={userId:'fixture',name:'批量选择验证',username:'fixture',permissions:permissions?['question_del','question_add','question_import','content_add','content_del','video_del','video_upload','sys_msg_del']:[],roleIds:[],avatarUrl:''};
  else if(path==='/sys_menu/user_tree')data=menusMode==='all'?pages.map(([path],i)=>({path,name:'fixture.'+i,meta:{title:['题目管理','内容管理','视频管理','消息内容'][i],isKeepAlive:false}})):menusMode==='restricted'?[{path:'/system/msg/info',name:'fixture.message',meta:{title:'消息内容',isKeepAlive:false}}]:[{path:'/admin/user',name:'fixture.hidden',meta:{title:'后台用户',isHide:true}}];
  else if(path.endsWith('/page')){
   const entry=pages.find(x=>x[1]===path);data={list:entry?[1,2,3].map(i=>({[entry[2]]:'fixture-'+i,questionContent:'题目摘要'+i,source:'来源'+i,videoName:'视频'+i,title:'内容'+i,msgTitle:'消息'+i,contentType:'article',publishStatus:'not_publish',publishStatusDesc:'未发布'})):[],total:entry?3:0};result.requests.push({path,params:Object.fromEntries(url.searchParams)});
  }else if(path.endsWith('count'))data=0;
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});
 });
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
 await page.goto(origin+'/home',{waitUntil:'domcontentloaded',timeout:90000});await page.getByRole('navigation',{name:'常用工作入口',exact:true}).waitFor();await page.waitForLoadState('networkidle');

 await page.locator('.layout-logo').click();
 const logo=page.locator('.layout-logo-size img');await logo.waitFor();
 await page.waitForFunction(()=>document.querySelector('.layout-logo-size img')?.complete);
 const imageSrc=await logo.getAttribute('src');
 const iconHref=await page.locator('link[rel="icon"]').getAttribute('href');
 const expected=execFileSync('git',['show','369d15a^:src/assets/logo-mini.svg'],{cwd:root});
 const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
 const expectedHash=sha(expected);
 const a=await page.request.get(new URL(imageSrc,origin).href),b=await page.request.get(new URL(iconHref,origin).href);
 check(a.status()===200&&b.status()===200,'客户图标资源不可访问');
 const imageHash=sha(await a.body()),iconHash=sha(await b.body());
 check(imageHash===expectedHash&&iconHash===expectedHash,'未恢复原客户图形或两处不一致');
 check(new URL(imageSrc,origin).pathname===new URL(iconHref,origin).pathname,'图标未共用同一份资源');
 await logo.screenshot({path:join(dir,'customer-logo.png')});
 result.steps.push({name:'左上角恢复原客户Logo、浏览器图标复用同一SVG',imageSrc,iconHref,expectedHash,imageHash,iconHash,statuses:[a.status(),b.status()]});
 check(!result.errors.length&&!result.writes.length,'存在页面异常或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
