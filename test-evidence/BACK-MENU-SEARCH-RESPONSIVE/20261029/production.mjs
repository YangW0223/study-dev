import {browserSuite,createPage,checkCase,assert,origin,dir} from './prod-base.mjs';
await browserSuite('production',async({browser,report})=>{
 for(const [id,width,height,dark] of [['mobile390',390,844,false],['mobile360',360,640,false],['desktop',1440,900,false],['landscape-short',640,320,false],['mobile-dark',390,844,true]]){
  const{page,context}=await createPage(browser,report,{viewport:{width,height}});await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
  if(dark)await page.evaluate(()=>document.documentElement.dataset.theme='dark');
  await checkCase(report,page,id+'-search-geometry-and-navigation',async()=>{
   await page.getByRole('button',{name:'菜单搜索',exact:true}).click();const input=page.getByPlaceholder('菜单搜索：支持中文、路由路径',{exact:true});await input.waitFor();await input.fill('管理');await page.waitForTimeout(500);
   const dialog=page.getByRole('dialog',{name:'菜单搜索',exact:true});const search=await dialog.locator('.el-dialog').boundingBox();assert(search&&search.x>=15&&search.x+search.width<=width-15&&search.width<=561,'dialog outside viewport: '+JSON.stringify(search));
   const rect=await input.boundingBox();assert(rect&&rect.width>width*.3&&rect.x>=16&&rect.x+rect.width<=width-16,'input invalid geometry: '+JSON.stringify(rect));
   const popper=page.locator('.menu-search-suggestions:visible');await popper.waitFor();const list=await popper.boundingBox();assert(list&&list.x>=0&&list.x+list.width<=width+1&&list.y>=0&&list.y+list.height<=height+1,'suggestions outside viewport: '+JSON.stringify(list));
   await input.fill('/system/param');await page.waitForTimeout(450);await popper.getByText('参数管理',{exact:true}).click();console.log(id,'selected-route');await dialog.waitFor({state:'hidden'});await page.getByRole('heading',{name:'参数管理',exact:true}).waitFor();
   await page.getByRole('button',{name:'菜单搜索',exact:true}).click();await input.waitFor();assert(await input.inputValue()==='','reopen search not cleared');await input.focus();await page.waitForTimeout(400);await page.keyboard.press('Escape');await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   return {search,rect,list};
  });
  await context.close();
 }
 const{page}=await createPage(browser,report,{viewport:{width:390,height:844}});await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
 await checkCase(report,page,'long-menu-title-ellipsis-and-full-title',async()=>{const full='超长菜单'+ '名称'.repeat(35);await page.evaluate(full=>{const store=document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('tagsViewRoutes');store.tagsViewRoutes.find(r=>r.path==='/system/param').meta.title=full;},full);await page.getByRole('button',{name:'菜单搜索',exact:true}).click();const input=page.getByPlaceholder('菜单搜索：支持中文、路由路径',{exact:true});await input.fill('超长菜单');await page.waitForTimeout(500);const title=page.locator('.menu-search-suggestions:visible .menu-search-option-title');assert(await title.getAttribute('title')===full,'full native title missing');const geometry=await title.evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth,ellipsis:getComputedStyle(el).textOverflow}));assert(geometry.scroll>geometry.client&&geometry.ellipsis==='ellipsis','long label did not truncate');await page.screenshot({path:dir+'/mobile-long-title.png'});return geometry;});
 assert(report.requests.every(r=>r.method==='GET'),'unexpected business write');
});
