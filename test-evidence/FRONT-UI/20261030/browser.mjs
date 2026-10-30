import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const dir = new URL('.', import.meta.url).pathname;
const mode = process.argv[2] || 'after';
const origin = 'http://localhost:5173';
const student = { studentId:'fixture-student', studentName:'UI验证学员', mobile:'138****0000', knowledgeLevel:'study_grass', validityPeriodDays:30 };
const courses = [{courseId:'course-A',courseCode:'math',courseName:'数学 · 管理类联考基础与强化课程',knowledgePointCount:30,graspPointCount:8,studyDayCount:12,lastStudyDate:'2026-10-29',courseIcon:''}];
const chapter = {chapterId:'chapter-A',nodeId:'node-A',courseCode:'math',knowledgeName:'第一章 数与代数',chapterName:'第一章 数与代数',nodeName:'第一节 实数',knowledgePointCount:30,graspPointCount:8,graspDegree:27};
const question = {questionId:'question-A',questionContent:'已知实数 a、b 满足下列条件，请选择正确的结论。'+ '用于验证长题目阅读与内容换行。'.repeat(24),questionOptions:['A','B','C','D'].map(label=>({label,value:'长选项内容，用于验证自动换行和阅读宽度。'.repeat(7)})),questionAnswer:'A',questionAnalysis:'按题意求解。',questionTypeDesc:'单选题',questionDifficultyDesc:'简单',questionClassify:'knowledge_point',knowledgePointIds:['point-A'],knowledgePointNames:['实数']};
const defaults = p => {
 if(p==='/student/current_info') return student;
 if(p==='/course/list'||p==='/course/navs') return courses;
 if(p==='/student/check_date'||p==='/do_question_result/check') return false;
 if(p.startsWith('/student/last_study/')) return chapter;
 if(p.startsWith('/student/study_details/')) return chapter;
 if(p.startsWith('/student/study_knowledge_point/'))return {...chapter,knowledgePointId:p.split('/').at(-1),knowledgePointName:p.endsWith('point-B')?'知识点 B':'知识点 A',knowledgePointDifficulty:'simple'};
 if(p==='/knowledge/graph') return {nodes:[],edges:[]};
 if(p.startsWith('/student/study_graph/')||p.startsWith('/knowledge/tree/')||p.startsWith('/student/knowledge_tree/'))return [];
 if(p.startsWith('/knowledge/video_url/'))return null;
 if(p.startsWith('/knowledge_point_question/'))return [question];
 if(p==='/specialty_question/names')return ['代数专项'];
 if(p==='/real_question/years')return ['2025'];
 if(p.startsWith('/specialty_question/')||p.startsWith('/simulation_question/')||p.startsWith('/real_question/'))return [question];
 if(p==='/student/error_book')return {totalErrorCount:0,notCorrectionCount:0,todayNewErrorCount:0,questions:[]};
 if(p==='/do_question_result/study_analysis')return {knowledgePoint:{count:0,totalCount:0},questionRate:{doQuestionAccuracyRate:0,cumulativeQuestionCount:0},studyDuration:{totalCount:0}};
 if(p.startsWith('/sys_dict_item/label/'))return [{label:'简单',value:'simple'}];
 if(p.startsWith('/robot/'))return [];
 return null;
};
const report = {mode,backend:'controlled-responses',origin,version:'da3d75f + working tree',startedAt:new Date().toISOString(),checks:[],requests:[],errors:[],actualBusinessWrites:0};
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
async function setup(width=1440,height=900,login=true){
 const context=await browser.newContext({viewport:{width,height}});const control={rules:[],held:[]};
 if(login)await context.addCookies([{name:'study-web%3Atoken',value:'fixture-only',url:origin}]);
 await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());if(u.origin!==origin)return route.abort();if(!u.pathname.startsWith('/api/'))return route.continue();const p=u.pathname.slice(4);report.requests.push({path:p,method:req.method(),query:Object.fromEntries(u.searchParams),fixture:true});const rule=control.rules.find(r=>typeof r.match==='function'?r.match(p,u):p===r.path);if(rule?.hold){control.held.push({route,p});return;}if(rule?.delay)await new Promise(r=>setTimeout(r,rule.delay));await route.fulfill({status:rule?.status??200,contentType:'application/json',body:JSON.stringify({code:rule?.status?1:0,msg:rule?.status?'受控请求失败':'success',data:rule&&'data'in rule?rule.data:defaults(p)})});});
 const page=await context.newPage();page.setDefaultTimeout(8000);page.on('pageerror',e=>report.errors.push(e.message));return{page,context,control};
}
const assert=(x,msg)=>{if(!x)throw new Error(msg);};
async function check(id,fn){try{await fn();report.checks.push({id,status:'passed'});console.log(id,'passed');}catch(e){report.checks.push({id,status:'failed',error:String(e)});console.log(id,String(e));process.exitCode=1;}}
const routes=[['login','/login',false],['home','/home'],['chapter','/chapter?courseCode=math&nodeId=node-A&chapterId=chapter-A&knowledgeName=实数'],['details','/chapter/details?courseCode=math&nodeId=node-A&chapterId=chapter-A'],['video','/course/video?courseCode=math&knowledgePointId=point-A&knowledgePointName=实数'],['question','/question?courseCode=math&currentKnowledgePointId=point-A&questionClassify=knowledge_point'],['error-book','/error_book?courseCode=math'],['analyse','/study_analyse?courseCode=math']];
try{
 for(const [name,path,login] of routes){const {page,context}=await setup(1440,900,login!==false);await page.goto(origin+path,{waitUntil:'networkidle'});assert(await page.locator('vite-error-overlay').count()===0,'compile overlay');await page.screenshot({path:dir+mode+'-'+name+'-1440.png'});const metrics=await page.evaluate(()=>({viewport:{width:innerWidth,height:innerHeight},documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,main:document.querySelector('main')?.getBoundingClientRect().toJSON(),text:document.body.innerText.slice(0,1600)}));report.checks.push({id:'page-'+name,status:'observed',metrics});await context.close();}
 if(mode==='after'){
  for(const [width,height] of [[1920,1080],[1366,768],[1024,768],[960,600],[768,512]])for(const [name,path,login] of routes){const {page,context}=await setup(width,height,login!==false);await check(`layout-${name}-${width}`,async()=>{await page.goto(origin+path,{waitUntil:'networkidle'});assert(await page.locator('vite-error-overlay').count()===0,'compile overlay');assert((await page.locator('body').innerText()).trim().length>0,'blank page');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'document horizontal overflow');await page.screenshot({path:dir+`after-${name}-${width}.png`});});await context.close();}
 }
}catch(e){report.failure=String(e);process.exitCode=1;}finally{await browser.close();if(report.errors.length)process.exitCode=1;report.finishedAt=new Date().toISOString();fs.writeFileSync(dir+mode+'.json',JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks.length,errors:report.errors,failure:report.failure}));}
