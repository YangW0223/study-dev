import {browserSuite,createPage,checkCase,assert,waitUntil,fulfill,origin,labels} from './prod-base.mjs';
await browserSuite(process.argv[2]||'menu',async({browser,report})=>{
 for(const mode of (process.argv[2]==='menu-before'?['error']:['error','forbidden','hold'])){
  const{page,context,control}=await createPage(browser,report);const rule={path:'/sys_dict_item/label/yes_or_no',mode};control.rules.push(rule);
  await page.goto(origin+'/admin/menu',{waitUntil:mode==='hold'?'domcontentloaded':'networkidle'});
  await checkCase(report,page,'menu-'+mode+'-type-dependency',async()=>{
   await page.getByRole('button',{name:/^新\s*增$/}).first().click();const dialog=page.getByRole('dialog',{name:/新\s*增/});await dialog.waitFor();await page.waitForTimeout(300);
   assert(await dialog.locator('form').isVisible(),'yes/no failure hid menu type choice');
   await dialog.getByText('按钮',{exact:true}).click();const save=dialog.locator('.dialog-footer .el-button--primary');await waitUntil(()=>save.isEnabled(),'hidden yes/no blocked button type');
   await dialog.getByPlaceholder('请输入菜单名称').fill('菜单草稿');await dialog.getByText('目录',{exact:true}).first().click();
   if(mode==='hold')await waitUntil(()=>control.held.length===1);else await page.waitForLoadState('networkidle');assert(!await save.isEnabled(),'directory saved before yes/no ready');
   if(mode==='hold')await fulfill(control.held[0],labels('yes_or_no'));
   else{await dialog.getByText('菜单选项加载失败',{exact:true}).waitFor();delete rule.mode;await dialog.getByRole('button',{name:'重试',exact:true}).click();}
   await waitUntil(()=>save.isEnabled());assert(await dialog.getByPlaceholder('请输入菜单名称').inputValue()==='菜单草稿','retry lost menu draft');await dialog.getByRole('button',{name:/^取\s*消$/}).click();await dialog.waitFor({state:'hidden'});
  });assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
 }
});
