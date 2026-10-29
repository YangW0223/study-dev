import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'extra',async({browser,report})=>{
 const {page,context,control}=await createPage(browser,report);
 const urls=['/fixture-embed-a','/fixture-embed-b'].map(path=>origin+path);
 const paths=urls.map(url=>'/iframes/'+Buffer.from(url).toString('base64'));
 control.rules.push({path:'/sys_menu/user_tree',data:urls.map((url,index)=>({path:url,name:'fixture.embed.'+index,meta:{title:'案例库'+index,isIframe:true,isLink:url,isKeepAlive:false}}))});
 for(const [index,url]of urls.entries())await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><h1>案例库'+index+'</h1>'}));
 await page.goto(origin+paths[0]+'?course=mba',{waitUntil:'networkidle'});
 await checkCase(report,page,'switch-iframe-groups-retains-loaded-page',async()=>{
  const visible=()=>page.locator('iframe[data-url]:visible');
  await visible().waitFor();await page.frameLocator('iframe[data-url]:visible').getByRole('heading',{name:'案例库0'}).waitFor();
  await visible().evaluate(el=>el.dataset.fixtureRetained='yes');
  await page.evaluate(path=>document.querySelector('#app').__vue_app__.config.globalProperties.$router.push(path+'?case=2'),paths[1]);
  await page.waitForTimeout(400);await page.frameLocator('iframe[data-url]:visible').getByRole('heading',{name:'案例库1'}).waitFor();
  assert(await visible().getAttribute('data-fixture-retained')===null,'wrong iframe active');
  await page.evaluate(path=>document.querySelector('#app').__vue_app__.config.globalProperties.$router.push(path+'?course=finance#return'),paths[0]);
  await page.waitForTimeout(400);
  assert(await visible().getAttribute('data-fixture-retained')==='yes','return recreated loaded iframe');
  assert(await page.locator('.layout-iframe .el-loading-mask:visible').count()===0,'return left loading overlay');
  assert(await page.locator('iframe[data-url]').count()===2,'iframe cache count wrong');
 });
 assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
});
