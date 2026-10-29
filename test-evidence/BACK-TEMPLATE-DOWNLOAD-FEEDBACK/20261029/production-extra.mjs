import {browserSuite,createPage,checkCase,assert,waitUntil,fulfill,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'extra',async({browser,report})=>{
 const{page,context,control}=await createPage(browser,report);control.rules.push({match:p=>p.startsWith('/sys_file/url/'),mode:'hold'});
 await page.addInitScript(()=>{window.__qaOpenCalls=[];window.open=(url)=>{window.__qaOpenCalls.push(url);return null;};});
 await page.goto(origin+'/admin/user',{waitUntil:'networkidle'});
 await checkCase(report,page,'reopened-download-is-independent-of-old-read',async()=>{
  const open=()=>page.getByRole('button',{name:/^导\s*入$/}).click(),dialog=page.getByRole('dialog',{name:/导\s*入/});
  await open();await dialog.getByRole('button',{name:'下载模板',exact:true}).click();await waitUntil(()=>control.held.length===1);
  await dialog.getByRole('button',{name:'取消',exact:true}).click();await dialog.waitFor({state:'hidden'});await open();await dialog.waitFor();
  const download=dialog.getByRole('button',{name:'下载模板',exact:true});assert(await download.isEnabled(),'new dialog inherited old download lock');
  await download.click();await waitUntil(()=>control.held.length===2);
  await fulfill(control.held[0],origin+'/old.xlsx');await page.waitForTimeout(100);assert(!await download.isEnabled(),'old read released new download wait');
  await fulfill(control.held[1],origin+'/new.xlsx');const link=dialog.getByRole('link',{name:'手动下载模板',exact:true});await link.waitFor();
  assert(await link.getAttribute('href')===origin+'/new.xlsx','old URL replaced current link');
  assert(await page.evaluate(()=>window.__qaOpenCalls.length)===1,'old read opened a window');
  await dialog.getByRole('button',{name:'取消',exact:true}).click();await dialog.waitFor({state:'hidden'});await open();await dialog.waitFor();
  assert(await dialog.getByRole('link',{name:'手动下载模板',exact:true}).count()===0,'manual URL leaked across reopen');
 });
 assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
});
