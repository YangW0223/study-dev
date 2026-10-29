import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const mobile of [true,false]){
  const{page,context}=await createPage(browser,report);await page.setViewportSize({width:mobile?390:1440,height:850});await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
  await checkCase(report,page,mobile?'mobile-labels-follow-open-state':'desktop-toggle-and-breakpoint',async()=>{
   const button=page.locator('button.layout-nav-bars-breadcrumb-icon');await button.waitFor();
   const state=async(label,expanded)=>{assert(await button.getAttribute('aria-label')===label,'incorrect label '+await button.getAttribute('aria-label'));assert(await button.getAttribute('title')===label,'tooltip mismatch');assert(await button.getAttribute('aria-expanded')===String(expanded),'expanded state mismatch');};
   await state(mobile?'展开侧栏':'收起侧栏',!mobile);
   await button.focus();await page.keyboard.press('Enter');await page.waitForTimeout(350);
   await state(mobile?'收起侧栏':'展开侧栏',mobile);
   if(mobile){assert(await page.locator('.layout-aside-mobile-mode').count()===1,'keyboard did not open menu');await page.mouse.click(350,350);await page.waitForTimeout(350);await state('展开侧栏',false);}
   else{await page.setViewportSize({width:390,height:850});await page.waitForTimeout(400);await state('展开侧栏',false);await page.setViewportSize({width:1000,height:850});await page.waitForTimeout(400);await state('收起侧栏',true);}
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected write');await context.close();
 }
});
