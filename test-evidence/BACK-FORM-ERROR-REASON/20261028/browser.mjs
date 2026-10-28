import {browserSuite,createPage,harness,open,dialog,checkCase,assert,waitUntil,dir} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const target=path.dirname(fileURLToPath(import.meta.url));
await browserSuite('form-error-reason',async({browser,report})=>{
 const {page,control}=await createPage(browser,report);
 for(const [name,route]of [['Param','/sys_param/A'],['Role','/sys_role/A']]){
  await checkCase(report,page,name+'-reason-retry',async()=>{
   control.rules=[{path:route,mode:'error'}];await harness(page,name);await open(page,'openDialog',['A']);
   const panel=dialog(page);await panel.getByText('受控验证失败',{exact:true}).waitFor();
   assert(await panel.locator('.dialog-footer .el-button--primary').isDisabled(),'失败仍能确认');
   control.rules=[];await panel.locator('.form-load-state button').click();
   await waitUntil(async()=>!await panel.locator('.dialog-footer .el-button--primary').isDisabled(),'重试未就绪');
   assert(await panel.locator('.form-load-state').count()===0,'错误未清理');
  });
 }
 await checkCase(report,page,'Param-403-small-screen',async()=>{
  control.rules=[{path:'/sys_param/A',mode:'forbidden'}];await page.setViewportSize({width:360,height:600});await harness(page,'Param');await open(page,'openDialog',['A']);
  const panel=dialog(page);await panel.getByText('暂无访问权限，请联系管理员确认',{exact:true}).waitFor();
  const bounds=await panel.locator('.form-load-state__message').evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,scroll:el.scrollWidth,client:el.clientWidth};});
  assert(bounds.left>=0&&bounds.right<=360&&bounds.scroll<=bounds.client+1,'原因文本溢出');
  await page.screenshot({path:path.join(target,'forbidden-mobile.png')});return bounds;
 });
});
fs.copyFileSync(path.join(dir,'form-error-reason.json'),path.join(target,'result.json'));
