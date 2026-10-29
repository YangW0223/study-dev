import {chromium} from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import {dataFor,permissions} from '../../BACK-FORM-OPTION-DEPENDENCIES/20261029/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),origin='http://127.0.0.1:8911';
const favorites=[{path:'/home',meta:{title:'首页',icon:'ele-House'}},{path:'/course/knowledge',meta:{title:'知识管理',icon:'ele-Share'}},{path:'/course/content',meta:{title:'很长的课程管理与教学资料快捷入口'.repeat(4),icon:'ele-Document'}}];
const report={checks:[],pageErrors:[],actualBusinessWrites:0,blockedWrites:[]};
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const assert=(ok,msg)=>{if(!ok)throw new Error(msg)};
async function setup(width=1440,touch=false){
 const c=await browser.newContext({viewport:{width,height:1000},hasTouch:touch,isMobile:touch});
 await c.addCookies([{name:'study-back:token',value:'fixture-only',url:origin}]);
 await c.addInitScript(favorites=>{if(!localStorage.getItem('favorite-fixture-initialized')){localStorage.setItem('tagsViewRoutes',JSON.stringify({tagsViewRoutes:[],favoriteRoutes:favorites}));localStorage.setItem('favorite-fixture-initialized','1');}},favorites);
 await c.route('**/*',route=>{const req=route.request(),u=new URL(req.url());if(u.origin!==origin)return route.abort();if(!u.pathname.startsWith('/api/'))return route.continue();if(req.method()!=='GET'){report.blockedWrites.push(u.pathname);return route.abort();}const p=u.pathname.slice(4);return route.fulfill({contentType:'application/json',body:JSON.stringify({code:0,data:p==='/sys_user/current_info'?{...dataFor(p,u),permissions}:dataFor(p,u)})});});
 const page=await c.newPage();page.setDefaultTimeout(8000);page.on('pageerror',e=>report.pageErrors.push(e.message));await page.goto(origin+'/home',{waitUntil:'networkidle'});await page.locator('.favorite-item').first().waitFor();return{c,page};
}
async function check(id,fn){if(process.env.CASE&&process.env.CASE!==id)return;try{const details=await fn();report.checks.push({id,status:'passed',details});console.log(id,'passed')}catch(e){report.checks.push({id,status:'failed',error:String(e)});console.log(id,'FAILED',String(e).slice(0,500))}}
try{
 for(const width of [1440,700,390])for(const theme of ['light','dark'])await check(`natural-width-${width}-${theme}`,async()=>{
  const{c,page}=await setup(width);try{
   await page.evaluate(theme=>document.documentElement.setAttribute('data-theme',theme),theme);
   const rows=await page.locator('.favorite-item').evaluateAll(xs=>xs.map(el=>{const r=el.getBoundingClientRect(),t=el.querySelector('.container-span'),tr=t.getBoundingClientRect(),b=el.querySelector('.favorite-remove').getBoundingClientRect();return{x:r.x,right:r.right,width:r.width,height:r.height,closeWidth:b.width,closeHeight:b.height,topGap:b.y-r.y,rightGap:r.right-b.right,textRight:tr.right,closeLeft:b.x,textTruncated:t.scrollWidth>t.clientWidth}}));
   assert(rows[0].width<rows[1].width,'Cards incorrectly have equal widths');assert(rows[1].width<rows[2].width,'Long title did not get more space');assert(rows.every(r=>r.width<=320.1&&r.x>=0&&r.right<=width&&r.height===rows[0].height),'Size or wrapping incorrect');assert(rows[2].textTruncated,'Long text not truncated');assert(rows.every(r=>r.closeWidth>=28&&r.closeHeight>=28&&r.topGap<10&&r.rightGap<10&&r.textRight<=r.closeLeft),'Remove button overlaps text or not in top right');
   const remove=page.locator('.favorite-remove').first();assert(await remove.evaluate(el=>getComputedStyle(el).opacity)==='0','Desktop remove visible at rest');
   await page.locator('.favorite-item').first().hover();await page.waitForTimeout(200);assert(await remove.evaluate(el=>getComputedStyle(el).opacity)==='1','Hover did not reveal remove');
   await remove.hover();await page.getByRole('tooltip',{name:'移除快捷入口',exact:true}).waitFor();
   const colors=await remove.evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color}));
   await page.locator('.box-card').screenshot({path:path.join(dir,`cards-${width}-${theme}.png`)});return{rows,colors};
  }finally{await c.close()}
 });
 await check('context-menu-saved-state-toggle-and-keyboard',async()=>{const{c,page}=await setup();try{
  const tab=page.getByRole('tab',{name:/首页/}).first();
  await tab.click({button:'right'});const saved=page.getByRole('menuitem',{name:'已收藏',exact:true});await saved.waitFor();assert(await saved.getAttribute('title')==='点击取消收藏','Saved action hint missing');await page.locator('.custom-contextmenu').screenshot({path:path.join(dir,'saved-context-menu.png')});await saved.click();await page.waitForFunction(()=>document.querySelectorAll('.favorite-item').length===2);assert(new URL(page.url()).pathname==='/home','Unfavorite navigated');
  await tab.click({button:'right'});await page.getByRole('menuitem',{name:'收藏',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.favorite-item').length===3);
  await tab.focus();await page.keyboard.press('Shift+F10');await page.getByRole('menuitem',{name:'已收藏',exact:true}).waitFor();await page.keyboard.press('End');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelectorAll('.favorite-item').length===2);assert(new URL(page.url()).pathname==='/home','Keyboard toggle navigated');await page.reload({waitUntil:'networkidle'});await page.getByRole('tab',{name:/首页/}).first().click({button:'right'});await page.getByRole('menuitem',{name:'收藏',exact:true}).waitFor();return{savedActionAlwaysVisible:true,mouseToggle:true,keyboardToggle:true,persisted:true};
 }finally{await c.close()}});
 await check('hover-animation-and-reduced-motion',async()=>{const{c,page}=await setup();try{
  const card=page.locator('.favorite-item').first();const initial=await card.boundingBox();await card.hover();await page.waitForTimeout(250);const hovered=await card.boundingBox();assert(Math.abs(hovered.y-initial.y+2)<0.5,'Hover lift incorrect');assert(await card.evaluate(el=>getComputedStyle(el).boxShadow)!=='none','Hover shadow absent');await page.mouse.move(0,0);await page.waitForTimeout(250);const restored=await card.boundingBox();assert(Math.abs(restored.y-initial.y)<0.5,'Hover did not settle back');await page.emulateMedia({reducedMotion:'reduce'});await card.hover();const reduced=await card.evaluate(el=>({transform:getComputedStyle(el).transform,duration:getComputedStyle(el).transitionDuration}));assert(reduced.transform==='none'&&reduced.duration==='0s','Reduced motion ignored');return{liftPixels:2,returnsToRest:true,reducedMotion:true};
 }finally{await c.close()}});
 await check('mouse-remove-no-navigation-persists-after-reload',async()=>{const{c,page}=await setup();try{
  await page.locator('.favorite-item').nth(1).hover();await page.getByRole('button',{name:'移除快捷入口：知识管理',exact:true}).click();await page.waitForTimeout(100);
  assert(new URL(page.url()).pathname==='/home','Removal navigated');assert(await page.locator('.favorite-item').count()===2,'Wrong number removed');await page.reload({waitUntil:'networkidle'});assert(await page.locator('.favorite-item').count()===2,'Removal not persisted');assert(await page.getByRole('button',{name:'知识管理',exact:true}).count()===0,'Removed favorite returned');return{onlyLocalFavoriteRemoved:true};
 }finally{await c.close()}});
 await check('keyboard-tab-removal-and-space-navigation',async()=>{const{c,page}=await setup();try{
  await page.locator('.favorite-item').first().locator('.container').focus();await page.keyboard.press('Tab');await page.waitForTimeout(200);
  const focused=await page.evaluate(()=>({name:document.activeElement.getAttribute('aria-label'),opacity:getComputedStyle(document.activeElement).opacity}));assert(focused.name==='移除快捷入口：首页'&&focused.opacity==='1','Remove not reachable/visible with Tab');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelectorAll('.favorite-item').length===2);assert(await page.locator('.favorite-item').count()===2&&new URL(page.url()).pathname==='/home','Keyboard removal navigated or removed wrong count');
  await page.locator('.favorite-remove').first().focus();await page.keyboard.press('Space');await page.waitForFunction(()=>document.querySelectorAll('.favorite-item').length===1);assert(new URL(page.url()).pathname==='/home','Space removal navigated');await page.locator('.favorite-item').first().locator('.container').focus();await page.keyboard.press('Space');await page.waitForURL('**/course/content');return{tabRemove:true,enterAndSpaceRemove:true,entryNavigation:true};
 }finally{await c.close()}});
 await check('touch-remove-visible-and-single-tap',async()=>{const{c,page}=await setup(390,true);try{
  const remove=page.getByRole('button',{name:'移除快捷入口：首页',exact:true});assert(await remove.evaluate(el=>getComputedStyle(el).opacity)==='1','Touch remove hidden');await page.locator('.box-card').screenshot({path:path.join(dir,'cards-touch.png')});await remove.tap();assert(await page.locator('.favorite-item').count()===2&&new URL(page.url()).pathname==='/home','Touch removal wrong');
  for(let i=0;i<2;i++)await page.locator('.favorite-remove').first().tap();await page.getByText('当前无数据，请在标签页上右键单击以收藏',{exact:true}).waitFor();return{touchAndEmptyState:true};
 }finally{await c.close()}});
}finally{await browser.close();fs.writeFileSync(path.join(dir,process.env.REPORT_NAME||'browser.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks.length,failed:report.checks.filter(c=>c.status==='failed').map(c=>c.id),pageErrors:report.pageErrors,actualBusinessWrites:0}));process.exitCode=report.checks.some(c=>c.status==='failed')||report.pageErrors.length?1:0;}
