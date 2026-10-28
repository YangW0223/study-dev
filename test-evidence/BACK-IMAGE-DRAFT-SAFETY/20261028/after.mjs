import {browserSuite,createPage,harness,open,checkCase,waitUntil,assert,detail,dir,fulfill} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const target=path.dirname(fileURLToPath(import.meta.url));
await browserSuite('image-draft-after',async({browser,report})=>{
const {page,control}=await createPage(browser,report);const original='https://invalid.test/original-cover.png';
const cases=[['Content','/content/A','/content','coverImage','uploadImgRef'],['Course','/course/A','/course','coverImage','uploadCoverRef'],['User','/sys_user/A','/sys_user','avatarUrl','uploadImgRef'],['Personal','/sys_user/current_info','/sys_user/profile','avatarUrl','uploadImgRef']];
for(const [name,get,put,field,ref] of cases){
control.rules=[{path:get,data:{...detail('A'),[field]:original}},{path:put,method:'PUT',mode:'hold'}];
await harness(page,name);await open(page,name==='Personal'?'openDrawer':'openDialog',['A']);
await waitUntil(()=>page.evaluate(({name,field,original})=>{const parent=window.qa.getInstance()?.$.setupState;if(!parent?.loadReady)return false;if(name!=='Personal')return (parent.state?.form||parent.form)?.[field]===original;return !!document.querySelector('.el-drawer .el-form');},{name,field,original}),'详情未就绪');
await page.evaluate(({name,ref})=>{window.parentVm=window.qa.getInstance().$.setupState;if(name==='Personal'){for(const el of document.querySelectorAll('.el-drawer .el-form')){let c=el.__vueParentComponent;while(c){if(c.type.__file?.includes('/personal/basic-info.vue')){window.vm=c.setupState;break;}c=c.parent;}}}else window.vm=window.parentVm;window.img=window.vm[ref].$.setupState;}, {name,ref});
await checkCase(report,page,name+'-failed-save-retains-storage-and-draft',async()=>{
await page.evaluate(()=>window.img.onDelete(window.img.fileList[0]));await page.evaluate(name=>{window.submission=name==='Personal'?window.vm.clickUpdateUser():window.vm.clickConfirm();},name);
await waitUntil(()=>control.held.some(x=>x.path===put),'保存未发出');const held=control.held.splice(control.held.findIndex(x=>x.path===put),1)[0];assert(held.body[field]==='','保存未清空引用');await fulfill(held,null,500);await waitUntil(()=>page.evaluate(()=>!window.parentVm.submitting),'失败后仍锁定');assert(await page.evaluate(field=>(window.vm.state?.form||window.vm.form)[field]==='',field),'失败后草稿丢失');assert(!report.requests.some(x=>x.path.startsWith('/sys_file/batch_name/')&&x.method==='DELETE'),'保存前物理删除了旧文件');
});
await checkCase(report,page,name+'-successful-retry-only-clears-reference',async()=>{
await page.evaluate(name=>{window.submission=name==='Personal'?window.vm.clickUpdateUser():window.vm.clickConfirm();},name);await waitUntil(()=>control.held.some(x=>x.path===put),'重试未发出');const held=control.held.splice(control.held.findIndex(x=>x.path===put),1)[0];assert(held.body[field]==='','重试引用不是空');await fulfill(held,true);await waitUntil(()=>page.evaluate(()=>!window.parentVm.submitting),'成功后仍锁定');assert(!report.requests.some(x=>x.path.startsWith('/sys_file/batch_name/')&&x.method==='DELETE'),'保存后擅自物理删除文件');if(name!=='Personal')assert(await page.evaluate(()=>!window.parentVm.visible),'成功未关闭');
});
}
});fs.copyFileSync(path.join(dir,'image-draft-after.json'),path.join(target,'after.json'));
