import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8903';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-nav-audit-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8903,strictPort:true,open:false}});
const result={steps:[],requests:[],errors:[],writes:[]};
const check=(v,m)=>{if(!v)throw new Error(m);};
const menuTree=JSON.parse(readFileSync(join(dir,'visible-menu-tree.json'),'utf8'));
const toRoutes=nodes=>nodes.map(n=>({path:n.path,name:n.name,meta:{title:n.title,isHide:n.hidden,isKeepAlive:n.keepAlive},...(n.children?.length?{children:toRoutes(n.children)}:{})}));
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
  else if(path==='/sys_menu/user_tree')data=menusMode==='all'?toRoutes(menuTree):menusMode==='restricted'?[{path:'/system/msg/info/index',name:'fixture.message',meta:{title:'消息内容',isKeepAlive:false}}]:[{path:'/admin/user/index',name:'fixture.hidden',meta:{title:'后台用户',isHide:true}}];
  else if(path.endsWith('/page')){
   const entry=pages.find(x=>x[1]===path);data={list:entry?[1,2,3].map(i=>({[entry[2]]:'fixture-'+i,questionContent:'题目摘要'+i,source:'来源'+i,videoName:'视频'+i,title:'内容'+i,msgTitle:'消息'+i,contentType:'article',publishStatus:'not_publish',publishStatusDesc:'未发布'})):[],total:entry?3:0};result.requests.push({path,params:Object.fromEntries(url.searchParams)});
  }else if(path.endsWith('count'))data=0;
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});
 });
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
 await page.goto(origin+'/home',{waitUntil:'domcontentloaded',timeout:90000});await page.getByRole('navigation',{name:'常用工作入口',exact:true}).waitFor();await page.waitForLoadState('networkidle');
 const nav=page.getByRole('navigation',{name:'常用工作入口',exact:true});
 const links=await nav.getByRole('link').allTextContents();check(JSON.stringify(links)===JSON.stringify(['题目管理','内容管理','视频管理','学员管理','知识管理','用户管理']),'入口应按可见菜单及业务优先级生成');
 for(const width of [1440,1280,700,360]){
  await page.setViewportSize({width,height:900});await page.waitForTimeout(250);
  const layout=await nav.evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x,right:r.right,links:[...el.querySelectorAll('a')].map(x=>{const b=x.getBoundingClientRect();return {x:b.x,right:b.right,width:b.width};})};});
  check(layout.links.every(x=>x.x>=layout.x-1&&x.right<=layout.right+1),'常用入口越界');
  check(await page.getByText('快捷导航栏',{exact:true}).count()===1&&await page.locator('.el-calendar').count()===1,'收藏或日历丢失');
  await page.locator('.home-page').screenshot({path:join(dir,'home-'+width+'.png')});result.steps.push({name:'首页入口及保留模块',width,links,layout});
 }
 await page.setViewportSize({width:1440,height:900});await page.keyboard.press('Tab');await nav.getByRole('link',{name:'题目管理',exact:true}).focus();
 const hrefs=await nav.getByRole('link').evaluateAll(links=>links.map(x=>x.getAttribute('href')));check(hrefs.every(path=>path.endsWith('/index')),'未保留实际授权地址');
 await nav.getByRole('link',{name:'题目管理',exact:true}).press('Enter');await page.locator('.question-table').waitFor();check(new URL(page.url()).pathname==='/course/question/index','入口跳转错误');
 result.steps.push({name:'实际地址与 Enter 跳转'});
 await page.goto(origin+'/home',{waitUntil:'domcontentloaded'});await nav.waitFor();await page.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'));await page.waitForTimeout(200);await page.locator('.home-page').screenshot({path:join(dir,'home-dark.png')});result.steps.push({name:'深色主题'});
 menusMode='restricted';await page.reload({waitUntil:'domcontentloaded'});await nav.waitFor();await page.waitForLoadState('networkidle');
 check(JSON.stringify(await nav.getByRole('link').allTextContents())==='["消息内容"]','无权限的业务入口未移除');result.steps.push({name:'仅一个可见菜单时不补造入口'});
 menusMode='none';await page.reload({waitUntil:'domcontentloaded'});await page.getByText('暂无可用工作入口',{exact:true}).waitFor();await page.waitForLoadState('networkidle');check(await nav.count()===0,'空菜单仍显示业务链接');result.steps.push({name:'无可见业务菜单的空态'});
 check(!result.errors.length&&!result.writes.length,'存在页面错误或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
