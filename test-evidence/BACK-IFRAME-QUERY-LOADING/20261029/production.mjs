import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const query of [true,false]){
  const {page,context,control}=await createPage(browser,report);
  const url=origin+'/fixture-embed',path='/iframes/'+Buffer.from(url).toString('base64');
  control.rules.push({path:'/sys_menu/user_tree',data:[{path:url,name:'fixture.embedded',meta:{title:'MBA案例库',isIframe:true,isLink:url,isKeepAlive:false}}]});
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="zh"><title>MBA案例</title><h1>MBA案例库</h1><p>受控内嵌页</p></html>'}));
  await page.goto(origin+path+(query?'?course=mba#case':''),{waitUntil:'networkidle'});
  await checkCase(report,page,query?'query-hash-direct-entry':'query-page-refresh-finishes-loading',async()=>{
   const frame=page.locator('iframe[data-url]');await frame.waitFor();
   await page.frameLocator('iframe[data-url]').getByRole('heading',{name:'MBA案例库'}).waitFor();
   await page.waitForTimeout(300);
   assert(await page.locator('.layout-iframe .el-loading-mask:visible').count()===0,'initial iframe loading did not finish');
   if(query){assert(new URL(page.url()).search==='?course=mba','query lost');return;}
   await frame.evaluate(el=>el.dataset.fixtureOriginal='true');
   await page.evaluate(path=>document.querySelector('#app').__vue_app__.config.globalProperties.$router.push(path+'?course=mba'),path);
   await page.waitForTimeout(300);
   assert(await frame.getAttribute('data-fixture-original')==='true','query navigation recreated iframe');
   await page.locator('.layout-nav-bars-tags-view-ul-li.is-active').filter({hasText:'MBA案例库'}).click({button:'right'});
   await page.getByRole('menu',{name:'页签操作',exact:true}).getByRole('menuitem',{name:'刷新',exact:true}).click();
   await page.waitForTimeout(500);
   await frame.waitFor();assert(await frame.getAttribute('data-fixture-original')===null,'refresh retained old iframe');
   await page.frameLocator('iframe[data-url]').getByRole('heading',{name:'MBA案例库'}).waitFor();
   assert(await page.locator('.layout-iframe .el-loading-mask:visible').count()===0,'refreshed iframe loading did not finish');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');
  await context.close();
 }
});
