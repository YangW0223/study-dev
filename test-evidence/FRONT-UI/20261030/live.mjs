import {chromium} from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const dir=new URL('.',import.meta.url).pathname;
const origin='http://localhost:5173',api='http://localhost:2097';
const env=fs.readFileSync('/Users/yang/Desktop/Projects/emab/weapp/.env.e2e.local','utf8');
const mobile=env.match(/^STUDENT_MOBILE\s*=\s*['"]?([^'"\r\n]+)/m)?.[1]?.trim();
const code=String(Math.floor(100000+Math.random()*900000));
const payload=Buffer.concat([Buffer.from([0xac,0xed,0,5,0x74,0,6]),Buffer.from(code)]);
execFileSync('docker',['exec','-i','study-redis','redis-cli','-x','SET','sms_verification_code:'+mobile],{input:payload});
execFileSync('docker',['exec','study-redis','redis-cli','EXPIRE','sms_verification_code:'+mobile,'300']);
const login=await fetch(api+'/student/mobile_login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mobile,smsVerificationCode:code,rememberMe:false})}).then(r=>r.json());
if(login.code!==0||typeof login.data!=='string')throw new Error('Test account login unavailable: '+login.code);
const token=login.data;
const report={account:'existing-e2e-student',mode:'real-backend-readonly-pages',startedAt:new Date().toISOString(),login:'API login with existing local SMS transport fixture; no SMS sent',requests:[],pageErrors:[],pages:[],businessSubmissions:0};
async function get(path){const r=await fetch(api+path,{headers:{Authorization:'Bearer '+token}});const body=await r.json();report.requests.push({path,status:r.status,code:body.code});if(r.status!==200||body.code!==0)throw new Error('Live API failed '+path);return body.data;}
const info=await get('/student/current_info');
const courses=await get('/course/list');report.courseCount=courses?.length;report.knowledgeLevel=info.knowledgeLevel;report.studentId=info.studentId;
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900}});await context.addCookies([{name:'study-web%3Atoken',value:token,url:origin}]);const page=await context.newPage();page.on('pageerror',e=>report.pageErrors.push(e.message));
 await context.route('**/*',async route=>{const r=route.request(),u=new URL(r.url());if(u.origin===origin&&u.pathname.startsWith('/api/')&&!['GET','HEAD'].includes(r.method())){report.blockedWrite=u.pathname;return route.abort();}return route.continue();});
 let last={};const course=courses?.find(x=>x.courseCode==='math')||courses?.[0];if(course)last=await get('/student/last_study/'+course.courseCode)||{};
 report.courseCode=course?.courseCode;report.chapterContext=last;if(last.knowledgePointId){const qs=await get('/knowledge_point_question/'+last.knowledgePointId);report.publishedQuestionCount=qs?.length;}
 const query=new URLSearchParams({...last,courseCode:course?.courseCode||''});
 const paths=[['home','/home'],['chapter','/chapter?'+query],['details','/chapter/details?'+query],['error-book','/error_book?'+query],['analyse','/study_analyse?courseCode='+course?.courseCode],['point','/chapter/details?'+query+'&selectedKnowledgePointId='+last.knowledgePointId],['video','/course/video?'+query+'&knowledgePointId='+last.knowledgePointId],['question','/question?'+query+'&currentKnowledgePointId='+last.knowledgePointId+'&questionClassify=knowledge_point']];
 for(const [name,path]of paths){await page.goto(origin+path,{waitUntil:'networkidle'});await page.screenshot({path:dir+'live-'+name+'.png',mask:[page.locator('.user .name'),page.locator('.welcome-card h1')]});report.pages.push({name,path,horizontalOverflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),title:name==='home'?'[account alias]':await page.locator('h1').first().textContent().catch(()=>null)});}
 await context.close();
}catch(e){report.failure=String(e);process.exitCode=1;}finally{await browser.close();report.finishedAt=new Date().toISOString();fs.writeFileSync(dir+'live.json',JSON.stringify(report,null,2));console.log(JSON.stringify({courseCount:report.courseCount,pages:report.pages.length,pageErrors:report.pageErrors,failure:report.failure}));}
