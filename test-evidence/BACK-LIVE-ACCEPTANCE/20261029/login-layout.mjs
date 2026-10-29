import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const origin=process.env.ORIGIN||'http://localhost:8888';
const report={origin,checks:[],pageErrors:[],actualLoginRequests:0};
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try {
 for(const [width,height] of [[1440,900],[700,900],[575,900],[390,900],[360,640],[320,640],[640,360]]) {
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();
  page.on('pageerror',e=>report.pageErrors.push(e.message));
  await page.route('**/api/**',route=>{if(!new URL(route.request().url()).pathname.startsWith('/api/'))return route.continue(); report.actualLoginRequests++;return route.abort();});
  await page.goto(origin+'/login',{waitUntil:'networkidle'});await page.getByPlaceholder('请输入用户名').waitFor();await page.waitForTimeout(700);
  await page.getByPlaceholder('请输入用户名').fill('layout-only');
  const input=page.getByPlaceholder('请输入密码',{exact:true});await input.fill('fixture-only');
  await page.getByRole('button',{name:'显示密码',exact:true}).click();
  if(await input.getAttribute('type')!=='text')throw Error('Password toggle failed');
  await page.getByRole('button',{name:'隐藏密码',exact:true}).click();
  const fields=await page.locator('.login-content-form .el-form-item').evaluateAll(xs=>xs.map(el=>{const r=el.getBoundingClientRect();return{display:getComputedStyle(el).display,x:r.x,right:r.right,y:r.y,bottom:r.bottom,height:r.height};}));
  const ok=fields.every(x=>x.display==='flex'&&x.x>=0&&x.right<=width+1&&x.height>0&&x.y>=0&&x.bottom<=height+1);
  report.checks.push({id:`login-${width}x${height}`,status:ok?'passed':'failed',fields});
  if(width===390||!ok)await page.screenshot({path:path.join(dir,(process.env.REPORT_NAME||'login-layout').replace('.json','')+`-${width}x${height}.png`)});
  await context.close();
 }
}catch(e){report.failure=String(e);}
finally{await browser.close();fs.writeFileSync(path.join(dir,process.env.REPORT_NAME||'login-layout.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));process.exitCode=report.failure||report.checks.some(c=>c.status==='failed')?1:0;}
