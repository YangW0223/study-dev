import {browserSuite,createPage,checkCase,assert,dir,origin} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const target=path.dirname(fileURLToPath(import.meta.url));
await browserSuite('lock-screen-instant-before',async({browser,report})=>{
 const{page}=await createPage(browser,report);let lockModuleRequests=0;
 await page.route('**/src/layout/lock-screen/index.vue*',async route=>{lockModuleRequests++;await new Promise(r=>setTimeout(r,1200));await route.fallback();});
 await page.goto(origin+'/course/question',{waitUntil:'networkidle'});
 await page.evaluate(()=>{window.transitions=[];window.beginLock=()=>{const start=performance.now();const sample=()=>{const app=document.querySelector('#app').__vue_app__._instance.setupState;const lock=document.querySelector('.layout-lock-screen');const visible=!!lock&&getComputedStyle(lock).display!=='none';window.transitions.push({elapsed:performance.now()-start,routeVisible:app.setLockScreen,lockVisible:visible});if(window.transitions.length<240&&!visible)requestAnimationFrame(sample);};document.querySelector('button[aria-label="锁屏"]').click();requestAnimationFrame(sample);};window.beginLock();});
 await page.locator('.layout-lock-screen').waitFor({timeout:10000});
 const transitions=await page.evaluate(()=>window.transitions);report.timing={lockModuleRequests,transitions};
 await checkCase(report,page,'cold-manual-lock-has-no-empty-frame',async()=>{const blank=transitions.filter(s=>!s.routeVisible&&!s.lockVisible);assert(blank.length===0,'blank after click '+JSON.stringify({blankFrames:blank.length,first:blank[0],last:blank.at(-1)}));});
});fs.copyFileSync(path.join(dir,'lock-screen-instant-before.json'),path.join(target,'before.json'));
