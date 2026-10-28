import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8897';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-continuous-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8897,strictPort:true,open:false}});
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
  else if(path==='/sys_menu/user_tree')data=pages.map(([path],i)=>({path,name:'fixture.'+i,meta:{title:pages[i][3],isKeepAlive:false}}));
  else if(pages.some(x=>x[1]===path)){
   const entry=pages.find(x=>x[1]===path);
   const rows=[1,2,3].map(i=>({[entry[2]]:'fixture-'+i,questionContent:'题目摘要'+i,source:'用于验证长文本阅读的来源文件名称'+i,videoName:'视频'+i,title:'内容'+i,msgTitle:'消息'+i,contentType:'article',publishStatus:'not_publish',publishStatusDesc:'未发布',msgStatusDesc:'成功',studentName:'测试学员'+i,mobile:'138****0000',name:'测试名称'+i,username:'fixture'+i,roleName:'测试角色'+i,roleCode:'role'+i,userStatus:'enabled',paramName:'参数名称'+i,filename:'测试文件名称'+i,fileSize:1024*i,templateName:'消息模板'+i,nodeName:'导航名称'+i,sort:i,meta:{icon:'',isHide:false,isLink:'',isIframe:false,isKeepAlive:false},path:'/fixture-'+i,roles:[],createTime:'2026-10-27 10:00:00'}));
   data=path.endsWith('/tree')?rows:{list:rows,total:3};result.requests.push({path,params:Object.fromEntries(url.searchParams)});
  }else if(path.endsWith('count'))data=0;
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});
 });
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
 for(const [path,endpoint,id,textLabel,centerLabel,numberLabel]of pages){
  await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.el-table__body .el-table__row').first().waitFor();await page.waitForLoadState('networkidle');
  const table=page.locator('.question-table,.list-page-table').first();
  for(const width of [1440,700,360]){
   await page.setViewportSize({width,height:900});await page.waitForTimeout(150);
   const styles=await table.evaluate((table,{textLabel,centerLabel,numberLabel})=>{
    const headers=[...table.querySelectorAll('thead th')],cells=[...table.querySelector('.el-table__body .el-table__row').children];
    const read=(label)=>{const i=headers.findIndex(x=>x.innerText.replace(/\s/g,'')===label.replace(/\s/g,''));if(i<0)return null;return {header:getComputedStyle(headers[i]).textAlign,body:getComputedStyle(cells[i]).textAlign};};
    return {text:read(textLabel),center:read(centerLabel),number:numberLabel?read(numberLabel):null};
   },{textLabel,centerLabel,numberLabel});
   check(styles.text?.header==='left'&&styles.text?.body==='left','文本未左对齐: '+path+JSON.stringify(styles));
   check(styles.center?.header==='center'&&styles.center?.body==='center','状态/操作未居中: '+path+JSON.stringify(styles));
   if(numberLabel)check(styles.number?.header==='right'&&styles.number?.body==='right','数值未右对齐: '+path);
   result.steps.push({path,width,styles});
   if(width===1440)await table.screenshot({path:join(dir,path.replaceAll('/','_')+'.png')});
  }
  await page.setViewportSize({width:1440,height:900});
 }
 check(!result.errors.length&&!result.writes.length,'存在页面错误或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
