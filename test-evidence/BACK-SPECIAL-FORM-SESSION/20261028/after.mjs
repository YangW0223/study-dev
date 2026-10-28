import {browserSuite,createPage,harness,open,dialog,checkCase,waitUntil,assert,dir,fulfill,detail} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const target=path.dirname(fileURLToPath(import.meta.url));
const cases=[['VideoUpload','/video',['A'],'videoId'],['Knowledge','/knowledge',['edit',{id:'A',isTable:true}],'knowledgeId'],['Permission','/sys_role/menu',[{roleId:'A'}],'roleId']];
await browserSuite('special-form-session-after',async({browser,report})=>{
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
  });await page.close();
 }
 const{page,control}=await createPage(browser,report);control.rules=[{path:'/video/A',data:{...detail('A'),knowledgePointIds:['point-A'],exclusiveBinding:false}},{path:'/video_upload_task/init',method:'POST',mode:'hold'}];
 await checkCase(report,page,'VideoUpload-existing-background-task-retained',async()=>{
  await harness(page,'VideoUpload');await open(page,'openDialog',['A']);await waitUntil(async()=>!await dialog(page).getByRole('button',{name:/确\s*认/}).last().isDisabled(),'视频未就绪');
  await page.evaluate(()=>{window.vm=window.qa.getInstance().$.setupState;window.vm.form.file=[{name:'fixture.mp4',raw:new File(['fixture'],'fixture.mp4',{type:'video/mp4'})}];window.submission=window.vm.clickConfirm();});
  await waitUntil(()=>control.held.length===1,'后台任务未发起初始化');assert(await page.evaluate(()=>window.vm.videoUploadStore.items.length===1),'全局任务未保留');await page.evaluate(()=>window.qa.deactivate());await page.waitForTimeout(150);
  assert(await page.evaluate(()=>window.vm.videoUploadStore.items.length===1),'离页取消了全局任务');assert(!report.requests.some(x=>x.path.includes('/cancel/')&&x.method!=='GET'),'离页发起取消请求');return {initIntercepted:true,noRealUpload:true};
 });
});fs.copyFileSync(path.join(dir,'special-form-session-after.json'),path.join(target,'after.json'));
