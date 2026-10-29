import {browserSuite,createPage,checkCase,assert,waitUntil,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'table',async({browser,report})=>{
 for(const mode of(process.argv[2]==='table-before'?['error']:['error','forbidden'])){
  const{page,context,control}=await createPage(browser,report);control.rules.push({path:'/sys_dict_item/label/knowledge_type',mode});
  await page.goto(origin+'/course/knowledge',{waitUntil:'networkidle'});
  await checkCase(report,page,'table-'+mode+'-unused-type',async()=>{
   await page.locator('.course-choice').first().click();await page.getByRole('button',{name:'全部展开',exact:true}).click();await page.getByText('验证节A',{exact:true}).click();
   await page.getByRole('button',{name:'新增知识点',exact:true}).click();const dialog=page.getByRole('dialog',{name:/新\s*增/});await dialog.waitFor();await page.waitForLoadState('networkidle');
   const save=dialog.locator('.dialog-footer .el-button--primary');assert(await save.isEnabled(),'unused knowledge type blocked table form');
   assert(!report.requests.some(x=>x.path==='/sys_dict_item/label/knowledge_type'),'table read hidden type options');
   await dialog.getByPlaceholder('请输入知识点').fill('表格草稿');await dialog.getByRole('button',{name:/^取\s*消$/}).click();await dialog.waitFor({state:'hidden'});
  });assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
 }
});
