import {chromium} from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import {createPage,origin} from '../../BACK-FORM-OPTION-DEPENDENCIES/20261029/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const report={checks:[],requests:[],pageErrors:[],blockedExternal:[],actualBusinessWrites:0};
const favorites=[{path:'/student/index',meta:{title:'学员管理'}},{path:'/course/question/index',meta:{title:'题目管理',icon:''}},{path:'/fixture',meta:{title:'自定义入口',icon:'ele-Star'}},{path:'/unknown',meta:{title:'其他页面',icon:'   '}}];
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try{
 for(const width of [1440,390])for(const theme of ['light','dark']){
  const{page,context}=await createPage(browser,report,{viewport:{width,height:900}});
  await page.goto(origin+'/home',{waitUntil:'networkidle'});
  await page.evaluate(({favorites,theme})=>{document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('tagsViewRoutes').favoriteRoutes=favorites;document.documentElement.setAttribute('data-theme',theme);},{favorites,theme});
  await page.waitForFunction(()=>document.querySelectorAll('.container-tag svg').length===4);
  const icons=await page.locator('.container-tag .el-icon').evaluateAll(xs=>xs.map(el=>{const r=el.getBoundingClientRect();return{width:r.width,height:r.height,color:getComputedStyle(el).color,viewBox:el.querySelector('svg')?.getAttribute('viewBox')};}));
  if(icons.length!==4||icons.some(x=>!x.viewBox||x.width<=0||x.height<=0||x.color==='transparent'))throw Error('An icon is missing or invisible');
  const state=await page.evaluate(()=>document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('tagsViewRoutes').favoriteRoutes.map(x=>x.meta.icon));
  if(JSON.stringify(state)!==JSON.stringify([null,'','ele-Star','   ']))throw Error('Stored favorites were rewritten');
  await page.locator('.box-card').screenshot({path:path.join(dir,`icons-${width}-${theme}.png`)});
  report.checks.push({width,theme,status:'passed',icons});await context.close();
 }
 if(report.pageErrors.length)throw Error('Page runtime error');
}catch(e){report.failure=String(e)}finally{await browser.close();fs.writeFileSync(path.join(dir,'browser.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks.length,pageErrors:report.pageErrors,failure:report.failure}));process.exitCode=report.failure?1:0;}
