import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const late of [false,true]){
  const{page,context}=await createPage(browser,report);
  await page.addInitScript(late=>{const original=Element.prototype.requestFullscreen;window.__qaRestoreFullscreen=()=>Element.prototype.requestFullscreen=original;Element.prototype.requestFullscreen=function(){window.__qaFullscreenCalls=(window.__qaFullscreenCalls||0)+1;return late?new Promise((resolve,reject)=>window.__qaRejectFullscreen=()=>reject(new Error('fixture fullscreen denied'))):Promise.reject(new Error('fixture fullscreen denied'));};},late);
  await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
  await checkCase(report,page,late?'unmounted-fullscreen-rejection-is-silent':'rejected-fullscreen-feedback-and-real-retry',async()=>{
   const button=page.getByRole('button',{name:'进入全屏',exact:true});assert(await button.isEnabled(),'fullscreen fixture unavailable');await button.click();
   if(late){
    await page.evaluate(()=>document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('themeConfig').themeConfig.layout='transverse');await page.waitForTimeout(450);
    await page.evaluate(()=>window.__qaRejectFullscreen());await page.waitForTimeout(200);
    assert(await page.getByText('无法切换全屏，请检查浏览器设置后重试',{exact:true}).count()===0,'late warning leaked into new layout');
    assert(await page.getByRole('button',{name:'进入全屏',exact:true}).isEnabled(),'new header inherited pending state');return;
   }
   await page.waitForTimeout(150);assert(await page.getByText('无法切换全屏，请检查浏览器设置后重试',{exact:true}).count()===1,'fullscreen denial has no feedback');
   assert(await button.isEnabled(),'failed request left button disabled');assert(await button.getAttribute('aria-pressed')==='false','failed request marked fullscreen');
   await page.evaluate(()=>window.__qaRestoreFullscreen());await button.click();
   await page.getByRole('button',{name:'退出全屏',exact:true}).waitFor();assert(await page.evaluate(()=>Boolean(document.fullscreenElement)),'real fullscreen retry did not enter');
   await page.evaluate(()=>document.exitFullscreen());await page.getByRole('button',{name:'进入全屏',exact:true}).waitFor();
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
 }
});
