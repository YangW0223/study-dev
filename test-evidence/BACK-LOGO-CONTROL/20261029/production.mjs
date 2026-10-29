import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const mobile of [false,true]){
  const{page,context}=await createPage(browser,report);await page.setViewportSize({width:mobile?390:1440,height:850});await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
  await checkCase(report,page,mobile?'logo-follows-breakpoint-with-unchanged-flag':'logo-native-keyboard-and-original-icon',async()=>{
   const logo=page.locator('.layout-aside .layout-logo, .layout-aside .layout-logo-size');await logo.waitFor({state:'attached'});
   if(mobile){await page.evaluate(()=>document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('themeConfig').themeConfig.isCollapse=true);await logo.waitFor();await page.setViewportSize({width:1440,height:850});await page.waitForTimeout(400);assert(await logo.locator('img').count()===1,'collapsed desktop retained mobile full title');await page.setViewportSize({width:390,height:850});await page.waitForTimeout(400);assert(await logo.locator('span').count()===1,'mobile full title not restored');return;}
   assert(await logo.evaluate(el=>el.tagName)==='BUTTON','clickable logo has no native keyboard control');
   const title=await logo.getAttribute('title');assert((await logo.getAttribute('aria-label')).includes(title),'brand name missing from accessible label');
   await logo.focus();await page.keyboard.press('Enter');await page.waitForTimeout(350);
   assert(await logo.getAttribute('aria-expanded')==='false','Enter did not collapse sidebar');
   const source=await logo.locator('img').getAttribute('src');assert(source.includes('logo-mini'),'customer icon source changed');
   const favicon=await page.locator('link[rel="icon"]').getAttribute('href');assert(new URL(favicon,origin).pathname===new URL(source,origin).pathname,'favicon no longer shares customer icon');
   assert(await logo.evaluate(el=>el===document.activeElement),'toggle lost keyboard focus');
   await page.keyboard.press('Space');await page.waitForTimeout(350);assert(await logo.getAttribute('aria-expanded')==='true','Space did not expand once');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected write');await context.close();
 }
});
