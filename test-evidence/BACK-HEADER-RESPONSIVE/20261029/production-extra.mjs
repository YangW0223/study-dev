import {browserSuite,createPage,checkCase,assert,origin,detail} from './prod-base.mjs';
await browserSuite(process.argv[2]||'extra',async({browser,report})=>{
 for(const [layout,width]of [['defaults',768],['defaults',1000],['defaults',1440],['classic',1440],['transverse',1440],['columns',1440]]){
  const{page,context,control}=await createPage(browser,report);await page.setViewportSize({width,height:900});
  control.rules.push({path:'/sys_user/current_info',data:{...detail('fixture'),name:'国际工商管理教育运营平台测试管理员'}});
  await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
  if(layout!=='defaults'){await page.evaluate(layout=>document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('themeConfig').themeConfig.layout=layout,layout);await page.waitForTimeout(450);}
  await checkCase(report,page,layout+'-'+width+'-long-name',async()=>{
   const controls=await page.locator('.layout-nav-bars-breadcrumb-user button:visible').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return{label:el.getAttribute('aria-label'),left:r.left,right:r.right};}));
   assert(controls.length>=6,'header controls missing');assert(controls.every(r=>r.left>=0&&r.right<=width+1),'controls clipped '+JSON.stringify(controls));
   assert(await page.locator('.header-user-name').getAttribute('title')==='国际工商管理教育运营平台测试管理员','full-name hint missing');
   await page.getByRole('button',{name:'用户菜单',exact:true}).click();await page.getByRole('menuitem',{name:'个人中心',exact:true}).waitFor();await page.keyboard.press('Escape');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected write');await context.close();
 }
});
