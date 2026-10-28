import {browserSuite,createPage,harness,open,dialog,checkCase,waitUntil,assert,dir,fulfill} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const target=path.dirname(fileURLToPath(import.meta.url));
await browserSuite('form-save-session-after',async({browser,report})=>{
 for(const [name,endpoint]of [['Content','/content'],['Course','/course']]){
  const {page,control}=await createPage(browser,report);control.rules=[{path:endpoint,method:'PUT',mode:'hold'}];
  const ready=async()=>{await open(page,'openDialog',['A']);await waitUntil(async()=>!await dialog(page).locator('.dialog-footer .el-button--primary').isDisabled(),'表单未就绪');await page.evaluate(()=>window.vm=window.qa.getInstance().$.setupState);};
  const start=()=>page.evaluate(()=>{window.submission=window.vm.clickConfirm();});
  const settled=()=>waitUntil(()=>page.evaluate(()=>!window.vm.submitting),'操作未结束');
  await harness(page,name);await ready();
  await checkCase(report,page,name+'-closed-validation',async()=>{
   await page.evaluate(()=>{window.originalValidate=window.vm.formRef.validate;window.vm.formRef.validate=()=>new Promise(ok=>window.endValidate=ok);window.submission=window.vm.clickConfirm();});
   await page.evaluate(()=>{window.vm.visible=false;window.endValidate(true);});await settled();assert(control.held.length===0,'关闭后发起保存');await page.evaluate(()=>window.vm.formRef.validate=window.originalValidate);
  });
  await checkCase(report,page,name+'-closed-upload',async()=>{
   await ready();await page.evaluate(()=>{window.refs=['uploadImgRef','uploadCoverRef','uploadBannerRef'].filter(k=>window.vm[k]);window.originalUploads=window.refs.map(k=>window.vm[k].uploadPendingFiles);window.uploadCalls=[];window.refs.forEach((k,i)=>window.vm[k].uploadPendingFiles=()=>{window.uploadCalls.push(k);return i===0?new Promise(ok=>window.endUpload=ok):Promise.resolve();});window.submission=window.vm.clickConfirm();});
   await waitUntil(()=>page.evaluate(()=>!!window.endUpload),'图片同步未开始');await page.evaluate(()=>{window.vm.visible=false;window.endUpload('https://fixture.invalid/late.png');});await settled();assert(control.held.length===0,'上传结束后仍保存');
   assert(await page.evaluate(()=>window.uploadCalls.length===1),'旧会话继续后续图片上传');assert(await page.evaluate(()=>![window.vm.form.courseIcon,window.vm.form.coverImage].includes('https://fixture.invalid/late.png')),'旧图片回填模型');
   await page.evaluate(()=>window.refs.forEach((k,i)=>window.vm[k].uploadPendingFiles=window.originalUploads[i]));
  });
  await checkCase(report,page,name+'-active-failure-retry',async()=>{
   await ready();await start();await waitUntil(()=>control.held.length===1,'未发保存');const first=control.held.shift();assert(first.method==='PUT'&&first.body[name==='Course'?'courseId':'contentId']==='A','保存契约错误');await fulfill(first,null,500);await settled();assert(await dialog(page).isVisible(),'失败关闭表单');await start();await waitUntil(()=>control.held.length===1,'不能手动重试');await fulfill(control.held.shift(),true);await settled();await dialog(page).waitFor({state:'hidden'});
  });
  await page.waitForTimeout(3400);
  await checkCase(report,page,name+'-inactive-success',async()=>{
   await ready();await start();await waitUntil(()=>control.held.length===1,'在途保存未发出');await page.evaluate(()=>window.qa.deactivate());await fulfill(control.held.shift(),true);await settled();assert(await page.locator('.el-message').count()===0,'迟到成功提示');await page.evaluate(()=>window.qa.activate());
  });
  await checkCase(report,page,name+'-inactive-failure',async()=>{
   await ready();await start();await waitUntil(()=>control.held.length===1,'在途失败未开始');await page.evaluate(()=>window.qa.deactivate());await fulfill(control.held.shift(),null,500);await settled();assert(await page.locator('.el-message').count()===0,'迟到错误提示');await page.evaluate(()=>window.qa.activate());
  });await page.close();
 }
 const {page,control}=await createPage(browser,report);control.rules=[{path:'/knowledge/graph',mode:'hold'}];
 await checkCase(report,page,'Course-banner-no-upload-after-leave',async()=>{
  await harness(page,'Course');await open(page,'openDialog',['A']);await waitUntil(async()=>!await dialog(page).locator('.dialog-footer .el-button--primary').isDisabled(),'课程未就绪');
  await page.evaluate(()=>{window.vm=window.qa.getInstance().$.setupState;window.generating=window.vm.handleGenerateBanner();});await waitUntil(()=>control.held.length===1,'Banner 图谱读取未开始');await page.evaluate(()=>window.qa.deactivate());
  await fulfill(control.held.shift(),{nodes:[{id:'point',data:{name:'示例知识点',nodeName:'示例知识点'}}],edges:[]});await waitUntil(()=>page.evaluate(()=>!window.vm.generating),'Banner 阶段未结束',15000);
  assert(!report.requests.some(x=>x.path==='/sys_file/upload'&&x.method==='POST'),'离页后新发Banner上传');assert(await page.locator('.el-message').count()===0,'离页后Banner提示');
 });
});fs.copyFileSync(path.join(dir,'form-save-session-after.json'),path.join(target,'after.json'));
