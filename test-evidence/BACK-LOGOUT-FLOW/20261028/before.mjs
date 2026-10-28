import {browserSuite,createPage,checkCase,waitUntil,assert,dir,origin} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const target=path.dirname(fileURLToPath(import.meta.url));
await browserSuite('logout-flow-before',async({browser,report})=>{
 const getVm=()=>{let c=document.querySelector('button[aria-label="用户菜单"]').__vueParentComponent;while(c&&!c.type.__file?.endsWith('/breadcrumb/user.vue'))c=c.parent;window.vm=c.setupState;};
 {
 const {page,control,context}=await createPage(browser,report);control.rules=[{path:'/logout',mode:'hold'}];await page.goto(origin+'/course/content',{waitUntil:'networkidle'});await page.evaluate(()=>document.querySelector('#app').__vue_app__.config.globalProperties.$router.push('/course/question'));await page.getByPlaceholder('请输入题目内容',{exact:true}).waitFor();await page.evaluate(getVm);
 await checkCase(report,page,'pending-logout-retains-open-tags',async()=>{const before=await page.locator('.layout-nav-bars-tags-view-ul-li').count();assert(before>=2,'tag fixture not ready');await page.evaluate(()=>{window.operation=window.vm.onHandleCommandClick('logOut').catch(()=>{});});await page.locator('.el-message-box:visible').getByRole('button',{name:'确认',exact:true}).click();await waitUntil(()=>control.held.length===1,'logout request not held');assert(await page.locator('.layout-nav-bars-tags-view-ul-li').count()===before,'pending logout cleared tabs before success');});await context.close();
 }
 {
 const {page,context}=await createPage(browser,report);await page.goto(origin+'/course/question',{waitUntil:'networkidle'});await page.evaluate(getVm);
 await checkCase(report,page,'repeated-command-has-one-confirmation',async()=>{await page.evaluate(()=>{window.first=window.vm.onHandleCommandClick('logOut');window.second=window.vm.onHandleCommandClick('logOut');});await page.waitForTimeout(150);assert(await page.locator('.el-message-box:visible').count()===1,'multiple logout confirmations visible');});await context.close();
 }
});fs.copyFileSync(path.join(dir,'logout-flow-before.json'),path.join(target,'before.json'));
