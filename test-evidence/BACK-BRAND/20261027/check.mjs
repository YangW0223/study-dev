import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back', dir=dirname(fileURLToPath(import.meta.url)), origin='http://127.0.0.1:8902';
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-continuous-cache',logLevel:'error',clearScreen:false,server:{host:'127.0.0.1',port:8902,strictPort:true,open:false}});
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
 await page.goto(origin+'/course/question',{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.question-table').waitFor();await page.waitForLoadState('networkidle');
 const brand={globalTitle:'同研人AI-后台管理系统',globalViceTitle:'同研人 AI 学习平台',globalViceTitleMsg:'课程、题库与学员管理',watermarkText:'同研人',footerAuthor:'同研人 · 后台管理系统'};
 const scenarios=[
  {name:'default',config:{isFooter:true,isCollapse:true},expected:brand},
  {name:'legacy',config:{isFooter:true,isCollapse:true,globalViceTitle:'Pig 快速开发框架',globalViceTitleMsg:'专注、免费、开源、维护、解疑',watermarkText:'Pig',footerAuthor:'©2025 PIGCLOUD'},expected:brand},
  {name:'custom',config:{isFooter:true,isCollapse:false,globalTitle:'自定义测试后台',globalViceTitle:'自定义平台',globalViceTitleMsg:'自定义说明',watermarkText:'自定义水印',footerAuthor:'自定义页脚'},expected:{globalTitle:'自定义测试后台',globalViceTitle:'自定义平台',globalViceTitleMsg:'自定义说明',watermarkText:'自定义水印',footerAuthor:'自定义页脚'}},
 ];
 for(const scenario of scenarios){
  await page.evaluate(config=>{localStorage.setItem('study-back:themeConfig',JSON.stringify(config));localStorage.setItem('study-back:list-filter:expanded:course-content','true');},scenario.config);
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('.question-table').waitFor();await page.waitForLoadState('networkidle');
  const actual=await page.evaluate(async()=>{const {useThemeConfig}=await import('/src/stores/theme-config.ts');const t=useThemeConfig().themeConfig;return {globalTitle:t.globalTitle,globalViceTitle:t.globalViceTitle,globalViceTitleMsg:t.globalViceTitleMsg,watermarkText:t.watermarkText,footerAuthor:t.footerAuthor};});
  check(JSON.stringify(actual)===JSON.stringify(scenario.expected),'品牌缓存恢复异常: '+JSON.stringify(actual));
  check((await page.title()).includes(scenario.expected.globalTitle),'浏览器标题未随缓存品牌恢复');
  const footer=page.locator('.layout-footer');await footer.scrollIntoViewIfNeeded();check((await footer.innerText()).includes(scenario.expected.footerAuthor),'页脚品牌错误');
  if(scenario.config.isCollapse){check(await page.getByAltText('同研人',{exact:true}).isVisible(),'折叠 Logo 缺失');await page.locator('.layout-logo-size').screenshot({path:join(dir,scenario.name+'-logo.png')});}
  else check((await page.locator('.layout-logo').innerText()).includes(scenario.expected.globalTitle),'自定义标题被覆盖');
  check(await page.evaluate(()=>localStorage.getItem('study-back:list-filter:expanded:course-content'))==='true','品牌迁移清掉其他偏好');
  result.steps.push({name:scenario.name,brand:actual,title:await page.title()});
 }
 await page.evaluate(()=>localStorage.removeItem('study-back:themeConfig'));await context.clearCookies();
 for(const width of [1440,360]){
  await page.setViewportSize({width,height:900});await page.goto(origin+'/login',{waitUntil:'domcontentloaded'});await page.locator('.login-title').waitFor();await page.waitForLoadState('networkidle');
  check(await page.locator('.login-title').innerText()===brand.globalTitle,'登录品牌标题不正确');
  check((await page.title()).includes(brand.globalTitle),'登录浏览器标题不正确');
  const favicon=page.locator('link[rel="icon"]');check(await favicon.getAttribute('href')==='/favicon.svg','favicon 未统一');
  const response=await page.request.get(origin+'/favicon.svg');check(response.ok()&&(await response.text()).includes('同研人'),'favicon 不可访问');
  await page.screenshot({path:join(dir,'login-'+width+'.png')});result.steps.push({name:'login',width});
 }
 check(!result.errors.length&&!result.writes.length,'存在页面错误或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
