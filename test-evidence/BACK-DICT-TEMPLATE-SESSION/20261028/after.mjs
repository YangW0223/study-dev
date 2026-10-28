import {browserSuite,createPage,harness,open,dialog,checkCase,waitUntil,assert,dir,fulfill,detail} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const target=path.dirname(fileURLToPath(import.meta.url));
const cases=[['Dict','/sys_dict',['A'],'dictId'],['DictItem','/sys_dict_item',['A'],'dictItemId'],['Template','/sys_msg_template',['A'],'templateId']];
await browserSuite('dict-template-session-after',async({browser,report})=>{
 for(const[name,endpoint,args,key]of cases){
  const{page,control}=await createPage(browser,report);control.rules=[{path:endpoint,method:'PUT',mode:'hold'},...(name==='VideoUpload'?[{path:'/video/A',data:{...detail('A'),knowledgePointIds:['point-A'],exclusiveBinding:false}}]:[])];
  const confirm=()=>dialog(page).getByRole('button',{name:/确\s*认/}).last();const ready=async()=>{await open(page,'openDialog',args);await waitUntil(async()=>!await confirm().isDisabled(),'未就绪');await page.evaluate(()=>window.vm=window.qa.getInstance().$.setupState);};const settled=()=>waitUntil(()=>page.evaluate(()=>!window.vm.submitting),'未释放提交');const start=()=>page.evaluate(()=>{window.submission=window.vm.clickConfirm();});
  await harness(page,name);await ready();
  await checkCase(report,page,name+'-closed-session',async()=>{
   if(name==='Permission'){await page.evaluate(()=>{window.vm.visible=false;window.submission=window.vm.clickConfirm();});}
   else{await page.evaluate(()=>{window.originalValidate=window.vm.formRef.validate;window.vm.formRef.validate=()=>new Promise(ok=>window.endValidate=ok);window.submission=window.vm.clickConfirm();});await page.evaluate(()=>{window.vm.visible=false;window.endValidate(true);});await settled();await page.evaluate(()=>window.vm.formRef.validate=window.originalValidate);}
   await settled();assert(control.held.length===0,'关闭后仍有写入');
  });
  await checkCase(report,page,name+'-failure-retry',async()=>{
   await ready();await start();await waitUntil(()=>control.held.length===1,'有效保存未开始');const first=control.held.shift();assert(first.body[key]==='A','请求ID改变');if(name==='Permission')assert(Array.isArray(first.body.menuIds),'授权菜单参数改变');await fulfill(first,null,500);await settled();assert(await dialog(page).isVisible(),'失败关闭输入');await start();await waitUntil(()=>control.held.length===1,'失败后不能重试');await fulfill(control.held.shift(),true);await settled();await waitUntil(async()=>await page.locator('.el-dialog:visible').count()===0,'成功未关闭');
  });
  await page.waitForTimeout(3400);
  for(const failure of [false,true])await checkCase(report,page,name+(failure?'-inactive-failure':'-inactive-success'),async()=>{
   await ready();await start();await waitUntil(()=>control.held.length===1,'在途操作未开始');await page.evaluate(()=>window.qa.deactivate());await fulfill(control.held.shift(),failure?null:true,failure?500:200);await settled();assert(await page.locator('.el-message').count()===0,'迟到提示污染其他页');await page.evaluate(()=>window.qa.activate());
  });
  await checkCase(report,page,name+'-unmounted-success-no-refresh',async()=>{
   await ready();const before=await page.evaluate(()=>window.qa.refreshes.length);await start();await waitUntil(()=>control.held.length===1,'request not started');await page.evaluate(()=>document.getElementById('app').__vue_app__.unmount());await fulfill(control.held.shift(),true);await settled();assert(await page.evaluate(()=>window.qa.refreshes.length)===before,'refresh after unmount');assert(await page.locator('.el-message').count()===0,'late toast after unmount');
  });
  if(name!=='Template')await checkCase(report,page,name+'-created-refresh-preserves-context-snapshot',async()=>{
   await harness(page,name);control.rules=[{path:endpoint,method:'POST',mode:'hold'}];await open(page,'openDialog',name==='Dict'?['']:['',{dictId:'P',dictType:'parent-type'},[]]);await waitUntil(async()=>!await confirm().isDisabled(),'create not ready');await page.evaluate(name=>{window.vm=window.qa.getInstance().$.setupState;Object.assign(window.vm.form,name==='Dict'?{dictName:'new-dict',dictType:'original-type'}:{name:'new-item',value:'item-value'});},name);await start();await waitUntil(()=>control.held.length===1,'create not started');const request=control.held.shift();assert(request.body[key]==='','stale create ID');await page.evaluate(()=>{window.vm.form.dictId='changed';window.vm.form.dictType='changed-type';});await fulfill(request,'new-dict-id');await settled();const payload=await page.evaluate(()=>window.qa.refreshes.at(-1).args[0]);assert(payload.dictId===(name==='Dict'?'new-dict-id':'P'),'wrong refresh ID');assert(payload.dictType===(name==='Dict'?'original-type':'parent-type'),'wrong refresh context');
  });await page.close();
 }
});fs.copyFileSync(path.join(dir,'dict-template-session-after.json'),path.join(target,'after.json'));
