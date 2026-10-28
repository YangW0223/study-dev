import {browserSuite,createPage,harness,open,dialog,checkCase,waitUntil,assert,dir,fulfill,detail} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const target=path.dirname(fileURLToPath(import.meta.url));
const cases=[['Exam','/student/exam_date',[],'examDate']];
await browserSuite('exam-save-session-after',async({browser,report})=>{
 for(const[name,endpoint,args,key]of cases){
  const{page,control}=await createPage(browser,report);control.rules=[{path:endpoint,method:'PUT',mode:'hold'},...(name==='VideoUpload'?[{path:'/video/A',data:{...detail('A'),knowledgePointIds:['point-A'],exclusiveBinding:false}}]:[])];
  const confirm=()=>dialog(page).getByRole('button',{name:/确\s*认/}).last();const ready=async()=>{await open(page,'openDialog',args);await waitUntil(async()=>!await confirm().isDisabled(),'未就绪');await page.evaluate(()=>{window.vm=window.qa.getInstance().$.setupState;window.vm.form.examDate="2030-10-01";});await waitUntil(()=>page.evaluate(()=>!window.vm.studentState.loading),"students not ready");};const settled=()=>waitUntil(()=>page.evaluate(()=>!window.vm.loading),'未释放提交');const start=()=>page.evaluate(()=>{window.submission=window.vm.clickConfirm();});
  await harness(page,name);await ready();
  await checkCase(report,page,name+'-closed-session',async()=>{
   if(name==='Permission'){await page.evaluate(()=>{window.vm.visible=false;window.submission=window.vm.clickConfirm();});}
   else{await page.evaluate(()=>{window.originalValidate=window.vm.formRef.validate;window.vm.formRef.validate=()=>new Promise(ok=>window.endValidate=ok);window.submission=window.vm.clickConfirm();});await page.evaluate(()=>{window.vm.visible=false;window.endValidate(true);});await settled();await page.evaluate(()=>window.vm.formRef.validate=window.originalValidate);}
   await settled();assert(control.held.length===0,'关闭后仍有写入');
  });
  await checkCase(report,page,name+'-failure-retry',async()=>{
   await ready();await start();await waitUntil(()=>control.held.length===1,'有效保存未开始');const first=control.held.shift();assert(first.body[key]==='2030-10-01','请求ID改变');if(name==='Permission')assert(Array.isArray(first.body.menuIds),'授权菜单参数改变');await fulfill(first,null,500);await settled();assert(await dialog(page).isVisible(),'失败关闭输入');await start();await waitUntil(()=>control.held.length===1,'失败后不能重试');await fulfill(control.held.shift(),true);await settled();await waitUntil(async()=>await page.locator('.el-dialog:visible').count()===0,'成功未关闭');
  });
  await page.waitForTimeout(3400);
  for(const failure of [false,true])await checkCase(report,page,name+(failure?'-inactive-failure':'-inactive-success'),async()=>{
   await ready();await start();await waitUntil(()=>control.held.length===1,'在途操作未开始');await page.evaluate(()=>window.qa.deactivate());await fulfill(control.held.shift(),failure?null:true,failure?500:200);await settled();assert(await page.locator('.el-message').count()===0,'迟到提示污染其他页');await page.evaluate(()=>window.qa.activate());
  });
  await checkCase(report,page,name+'-unmounted-success-no-refresh',async()=>{
   await ready();const before=await page.evaluate(()=>window.qa.refreshes.length);await start();await waitUntil(()=>control.held.length===1,'request not started');await page.evaluate(()=>document.getElementById('app').__vue_app__.unmount());await fulfill(control.held.shift(),true);await settled();assert(await page.evaluate(()=>window.qa.refreshes.length)===before,'refresh after unmount');assert(await page.locator('.el-message').count()===0,'late toast after unmount');
  });
  await harness(page,name);await ready();
  await checkCase(report,page,'selected-students-snapshot-and-repeat-lock',async()=>{
   await page.evaluate(()=>window.vm.form.scope='selected');await page.evaluate(()=>window.vm.handleSelectionChange([{studentId:'B'}]));await start();await waitUntil(()=>control.held.length===1,'selected save not started');await start();assert(control.held.length===1,'duplicate save');const held=control.held.shift();assert(JSON.stringify(held.body.studentIds)==='["B"]','wrong selected IDs');await page.evaluate(()=>window.vm.handleSelectionChange([]));await fulfill(held,true);await settled();
  });
  await ready();await page.evaluate(()=>window.vm.form.scope='selected');
  await checkCase(report,page,'empty-selection-never-means-all',async()=>{const before=report.requests.filter(x=>x.path===endpoint&&x.method==='PUT').length;await page.evaluate(()=>window.vm.clickConfirm());assert(report.requests.filter(x=>x.path===endpoint&&x.method==='PUT').length===before,'empty selected list updates all');await page.getByText('请先勾选要设置的学员',{exact:true}).waitFor();});
  await checkCase(report,page,'student-list-not-ready-after-validation',async()=>{
   await page.evaluate(()=>{window.vm.handleSelectionChange([{studentId:'B'}]);window.vm.formRef.validate=()=>new Promise(ok=>window.endValidate=ok);window.submission=window.vm.clickConfirm();window.vm.studentState.loading=true;window.endValidate(true);});await settled();assert(control.held.length===0,'list became unready but save continued');await page.evaluate(()=>window.vm.studentState.loading=false);
  });
  await page.close();
 }
});fs.copyFileSync(path.join(dir,'exam-save-session-after.json'),path.join(target,'after.json'));
