import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite('production-open',async({browser,report})=>{
 const{page}=await createPage(browser,report);await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
 const tag=page.locator('.layout-nav-bars-tags-view-ul-li').filter({hasText:'内容管理'}),menu=page.getByRole('menu',{name:'页签操作',exact:true});
 for(const key of ['Shift+F10','ContextMenu']) await checkCase(report,page,'keyboard-open-'+key.replace('+','-'),async()=>{await tag.focus();await page.keyboard.press(key);await page.waitForTimeout(300);assert(await menu.isVisible(),'keyboard context menu did not open');assert(await menu.evaluate(el=>el.contains(document.activeElement)),'keyboard focus stayed outside menu');await page.keyboard.press('Escape');await menu.waitFor({state:'hidden'});});
});
