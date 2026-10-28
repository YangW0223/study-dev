import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8904';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-continuous-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8904,strictPort:true,open:false}});
const result={steps:[],requests:[],errors:[],writes:[]};
const check=(v,m)=>{if(!v)throw new Error(m);};
const pages=[['/course/question','/question/page','questionId'],['/course/content','/content/page','contentId'],['/course/video','/video/page','videoId'],['/system/msg/info','/sys_msg/page','msgId']];
let browser,page,permissions=true,mode='empty';const held=[];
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
   const entry=pages.find(x=>x[1]===path);result.requests.push({path,params:Object.fromEntries(url.searchParams)});
   if(entry&&mode==='held'){held.push({route,path,params:Object.fromEntries(url.searchParams)});return;}
   if(entry&&['error','forbidden','business'].includes(mode))return route.fulfill({status:mode==='error'?500:mode==='forbidden'?403:200,contentType:'application/json',body:JSON.stringify({code:1,msg:'受控请求失败'})});
   data={list:entry&&mode==='data'?[1,2,3].map(i=>({[entry[2]]:'fixture-'+i,questionContent:'题目'+i,source:'来源'+i,videoName:'视频'+i,title:'内容'+i,msgTitle:'消息'+i,publishStatus:'not_publish',publishStatusDesc:'未发布'})):[],total:entry&&mode==='data'?3:0};
  }else if(path.endsWith('count'))data=0;
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});
 });
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
 const query=async(filter,endpoint)=>{const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api'+endpoint);await filter.getByRole('button',{name:/查\s*询/}).click();await response;await page.waitForTimeout(200);};
 const fulfill=(route,data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(status===200?{code:0,msg:'success',data}:{code:1,msg:'离开后错误'})});
 const waitHeld=async n=>{for(let i=0;i<50&&held.length<n;i++)await page.waitForTimeout(50);check(held.length===n,'未捕获预期请求');};
 for(const [path,endpoint]of pages){
  mode='empty';await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.list-load-state').waitFor();await page.waitForLoadState('networkidle');
  const filter=page.locator('.question-filter,.list-filter').first(),table=page.locator('.question-table,.list-page-table').first(),load=page.locator('.list-load-state');
  check(await load.getByText('暂无数据',{exact:true}).isVisible(),'初始空数据状态错误');result.steps.push({path,name:'初始空态'});
  const placeholder={'/course/question':'请输入题目内容','/course/content':'请输入标题','/course/video':'请输入视频名称','/system/msg/info':'请输入消息标题'}[path];
  await filter.getByPlaceholder(placeholder).fill('无法匹配');await query(filter,endpoint);
  check(await load.getByText('没有匹配的结果',{exact:true}).isVisible(),'筛选空结果状态错误');
  await load.getByRole('button',{name:'重置筛选',exact:true}).click();await page.waitForLoadState('networkidle');
  check(await filter.getByPlaceholder(placeholder).inputValue()===''&&await load.getByText('暂无数据',{exact:true}).isVisible(),'空态重置失败');result.steps.push({path,name:'无匹配及空态重置'});
  for(const errorMode of ['error','business']){
   mode=errorMode;await query(filter,endpoint);check(await load.getByText('列表加载失败',{exact:true}).isVisible(),'错误被当作无数据或无权限');
   mode='empty';await load.getByRole('button',{name:'重试',exact:true}).click();await load.getByText('暂无数据',{exact:true}).waitFor();check(await load.getByText('暂无数据',{exact:true}).isVisible(),'失败重试未恢复');result.steps.push({path,name:errorMode+'-错误及重试'});
  }
  mode='data';await load.getByRole('button',{name:'刷新列表',exact:true}).click();await table.locator('.el-table__row').first().waitFor();check(await table.locator('.el-table__row').count()===3,'刷新未加载数据');
  mode='error';await query(filter,endpoint);check(await page.getByText('本次加载失败，当前显示上次成功结果',{exact:true}).isVisible()&&await table.locator('.el-table__row').count()===3,'失败未标记旧结果');result.steps.push({path,name:'失败保留并标明上次结果'});
  mode='forbidden';await page.locator('.list-load-warning').getByRole('button',{name:'重试',exact:true}).click();await load.getByText('暂无访问权限',{exact:true}).waitFor();
  check(await load.getByText('暂无访问权限',{exact:true}).isVisible()&&await table.locator('.el-table__row').count()===0,'403 未清空旧结果或权限提示不正确');
  check(new URL(page.url()).pathname===path,'403 不应改变已有登录处理');
  await page.setViewportSize({width:360,height:900});await load.screenshot({path:join(dir,path.split('/').at(-1)+'-forbidden-mobile.png')});await page.setViewportSize({width:1440,height:900});result.steps.push({path,name:'403 权限空态且清空旧结果'});
 }
 const filter=page.locator('.list-filter'),table=page.locator('.list-page-table');mode='held';
 await filter.getByPlaceholder('请输入消息标题').fill('旧条件');await filter.getByRole('button',{name:/查\s*询/}).click();await waitHeld(1);
 await filter.getByPlaceholder('请输入消息标题').fill('新条件');await filter.getByRole('button',{name:/查\s*询/}).click();await waitHeld(2);
 await fulfill(held[1].route,{list:[{msgId:'new',msgTitle:'最新结果B'}],total:1});await page.waitForTimeout(200);
 await fulfill(held[0].route,{list:[{msgId:'old',msgTitle:'过期结果A'}],total:1});held.length=0;await page.waitForLoadState('networkidle');
 check((await table.innerText()).includes('最新结果B')&&!(await table.innerText()).includes('过期结果A'),'旧响应覆盖最新结果');result.steps.push({name:'晚到旧响应不覆盖新结果'});
 await filter.getByRole('button',{name:/查\s*询/}).click();await waitHeld(1);
 await page.locator('.el-menu-item').filter({hasText:/^首页$/}).first().click();await page.getByText('常用入口',{exact:true}).waitFor();
 await fulfill(held.shift().route,null,500);await page.waitForLoadState('networkidle');check(await page.getByText('离开后错误',{exact:true}).count()===0,'离开后过期错误仍提示');result.steps.push({name:'卸载后错误不污染新页面'});
 check(!result.errors.length&&!result.writes.length,'存在页面错误或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
