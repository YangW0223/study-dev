import {browserSuite,createPage,checkCase,assert,waitUntil,fulfill,origin,permissions} from './prod-base.mjs';
const nodes=[{id:'locked',name:'固定权限',disabled:true},{id:'editable',name:'普通权限'}];
await browserSuite(process.argv[2]||'original-feedback',async({browser,report})=>{
 for(const mode of ['error','forbidden','slow-old-first','slow-new-first']){
  const{page,context,control}=await createPage(browser,report,{perms:[...permissions,'sys_role_auth']});
  const rule={path:'/sys_menu/tree',mode:mode.startsWith('slow')?'hold':mode,data:nodes};control.rules.push(rule);
  control.rules.push({match:p=>p.startsWith('/sys_role/menu_ids/'),data:['locked']});
  await page.goto(origin+'/admin/role',{waitUntil:'networkidle'});await page.getByRole('button',{name:/^授\s*权$/}).first().click();
  const dialog=page.getByRole('dialog',{name:'分配权限',exact:true});await dialog.waitFor();
  const confirm=dialog.getByRole('button',{name:/^确\s*认$/}),bulk=dialog.locator('.head-container-header-dropdown input[type="checkbox"]');
  await checkCase(report,page,'original-section7-'+mode,async()=>{
   if(!mode.startsWith('slow')){
    await dialog.getByText(mode==='forbidden'?'暂无访问权限':'列表加载失败',{exact:true}).waitFor();
    assert(!await confirm.isEnabled(),'failed tree could be submitted');assert(await bulk.isDisabled(),'failed tree allowed bulk changes');
    delete rule.mode;await dialog.getByRole('button',{name:'重试',exact:true}).click();
   }else{
    await waitUntil(()=>control.held.length===1);assert(!await confirm.isEnabled(),'pending tree could be submitted');
    await dialog.getByRole('button',{name:/^取\s*消$/}).click();await dialog.waitFor({state:'hidden'});
    await page.getByRole('button',{name:/^授\s*权$/}).nth(1).click();await dialog.waitFor();await waitUntil(()=>control.held.length===2);
    if(mode==='slow-old-first'){
     await fulfill(control.held[0],[{id:'old',name:'旧返回节点'}]);await page.waitForTimeout(100);
     assert(!await confirm.isEnabled(),'old read released current tree wait');assert(await bulk.isDisabled(),'old read enabled new bulk controls');
    }
    await fulfill(control.held[1],nodes);
   }
   await waitUntil(()=>confirm.isEnabled());
   if(mode==='slow-new-first'){await fulfill(control.held[0],[{id:'old',name:'旧返回节点'}]);await page.waitForTimeout(100);}
   assert(await dialog.getByText('旧返回节点',{exact:true}).count()===0,'old response replaced current nodes');
   const locked=dialog.locator('.el-tree-node__content').filter({hasText:'固定权限'}).locator('input[type="checkbox"]');
   assert(await locked.isDisabled()&&await locked.isChecked(),'retry/reopen lost disabled selection');assert(!await bulk.isDisabled(),'current ready tree bulk controls stayed disabled');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected permission write');await context.close();
 }
});
