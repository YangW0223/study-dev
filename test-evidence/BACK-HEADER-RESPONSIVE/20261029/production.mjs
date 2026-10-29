import {browserSuite,createPage,checkCase,assert,origin,detail,dir} from './prod-base.mjs';
const mode=process.argv[2]||'after';
await browserSuite(mode,async({browser,report})=>{
 for(const width of [360,390])for(const long of [false,true]){
  const{page,context,control}=await createPage(browser,report);await page.setViewportSize({width,height:850});
  if(long)control.rules.push({path:'/sys_user/current_info',data:{...detail('fixture'),name:'国际工商管理教育运营平台测试管理员'}});
  await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
  await checkCase(report,page,`header-${width}-${long?'long':'normal'}-name`,async()=>{
   const buttons=page.locator('.layout-nav-bars-breadcrumb-user button:visible');
   const bounds=await buttons.evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return{label:el.getAttribute('aria-label'),x:r.left,right:r.right,width:r.width};}));
   assert(bounds.every(b=>b.x>=0&&b.right<=width+1),'header controls outside viewport '+JSON.stringify(bounds));
   if(long){const name=page.locator('.header-user-name');assert(await name.getAttribute('title')==='国际工商管理教育运营平台测试管理员','full name unavailable');assert(await name.evaluate(el=>el.scrollWidth>el.clientWidth),'long name was not constrained');if(width===390)await page.screenshot({path:dir+'/'+mode+'-header-390-long-name.png'});}
   await page.getByRole('button',{name:'用户菜单',exact:true}).click();await page.getByRole('menuitem',{name:'个人中心',exact:true}).waitFor();await page.keyboard.press('Escape');
   return bounds;
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected write');await context.close();
 }
});
