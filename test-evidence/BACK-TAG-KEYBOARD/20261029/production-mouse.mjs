import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite('production-mouse',async({browser,report})=>{
 const{page}=await createPage(browser,report);page.setDefaultTimeout(15000);
 await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
 const menu=page.getByRole('menu',{name:'页签操作',exact:true});
 const tag=page.locator('.layout-nav-bars-tags-view-ul-li').filter({hasText:'内容管理'});
 await checkCase(report,page,'tag-menu-escape-close',async()=>{await tag.click({button:'right'});await menu.waitFor();await page.keyboard.press('Escape');await menu.waitFor({state:'hidden'});});
 await checkCase(report,page,'tag-menu-outside-close-and-position',async()=>{await tag.click({button:'right'});await menu.waitFor();await page.waitForTimeout(300);const rect=await menu.boundingBox();assert(rect&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=1440&&rect.y+rect.height<=900,'menu outside viewport');assert(await menu.locator('.context-menu-arrow').isVisible(),'arrow missing');await page.getByRole('heading',{name:'内容管理',exact:true}).click();await menu.waitFor({state:'hidden'});});
 await page.setViewportSize({width:500,height:900});
 for(const path of ['/admin/menu','/system/param','/system/msg/info','/system/msg/template']){await page.evaluate(path=>document.querySelector('#app').__vue_app__.config.globalProperties.$router.push(path),path);await page.waitForTimeout(450);}
 await checkCase(report,page,'overflow-menu-first-right-click-and-close-correct-tag',async()=>{
  await page.getByRole('button',{name:'更多页签',exact:true}).click();
  const row=page.locator('.tags-view-overflow-menu .el-dropdown-menu__item:visible').first();await row.waitFor();const targetId=await row.getAttribute('data-tag-id');assert(targetId,'missing overflow tag id');
  await row.click({button:'right'});await menu.waitFor();await page.waitForTimeout(300);
  const rect=await menu.boundingBox();assert(rect&&rect.x>=0&&rect.x+rect.width<=500&&rect.y+rect.height<=900,'overflow context outside viewport');
  await menu.getByRole('menuitem',{name:'关闭',exact:true}).click();await menu.waitFor({state:'hidden'});
  assert(await page.locator('.layout-nav-bars-tags-view-ul-li').evaluateAll((els,id)=>els.every(el=>el.dataset.url!==id),targetId),'wrong tag closed');
  assert(new URL(page.url()).pathname==='/system/msg/template','active page incorrectly changed');
 });
 assert(report.requests.every(r=>r.method==='GET'),'unexpected business write');
});
