import {chromium} from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {defaults,browser as initialBrowser} from './base.mjs';
await initialBrowser.close();
const dir=new URL('.',import.meta.url).pathname,origin='http://localhost:5173';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'front-ui-native-zoom-'));
const extension=path.join(temp,'extension');fs.mkdirSync(extension);
fs.writeFileSync(path.join(extension,'manifest.json'),JSON.stringify({manifest_version:3,name:'Local UI zoom verification',version:'1.0',permissions:['tabs'],background:{service_worker:'background.js'}}));
fs.writeFileSync(path.join(extension,'background.js'),'chrome.runtime.onInstalled.addListener(() => {});');
const report={mode:'Chrome-native-tab-zoom',startedAt:new Date().toISOString(),checks:[],pageErrors:[],actualBusinessWrites:0};let context;
try{
 context=await chromium.launchPersistentContext(path.join(temp,'profile'),{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,viewport:{width:1440,height:900},args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`]});
 const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:10000});
 await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());if(u.origin!==origin)return route.abort();if(!u.pathname.startsWith('/api/'))return route.continue();if(req.method()!=='GET')throw new Error('Unexpected write in layout verification');await route.fulfill({contentType:'application/json',body:JSON.stringify({code:0,data:defaults(u.pathname.slice(4))})});});
 const page=await context.newPage();page.on('pageerror',e=>report.pageErrors.push(e.message));
 for(const factor of [1.25,1.5])for(const [name,url,login] of [['login','/login',false],['home','/home',true],['chapter','/chapter?courseCode=math&nodeId=node-A',true],['details','/chapter/details?courseCode=math&nodeId=node-A',true],['video','/course/video?courseCode=math&knowledgePointId=point-A',true],['question','/question?courseCode=math&questionClassify=knowledge_point&currentKnowledgePointId=point-A',true],['errorbook','/error_book?courseCode=math',true],['analyse','/study_analyse',true],['favorites','/favorites',true]]){
  await context.clearCookies();if(login)await context.addCookies([{name:'study-web%3Atoken',value:'fixture-only',url:origin}]);
  await page.goto(origin+url,{waitUntil:'networkidle'});
  const actualZoom=await worker.evaluate(async factor=>{const tabs=await chrome.tabs.query({url:'http://localhost:5173/*'});const tab=tabs.at(-1);await chrome.tabs.setZoom(tab.id,factor);return chrome.tabs.getZoom(tab.id);},factor);
  await page.waitForFunction(width=>innerWidth===width,Math.round(1440/factor));
  const metrics=await page.evaluate(()=>({width:innerWidth,height:innerHeight,devicePixelRatio,documentWidth:document.documentElement.scrollWidth,overlay:!!document.querySelector('vite-error-overlay')}));
  if(actualZoom!==factor||metrics.documentWidth>metrics.width+1||metrics.overlay)throw new Error(name+' zoom invalid '+JSON.stringify({actualZoom,metrics}));
  await page.screenshot({path:dir+`native-zoom-${name}-${Math.round(factor*100)}.png`});report.checks.push({id:`${name}-${factor}`,status:'passed',actualZoom,metrics});console.log(name,factor,'passed');
 }
}catch(error){report.failure=String(error);process.exitCode=1;}finally{await context?.close();fs.rmSync(temp,{recursive:true,force:true});report.finishedAt=new Date().toISOString();fs.writeFileSync(dir+'native-zoom.json',JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks.length,errors:report.pageErrors,failure:report.failure}));}
