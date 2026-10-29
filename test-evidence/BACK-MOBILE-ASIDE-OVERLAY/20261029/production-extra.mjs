import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'extra',async({browser,report})=>{
 const{page,context}=await createPage(browser,report);await page.setViewportSize({width:390,height:850});
 await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
 await checkCase(report,page,'layout-unmount-releases-own-body-lock',async()=>{
  await page.evaluate(()=>document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('themeConfig').themeConfig.isCollapse=true);
  await page.locator('.layout-aside-mobile-mode').waitFor();
  assert(await page.evaluate(()=>getComputedStyle(document.body).overflow==='hidden'),'open overlay did not lock scroll');
  await page.evaluate(()=>{document.body.classList.add('fixture-preserved');document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('themeConfig').themeConfig.layout='transverse';});
  await page.waitForTimeout(500);
  assert(await page.locator('.layout-aside-mobile-mode').count()===0,'unmounted overlay remained');
  assert(await page.evaluate(()=>!document.body.classList.contains('layout-aside-mobile-lock')&&!document.body.classList.contains('el-popup-parent--hidden')),'unmounted scroll lock remained');
  assert(await page.evaluate(()=>document.body.classList.contains('fixture-preserved')),'unmount erased other body class');
 });
 assert(report.requests.every(x=>x.method==='GET'),'unexpected write');await context.close();
});
