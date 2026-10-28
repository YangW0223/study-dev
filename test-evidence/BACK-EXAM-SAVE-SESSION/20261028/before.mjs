import {browserSuite,createPage,harness,open,dialog,checkCase,waitUntil,assert,dir} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const target=path.dirname(fileURLToPath(import.meta.url));
await browserSuite('exam-save-session-before',async({browser,report})=>{
 for(const [name,endpoint]of [['Exam','/student/exam_date']]){
  const {page,control}=await createPage(browser,report);control.rules=[{path:endpoint,method:'PUT',mode:'hold'}];
  await checkCase(report,page,name+'-closed-validation-no-write',async()=>{
   await harness(page,name);await open(page,'openDialog',[]);await waitUntil(async()=>!await dialog(page).locator('.dialog-footer .el-button--primary').isDisabled(),'未就绪');
   await page.evaluate(()=>{window.vm=window.qa.getInstance().$.setupState;window.vm.formRef.validate=()=>new Promise(ok=>window.endValidate=ok);void window.vm.clickConfirm();});
   await page.evaluate(()=>{window.vm.visible=false;window.endValidate(true);});await page.waitForTimeout(250);
   assert(control.held.length===0,'关闭后仍发起保存 '+control.held.length+' 次');
  });await page.close();
 }
});fs.copyFileSync(path.join(dir,'exam-save-session-before.json'),path.join(target,'before.json'));
