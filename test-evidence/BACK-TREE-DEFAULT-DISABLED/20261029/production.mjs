import {browserSuite,createPage,checkCase,assert,waitUntil,origin,permissions} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const selected of [true,false]){
  const{page,context,control}=await createPage(browser,report,{perms:[...permissions,'sys_role_auth']});
  control.rules.push({path:'/sys_menu/tree',data:[{id:'locked',name:'固定权限',disabled:true},{id:'editable',name:'普通权限'}]});
  control.rules.push({match:p=>p.startsWith('/sys_role/menu_ids/'),data:selected?['locked']:[]});
  await page.goto(origin+'/admin/role',{waitUntil:'networkidle'});await page.getByRole('button',{name:/^授\s*权$/}).first().click();
  const dialog=page.getByRole('dialog',{name:'分配权限',exact:true});await dialog.waitFor();
  await checkCase(report,page,selected?'default-disabled-selected-preserved':'default-disabled-unselected-preserved',async()=>{
   await waitUntil(()=>dialog.getByRole('button',{name:/^确\s*认$/}).isEnabled());
   const locked=dialog.locator('.el-tree-node__content').filter({hasText:'固定权限'}).locator('input[type="checkbox"]');
   const editable=dialog.locator('.el-tree-node__content').filter({hasText:'普通权限'}).locator('input[type="checkbox"]');
   assert(await locked.isDisabled(),'default disabled node became editable');
   assert(await locked.isChecked()===selected,'initial disabled selection changed');
   const all=dialog.locator('.head-container-header-dropdown .el-checkbox');await all.click();assert(await editable.isChecked(),'bulk select did not affect editable node');
   assert(await locked.isChecked()===selected,'bulk select changed disabled state');
   await all.click();assert(!await editable.isChecked(),'bulk clear failed');assert(await locked.isChecked()===selected,'bulk clear changed disabled state');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected permission write');await context.close();
 }
});
