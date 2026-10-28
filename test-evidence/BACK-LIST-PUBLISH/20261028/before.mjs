import {browserSuite,createPage,harness,checkCase,waitUntil,assert,dir} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const target=path.dirname(fileURLToPath(import.meta.url));
await browserSuite('publish-before',async({browser,report})=>{
 for(const [name,endpoint,fn]of [['DeleteQuestion','/question/publish','clickpublish'],['DeleteContent','/content/publish','clickPublish']]){
  const {page,control}=await createPage(browser,report);control.rules=[{path:endpoint,mode:'hold'}];
  await checkCase(report,page,name+'-publish-lock',async()=>{
   await harness(page,name);await page.locator('.el-table__row').nth(2).waitFor();
   await page.evaluate(fn=>{void window.qa.getInstance().$.setupState[fn]('A','publish');},fn);
   await waitUntil(()=>control.held.length===1,'首次发布未挂起');
   await page.evaluate(fn=>{void window.qa.getInstance().$.setupState[fn]('B','publish');},fn);
   await page.evaluate(fn=>{void window.qa.getInstance().$.setupState[fn]('C','publish');},fn);
   await page.waitForTimeout(120);
   assert(control.held.length===1,'发布在途三连点产生 '+control.held.length+' 次写请求');
  });
  await page.close();
 }
});
fs.copyFileSync(path.join(dir,'publish-before.json'),path.join(target,'before.json'));
