import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8905';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-feedback-other-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8905,strictPort:true,open:false}});
const result={steps:[],requests:[],errors:[],writes:[]};
const check=(v,m)=>{if(!v)throw new Error(m);};
const pages=[
 ['/course/question','/question/page','questionId','来源或引用文件','发布状态'],
 ['/course/content','/content/page','contentId','标题','发布状态'],
 ['/course/video','/video/page','videoId','视频名称','发布状态'],
 ['/system/msg/info','/sys_msg/page','msgId','消息标题','消息状态'],
 ['/student','/student/page','studentId','昵称','头像'],
 ['/admin/user','/sys_user/page','userId','姓名','状态'],
 ['/admin/role','/sys_role/page','roleId','角色名称','操作'],
 ['/admin/menu','/sys_menu/tree','id','菜单名称','是否隐藏','排序值'],
 ['/system/param','/sys_param/page','paramId','参数名称','操作'],
 ['/system/file','/sys_file/page','fileId','文件名称','操作','文件大小'],
 ['/system/token','/sys_token/page','tokenId','用户名','操作'],
 ['/system/msg/template','/sys_msg_template/page','templateId','模板名称','操作'],
 ['/system/config/nav','/sys_config_nav/tree','id','导航名称','操作','导航排序值'],
];
pages.push(['/system/config/info','/sys_config/page','configId','配置名称','操作']);
let browser,page,permissions=true,mode='empty',currentPath='';
try{
 await server.listen();browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 await context.addCookies([{name:'study-back:token',value:'fixture-only',url:origin}]);
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();if(!url.pathname.startsWith('/api/'))return route.continue();
  const path=url.pathname.slice(4);if(req.method()!=='GET'){result.writes.push({path,method:req.method()});return route.abort();}
  let data=[];
  if(path==='/sys_user/current_info')data={userId:'fixture',name:'批量选择验证',username:'fixture',permissions:permissions?['question_del','question_add','question_import','content_add','content_del','video_del','video_upload','sys_msg_del']:[],roleIds:[],avatarUrl:''};
  else if(path==='/sys_menu/user_tree')data=pages.map(([path],i)=>({path,name:'fixture.'+i,meta:{title:pages[i][3],isKeepAlive:false}}));
  else if(path==='/sys_config_nav/tree'&&currentPath==='/system/config/info')data=[{id:'nav-fixture',nodeName:'配置导航'}];
  else if(pages.some(x=>x[1]===path)){
   result.requests.push({path,params:Object.fromEntries(url.searchParams)});
   if(mode==='error'||mode==='forbidden')return route.fulfill({status:mode==='forbidden'?403:500,contentType:'application/json',body:JSON.stringify({code:1,msg:'受控读取失败'})});
   data=path.endsWith('/tree')?[]:{list:[],total:0};
  }else if(path.endsWith('count'))data=0;
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});
 });
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
 const placeholders={'/student':'请输入手机号','/admin/user':'请输入姓名','/admin/role':'请输入角色名称','/system/param':'请输入参数名称','/system/file':'请输入源文件名','/system/token':'请输入用户名','/system/msg/template':'请输入模板名称','/system/config/nav':'请输入导航名称','/system/config/info':'请输入配置名称'};
 for(const [path,endpoint]of pages.filter(x=>Object.hasOwn(placeholders,x[0]))){
  currentPath=path;mode='empty';await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:90000});
  const load=page.locator('.list-load-state'),filter=page.locator('.list-filter');await load.getByText('暂无数据',{exact:true}).waitFor();await page.waitForLoadState('networkidle');
  check(await load.getAttribute('role')==='status','空态缺少无障碍状态');result.steps.push({path,name:'初始空态'});
  if(path==='/system/config/info'){
   const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/sys_config/page');
   await page.locator('.head-container .el-tree-node__content').first().click();await response;await load.getByText('暂无数据',{exact:true}).waitFor();
   check(result.requests.at(-1).params.configNavId==='nav-fixture','配置导航上下文未进入请求');
   check(await load.getByText('没有匹配的结果',{exact:true}).count()===0,'导航上下文不应算用户筛选');result.steps.push({path,name:'配置导航上下文不计筛选'});
  }
  await filter.getByPlaceholder(placeholders[path]).fill('无匹配条件');await filter.getByRole('button',{name:/查\s*询/}).click();await load.getByText('没有匹配的结果',{exact:true}).waitFor();
  await load.getByRole('button',{name:'重置筛选',exact:true}).click();await load.getByText('暂无数据',{exact:true}).waitFor();
  check(await filter.getByPlaceholder(placeholders[path]).inputValue()==='','空态重置未清空筛选');
  if(path==='/system/config/info')check(result.requests.at(-1).params.configNavId==='nav-fixture','重置丢失导航上下文');result.steps.push({path,name:'筛选空态及重置'});
  mode='error';await load.getByRole('button',{name:'刷新列表',exact:true}).click();await load.getByText('列表加载失败',{exact:true}).waitFor();
  mode='empty';await load.getByRole('button',{name:'重试',exact:true}).click();await load.getByText('暂无数据',{exact:true}).waitFor();result.steps.push({path,name:'失败及重试'});
  mode='forbidden';await load.getByRole('button',{name:'刷新列表',exact:true}).click();await load.getByText('暂无访问权限',{exact:true}).waitFor();
  check(await load.getAttribute('role')==='alert','权限空态缺少告警语义');
  if(['/admin/role','/system/config/info'].includes(path)){await page.setViewportSize({width:360,height:900});await load.screenshot({path:join(dir,path.split('/').at(-1)+'-mobile.png')});await page.setViewportSize({width:1440,height:900});}
  result.steps.push({path,name:'无权限'});
 }
 check(!result.errors.length&&!result.writes.length,'存在页面错误或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
