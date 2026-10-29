import {browserSuite,createPage,checkCase,assert,waitUntil,fulfill,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const mode of ['error','forbidden','hold']){
  const{page,context,control}=await createPage(browser,report);const rule={path:'/sys_dict_item/label/status',mode};control.rules.push(rule);
  await page.goto(origin+'/admin/user',{waitUntil:mode==='hold'?'domcontentloaded':'networkidle'});await page.getByRole('heading',{name:'用户管理',exact:true}).waitFor();
  const roleDone=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/sys_role/select');await page.getByRole('button',{name:/^新\s*增$/}).click();await roleDone;
  const dialog=page.getByRole('dialog',{name:/新\s*增/});await dialog.waitFor();
  await checkCase(report,page,'user-options-'+mode+'-recovery',async()=>{
   const save=dialog.locator('.el-dialog__footer .el-button--primary');
   if(mode==='hold'){
    await waitUntil(()=>control.held.length===1);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert(!await save.isEnabled(),'form became ready before required options');await fulfill(control.held[0],[{label:'启用',value:'enabled'},{label:'禁用',value:'disabled'}]);
   }else{
    await page.waitForLoadState('networkidle');assert(!await save.isEnabled(),'failed required options left form ready');await dialog.getByText('表单加载失败',{exact:true}).waitFor();
    delete rule.mode;await dialog.getByRole('button',{name:'重试',exact:true}).click();
   }
   await waitUntil(()=>save.isEnabled());await dialog.getByText('启用',{exact:true}).waitFor();await dialog.getByPlaceholder('请输入用户名').fill('fixture-only');
   assert(await dialog.getByPlaceholder('请输入用户名').inputValue()==='fixture-only','recovered form unusable');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected user write');await context.close();
 }
 const{page,context,control}=await createPage(browser,report);
 control.rules.push({path:'/sys_dict_item/label/status',mode:'hold'});
 await page.goto(origin+'/admin/user',{waitUntil:'networkidle'});
 await checkCase(report,page,'user-options-reopen-edit',async()=>{
  await page.getByRole('button',{name:/^新\s*增$/}).click();
  await waitUntil(()=>control.held.length===1);
  const add=page.getByRole('dialog',{name:/新\s*增/});
  await add.getByRole('button',{name:/^取\s*消$/}).click();await add.waitFor({state:'hidden'});
  await page.getByRole('button',{name:/^更\s*新$/}).first().click();
  const edit=page.getByRole('dialog',{name:/更\s*新/});await edit.waitFor();
  await waitUntil(()=>edit.locator('.el-dialog__footer .el-button--primary').isEnabled());
  const name=edit.getByPlaceholder('请输入姓名');const expected=await name.inputValue();
  assert(expected.startsWith('姓名'),'edit detail absent');
  await fulfill(control.held[0],[{label:'启用',value:'enabled'}]);
  await page.waitForLoadState('networkidle');assert(await name.inputValue()===expected,'old options overwrote edit');
  assert(await edit.getByPlaceholder('请输入用户名').isVisible(),'edit no longer visible');
 });
 assert(report.requests.every(x=>x.method==='GET'),'unexpected user write');await context.close();

});
