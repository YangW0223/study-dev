import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const [id,root,url,title] of [['different-prefix','/training','/course/content','内容管理'],['same-prefix','/course','/course/content','内容管理'],['parameter-detail','/training','/course/content/42?mode=preview','内容详情']]){
  const{page,context,control}=await createPage(browser,report);
  control.rules.push({path:'/sys_menu/user_tree',data:[{path:root,name:'training.group',meta:{title:'课程管理'},children:[{path:'/course/content',name:'content.normal',meta:{title:'内容管理',isKeepAlive:true}},{path:'/course/content/:id',name:'content.detail',meta:{title:'内容详情',isHide:true,isKeepAlive:true}}]}]});
  await page.goto(origin+url,{waitUntil:'networkidle'});
  await checkCase(report,page,id,async()=>{
   const breadcrumb=page.locator('.layout-nav-bars-breadcrumb');await breadcrumb.waitFor();
   const labels=(await breadcrumb.locator('.el-breadcrumb__inner').allTextContents()).map(x=>x.trim());
   assert(JSON.stringify(labels)===JSON.stringify(['首页','课程管理',title]),'incorrect trail '+JSON.stringify(labels));
   assert(new URL(page.url()).pathname+new URL(page.url()).search===url,'actual URL changed');
   if(id==='parameter-detail')assert(await page.locator('.layout-aside').getByRole('menuitem',{name:'内容详情',exact:true}).count()===0,'hidden detail became visible');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected write');await context.close();
 }
});
