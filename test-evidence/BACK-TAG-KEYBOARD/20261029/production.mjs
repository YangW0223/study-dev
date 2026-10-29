import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite('production',async({browser,report})=>{
 const{page}=await createPage(browser,report);page.setDefaultTimeout(15000);await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
 const tag=page.locator('.layout-nav-bars-tags-view-ul-li').filter({hasText:'内容管理'}),menu=page.getByRole('menu',{name:'页签操作',exact:true});
 await checkCase(report,page,'keyboard-arrows-home-end-escape-focus',async()=>{
  await tag.focus();await page.keyboard.press('Shift+F10');await menu.waitFor();await page.waitForTimeout(200);
  const focused=()=>page.evaluate(()=>document.activeElement?.textContent?.trim());
  assert(await focused()==='刷新','first item not focused');await page.keyboard.press('ArrowDown');assert(await focused()==='关闭','down focus failed');
  await page.keyboard.press('End');assert(await focused()==='收藏','end focus failed');await page.keyboard.press('Home');assert(await focused()==='刷新','home failed');await page.keyboard.press('ArrowUp');assert(await focused()==='收藏','up wrap failed');
  await page.keyboard.press('Escape');await menu.waitFor({state:'hidden'});assert(await tag.evaluate(el=>el===document.activeElement),'Escape did not return focus');
 });
 await checkCase(report,page,'keyboard-tab-closes-without-focus-loss',async()=>{await tag.focus();await page.keyboard.press('ContextMenu');await menu.waitFor();await page.waitForTimeout(200);await page.keyboard.press('Tab');await menu.waitFor({state:'hidden'});assert(await page.evaluate(()=>document.activeElement!==document.body),'Tab lost focus');});
 await page.setViewportSize({width:500,height:900});
 for(const path of ['/admin/menu','/system/param','/system/msg/info','/system/msg/template']){await page.evaluate(path=>document.querySelector('#app').__vue_app__.config.globalProperties.$router.push(path),path);await page.waitForTimeout(450);}
 await checkCase(report,page,'overflow-keyboard-open-escape-return',async()=>{await page.getByRole('button',{name:'更多页签',exact:true}).click();const row=page.locator('.tags-view-overflow-menu .el-dropdown-menu__item:visible').first();await row.waitFor();await row.focus();await page.keyboard.press('Shift+F10');await menu.waitFor();await page.waitForTimeout(200);assert(await menu.evaluate(el=>el.contains(document.activeElement)),'overflow menu focus missing');await page.keyboard.press('Escape');await menu.waitFor({state:'hidden'});assert(await page.getByRole('button',{name:'更多页签',exact:true}).evaluate(el=>el===document.activeElement),'more trigger focus did not return');await row.waitFor({state:'hidden'});});
 await checkCase(report,page,'new-mouse-intent-cancels-pending-overflow-keyboard',async()=>{
  await page.getByRole('button',{name:'更多页签',exact:true}).click();
  const row=page.locator('.tags-view-overflow-menu .el-dropdown-menu__item:visible').first();await row.waitFor();const oldId=await row.getAttribute('data-tag-id');
  await row.evaluate(el=>{el.dispatchEvent(new KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true,cancelable:true}));const current=document.querySelector('.layout-nav-bars-tags-view-ul-li.is-active');current.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));});
  await menu.waitFor();await page.waitForTimeout(300);await menu.getByRole('menuitem',{name:'关闭',exact:true}).click();await menu.waitFor({state:'hidden'});
  assert(await page.locator('.layout-nav-bars-tags-view-ul-li').evaluateAll((els,id)=>els.some(el=>el.dataset.url===id),oldId),'stale keyboard target was closed');
  assert(await page.locator('.layout-nav-bars-tags-view-ul-li').evaluateAll(els=>els.every(el=>el.dataset.url!=='/system/msg/template')),'latest mouse target was not closed');
 });
 assert(report.requests.every(r=>r.method==='GET'),'unexpected business write');
});
