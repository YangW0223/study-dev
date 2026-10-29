import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const action of ['收藏','刷新']){
  const{page,context}=await createPage(browser,report);await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
  await checkCase(report,page,'keyboard-'+(action==='收藏'?'favorite':'refresh')+'-returns-to-tab',async()=>{
   const tab=page.locator('.layout-nav-bars-tags-view-ul-li.is-active').filter({hasText:'内容管理'});
   await tab.focus();await page.keyboard.press('Shift+F10');
   const menu=page.getByRole('menu',{name:'页签操作',exact:true});await menu.waitFor();
   await menu.getByRole('menuitem',{name:action,exact:true}).focus();await page.keyboard.press('Enter');
   await menu.waitFor({state:'hidden'});await page.waitForTimeout(250);
   assert(await tab.evaluate(el=>el===document.activeElement),'menu action lost original tab focus');
   assert(new URL(page.url()).pathname==='/course/content','action changed actual route');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
 }
});
