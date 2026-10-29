import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const scenario of ['rapid-reopen','body-class-preserved','desktop-boundary']){
  const {page,context}=await createPage(browser,report);await page.setViewportSize({width:scenario==='desktop-boundary'?1000:390,height:850});
  await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
  const setOpen=()=>page.evaluate(()=>document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('themeConfig').themeConfig.isCollapse=true);
  await checkCase(report,page,scenario,async()=>{
   await page.evaluate(()=>document.body.classList.add('fixture-preserved'));
   await setOpen();await page.waitForTimeout(60);
   if(scenario==='desktop-boundary'){
    assert(await page.locator('.layout-aside-mobile-mode').count()===0,'1000px wrongly opened mobile overlay');
    assert(await page.locator('.layout-aside-pc-64').count()===1,'desktop collapse lost');return;
   }
   await page.locator('.layout-aside-mobile-mode').waitFor();
   if(scenario==='rapid-reopen'){
    await page.mouse.click(350,350);await page.waitForTimeout(80);await setOpen();await page.waitForTimeout(400);
    assert(await page.locator('.layout-aside-mobile-mode').count()===1,'old close removed active overlay');
   }
   assert(await page.evaluate(()=>document.body.classList.contains('fixture-preserved')),'body classes were replaced');
   await page.mouse.click(350,350);await page.waitForTimeout(400);
   assert(await page.locator('.layout-aside-mobile-mode').count()===0,'overlay did not close');
   assert(await page.evaluate(()=>document.body.classList.contains('fixture-preserved')),'closing removed body classes');
   assert(await page.evaluate(()=>!document.body.classList.contains('layout-aside-mobile-lock')),'own body lock left behind');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
 }
});
