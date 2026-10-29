import {chromium} from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import {createPage,assert,origin} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';
const dir=new URL('.',import.meta.url).pathname;
const report={pageErrors:[],blockedExternal:[],requests:[],checks:[],actualBusinessWrites:0};
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const key='study-back:knowledge:directory-width';
try{
 const {page,context}=await createPage(browser,report,{viewport:{width:1920,height:1000}});
 const stored=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const waitWidth=width=>page.waitForFunction(w=>Math.abs(document.querySelector('.knowledge-navigation').getBoundingClientRect().width-w)<1,width);
 await page.goto(origin+'/course/knowledge',{waitUntil:'networkidle'});await waitWidth(300);assert(await stored()===null,'未操作即写入偏好');report.checks.push('默认宽度不写缓存');
 const handle=page.getByRole('separator',{name:'调整课程目录宽度'});const b=await handle.boundingBox();await page.mouse.move(b.x+3,b.y+80);await page.mouse.down();await page.mouse.move(b.x+46,b.y+80,{steps:5});assert(await stored()===null,'拖动每帧写缓存');await page.mouse.up();const saved=await stored();assert(saved>300&&saved<=360,'拖动宽度未持久化');report.saved=saved;report.checks.push('拖动结束保存宽度');
 await page.reload({waitUntil:'networkidle'});await waitWidth(saved);report.checks.push('整页刷新恢复位置');
 await page.setViewportSize({width:1366,height:900});await page.waitForTimeout(300);assert(await stored()===saved,'窗口缩小覆盖偏好');await page.setViewportSize({width:1000,height:800});await page.reload({waitUntil:'networkidle'});assert(await stored()===saved,'窄窗口刷新覆盖偏好');await page.setViewportSize({width:1920,height:1000});await waitWidth(saved);report.checks.push('缩小和窄窗口刷新不覆盖偏好');
 const h=page.getByRole('separator',{name:'调整课程目录宽度'});await h.focus();await h.press('ArrowLeft');const keyboard=await stored();assert(keyboard===saved-10,'键盘调整未保存');await page.reload({waitUntil:'networkidle'});await waitWidth(keyboard);report.checks.push('键盘调整刷新恢复');
 await page.getByRole('button',{name:'收起课程目录',exact:true}).click();await page.locator('.knowledge-navigation').waitFor({state:'hidden'});await page.getByRole('button',{name:'课程目录',exact:true}).click();await waitWidth(keyboard);assert(await stored()===keyboard,'折叠覆盖宽度');report.checks.push('折叠展开保留位置');
 await page.evaluate(k=>localStorage.setItem(k,'{"invalid":true}'),key);await page.reload({waitUntil:'networkidle'});await waitWidth(300);report.checks.push('无效缓存安全回退');
 await page.screenshot({path:dir+'restored.png'});assert(!report.pageErrors.length,report.pageErrors.join('\n'));await context.close();
}catch(e){report.failure=String(e);process.exitCode=1;}finally{await browser.close();fs.writeFileSync(dir+'result.json',JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks,errors:report.pageErrors,failure:report.failure,saved:report.saved}));}
