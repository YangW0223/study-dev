import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8899';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-continuous-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8899,strictPort:true,open:false}});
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
let browser,page,permissions=true,rowCount=1;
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
  else if(pages.some(x=>x[1]===path)){
   const entry=pages.find(x=>x[1]===path);
   const rows=Array.from({length:rowCount},(_,i)=>i+1).map(i=>({[entry[2]]:'fixture-'+i,questionContent:'题目摘要'+i,source:'用于验证长文本阅读的来源文件名称'+i,videoName:'视频'+i,title:'内容'+i,msgTitle:'消息'+i,contentType:'article',publishStatus:'not_publish',publishStatusDesc:'未发布',msgStatusDesc:'成功',studentName:'测试学员'+i,mobile:'138****0000',name:'测试名称'+i,username:'fixture'+i,roleName:'测试角色'+i,roleCode:'role'+i,userStatus:'enabled',paramName:'参数名称'+i,filename:'测试文件名称'+i,fileSize:1024*i,templateName:'消息模板'+i,nodeName:'导航名称'+i,sort:i,meta:{icon:'',isHide:false,isLink:'',isIframe:false,isKeepAlive:false},path:'/fixture-'+i,roles:[{roleId:'r1',roleName:'运营'},{roleId:'r2',roleName:'审核'}],questionClassifyDesc:'普通类型',questionTypeDesc:'普通类型',questionDifficultyDesc:'普通类型',contentTypeDesc:'普通类型',knowledgePointName:'普通类型',knowledgeLevelDesc:'普通类型',genderDesc:'普通类型',menuTypeDesc:'普通类型',paramTypeDesc:'普通类型',msgTypeDesc:'普通类型',templateTypeDesc:'普通类型',displayEnds:['微信','网页'],createTime:'2026-10-27 10:00:00'}));
   data=path.endsWith('/tree')?rows:{list:rows,total:rowCount};result.requests.push({path,params:Object.fromEntries(url.searchParams)});
  }else if(path.endsWith('count'))data=0;
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});
 });
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
 for(const [path,endpoint] of pages.filter(x=>['/course/question','/course/content','/course/video','/system/msg/info','/admin/role'].includes(x[0]))){
  for(const rows of [0,1,50]){
   rowCount=rows;
   await page.setViewportSize({width:1440,height:900});
   await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.el-table__header-wrapper').first().waitFor();await page.waitForLoadState('networkidle');
   const table=page.locator('.question-table,.list-page-table').first(),pagination=page.locator('.list-pagination');
   if(rows===50){
    await pagination.locator('.el-select').click();await page.locator('.el-select-dropdown:visible').getByText('50条/页',{exact:true}).click();await page.waitForLoadState('networkidle');
    check(result.requests.at(-1).params.size==='50','每页50条未请求对应页大小');
   }
   for(const width of [1440,360]){
    await page.setViewportSize({width,height:900});await page.waitForTimeout(200);
    check(await table.locator('.el-table__body .el-table__row').count()===rows,'行数不符');
    const measurements=await table.evaluate(el=>({height:el.getBoundingClientRect().height,headers:[...el.querySelectorAll('thead th .cell')].map(x=>getComputedStyle(x).whiteSpace),padding:[...el.querySelectorAll('tbody td')].slice(0,1).map(x=>getComputedStyle(x).paddingTop)}));
    check(measurements.headers.every(x=>x==='nowrap'),'表头出现换行');
    if(rows===0)check(await table.locator('.el-table__empty-block').isVisible(),'空列表未显示空状态');
    if(rows===1)check(measurements.height<150,'单行列表出现大块撑高');
    if(rows>0)check(measurements.padding.every(x=>x==='10px'),'行间距不统一');
    const wrap=table.locator('.el-table__body-wrapper .el-scrollbar__wrap');
    await wrap.evaluate(el=>{el.scrollLeft=el.scrollWidth;});await page.waitForTimeout(100);
    const action=table.locator('thead th').filter({hasText:/操\s*作/});
    const box=await action.boundingBox(),bounds=await table.boundingBox();
    check(box.x>=bounds.x-1&&box.x+box.width<=bounds.x+bounds.width+1,'横向滚动后操作列不可达');
    await pagination.scrollIntoViewIfNeeded();
    check(await pagination.locator('.el-pager').isVisible() && await pagination.locator('.el-pagination__jump').isVisible(),'分页页码或跳转被移动端样式隐藏');
    const layout=await pagination.evaluate(el=>{const box=el.getBoundingClientRect();return {x:box.x,right:box.right,y:box.y,bottom:box.bottom,controls:[...el.children].filter(x=>x.getBoundingClientRect().width>0).map(x=>{const r=x.getBoundingClientRect();return{x:r.x,right:r.right,y:r.y,bottom:r.bottom};})};});
    check(layout.controls.every(r=>r.x>=layout.x-1&&r.right<=layout.right+1&&r.bottom<=layout.bottom+1),'分页控件溢出');
    check(layout.y>=0&&layout.bottom<=900,'分页不可滚动到达');
    result.steps.push({path,width,rows,measurements,pagination:layout});
    if(width===360)await page.screenshot({path:join(dir,path.split('/').at(-1)+'-'+rows+'-footer.png')});
   }
  }
 }
 check(!result.errors.length&&!result.writes.length,'存在页面错误或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
