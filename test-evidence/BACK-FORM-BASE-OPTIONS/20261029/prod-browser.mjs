import {browserSuite,createPage,checkCase,assert,waitUntil,fulfill,origin,labels} from './prod-base.mjs';
const cases=[['menu','/admin/menu','menu_type','菜单名称'],['param','/system/param','param_type','参数名称'],['config','/system/config/info','set_type','配置类型']];
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const[id,path,type,field]of cases)for(const mode of (process.argv[2]==='before'?['error']:['error','forbidden','hold'])){
  const{page,context,control}=await createPage(browser,report);const rule={path:'/sys_dict_item/label/'+type,mode};control.rules.push(rule);
  await page.goto(origin+path,{waitUntil:mode==='hold'?'domcontentloaded':'networkidle'});
  await checkCase(report,page,id+'-'+mode+'-recovery',async()=>{
   await page.getByRole('button',{name:/^新\s*增$/}).first().click();const dialog=page.getByRole('dialog',{name:/新\s*增/});await dialog.waitFor();const save=dialog.locator('.el-dialog__footer .el-button--primary');
   if(mode==='hold'){
    await waitUntil(()=>control.held.length===1);await page.waitForTimeout(200);assert(!await save.isEnabled(),'slow base options left ready');await fulfill(control.held[0],labels(type));
   }else{
    await page.waitForLoadState('networkidle');assert(!await save.isEnabled(),'failed base options left ready');await dialog.getByText('表单加载失败',{exact:true}).waitFor();
    if(mode==='forbidden')await dialog.getByText('暂无访问权限，请联系管理员确认',{exact:true}).waitFor();delete rule.mode;await dialog.getByRole('button',{name:'重试',exact:true}).click();
   }
   await waitUntil(()=>save.isEnabled());const item=dialog.locator('.el-form-item').filter({has:dialog.locator('.el-form-item__label').filter({hasText:field})});
   assert(await dialog.locator('form').isVisible(),'recovered form invisible');
   if(id==='menu')await dialog.getByText('目录',{exact:true}).first().waitFor();
   else{const label=id==='param'?'参数类型':'设置类型';const formItem=dialog.locator('.el-form-item').filter({hasText:label}).first();await formItem.locator('.el-select').click();await page.locator('.el-select-dropdown:visible').getByText(labels(type)[0].label,{exact:true}).waitFor();await page.keyboard.press('Escape');}
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
 }
});
