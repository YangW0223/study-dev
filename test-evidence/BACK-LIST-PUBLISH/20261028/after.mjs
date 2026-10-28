import {browserSuite,createPage,harness,checkCase,waitUntil,assert,dir,dataFor,fulfill,origin} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const target=path.dirname(fileURLToPath(import.meta.url));
await browserSuite('publish-after',async({browser,report})=>{
 for(const [name,endpoint,listPath,idKey,fn]of [['DeleteQuestion','/question/publish','/question/page','questionId','clickpublish'],['DeleteContent','/content/publish','/content/page','contentId','clickPublish'],['DeleteVideo','/video/publish','/video/page','videoId','clickPublish']]){
  const {page,control}=await createPage(browser,report);control.rules=[{path:endpoint,mode:'hold'}];
  const take=p=>control.held.splice(control.held.findIndex(x=>x.path===p),1)[0];
  const held=p=>control.held.filter(x=>x.path===p);
  const buttons=()=>page.locator('.el-table__row').getByRole('button',{name:/^(?:取消发布|发\s*布)$/});
  const unlocked=()=>waitUntil(async()=>!await buttons().first().isDisabled(),'发布按钮未恢复');
  const listReads=()=>report.requests.filter(x=>x.path===listPath&&x.method==='GET').length;
  await harness(page,name);await page.locator('.el-table__row').nth(2).waitFor();
  await checkCase(report,page,name+'-single-write-through-refresh',async()=>{
   await buttons().first().click();await waitUntil(()=>held(endpoint).length===1,'首次发布未挂起');
   assert(await buttons().evaluateAll(nodes=>nodes.every(x=>x.disabled)),'其他行发布未禁用');
   assert(await buttons().first().evaluate(el=>el.classList.contains('is-loading')),'目标行没有等待');
   await page.evaluate(fn=>{void window.qa.getInstance().$.setupState[fn]('B','publish');void window.qa.getInstance().$.setupState[fn]('C','publish');},fn);
   await page.waitForTimeout(100);assert(held(endpoint).length===1,'函数三连点重复写入');
   const write=take(endpoint);assert(write.method==='PUT'&&write.body[idKey]==='A'&&write.body.publishStatus==='not_publish','发布请求形状改变');
   control.rules.push({path:listPath,mode:'hold'});await fulfill(write,true);await waitUntil(()=>held(listPath).length===1,'成功未刷新');
   assert(await buttons().evaluateAll(nodes=>nodes.every(x=>x.disabled)),'刷新等待时提前释放发布锁');
   const rows=dataFor(listPath,new URL(origin+listPath));rows.list[0].publishStatus='not_publish';
   control.rules=control.rules.filter(r=>r.path!==listPath);await fulfill(take(listPath),rows);await unlocked();
   assert((await buttons().first().innerText()).replace(/\s/g,'')==='发布','刷新后状态未更新');
   await page.screenshot({path:path.join(target,name+'-published.png')});return {method:write.method,body:write.body};
  });
  await checkCase(report,page,name+'-failure-and-manual-retry',async()=>{
   const before=listReads();await buttons().first().click();await waitUntil(()=>held(endpoint).length===1,'失败请求未开始');
   const failure=take(endpoint);assert(failure.body.publishStatus==='publish','当前行未使用刷新后的状态');
   await fulfill(failure,null,500);await unlocked();assert(listReads()===before,'失败意外刷新或自动重试');
   await buttons().first().click();await waitUntil(()=>held(endpoint).length===1,'失败后不能手动重试');
   await fulfill(take(endpoint),true);await unlocked();assert(listReads()===before+1,'重试成功刷新次数不正确');
  });
  // Wait for existing toasts to expire so late notifications can be detected.
  await page.waitForTimeout(3400);
  await page.evaluate(()=>{window.publishVm=window.qa.getInstance().$.setupState;});
  await checkCase(report,page,name+'-inactive-success',async()=>{
   await buttons().first().click();await waitUntil(()=>held(endpoint).length===1,'离页写入未开始');
   await page.evaluate(()=>window.qa.deactivate());await fulfill(take(endpoint),true);
   await waitUntil(()=>page.evaluate(()=>window.publishVm.publishLoadingId===null),'离页操作未完成');
   assert(await page.locator('.el-message').count()===0,'迟到成功提示出现在其他页面');
   await page.evaluate(()=>window.qa.activate());await unlocked();
  });
  await checkCase(report,page,name+'-inactive-failure',async()=>{
   await buttons().first().click();await waitUntil(()=>held(endpoint).length===1,'离页失败写入未开始');
   await page.evaluate(()=>window.qa.deactivate());await fulfill(take(endpoint),null,500);
   await waitUntil(()=>page.evaluate(()=>window.publishVm.publishLoadingId===null),'迟到失败未释放');
   assert(await page.locator('.el-message').count()===0,'迟到失败提示出现在其他页面');
   await page.evaluate(()=>window.qa.activate());await unlocked();
  });
  await page.close();
 }
});
fs.copyFileSync(path.join(dir,'publish-after.json'),path.join(target,'after.json'));
